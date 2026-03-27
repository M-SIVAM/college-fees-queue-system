from fastapi import APIRouter, HTTPException, status, Depends
from fastapi.responses import StreamingResponse
from datetime import datetime
from bson import ObjectId
from typing import List
from app.database import get_database
from app.models import TokenResponse, TokenStatus, AdminResponse, CabinStatus, CabinStatusResponse
from app.auth import get_current_admin
from app.services.queue_service import queue_service
from app.services.receipt_service import receipt_service
from app.services.cabin_status_service import cabin_status_service
from app.services.daily_report_service import daily_report_service
from app.websocket_manager import manager
import random
import string

router = APIRouter(prefix="/admin", tags=["Admin"])


@router.get("/me", response_model=AdminResponse)
async def get_current_admin_info(current_admin: dict = Depends(get_current_admin)):
    admin = current_admin.copy()
    if "password" in admin:
        del admin["password"]
    if "_id" in admin:
        del admin["_id"]
    return admin


@router.get("/queue", response_model=List[TokenResponse])
async def get_queue(current_admin: dict = Depends(get_current_admin)):
    """Get all tokens in queue"""
    queue = await queue_service.get_active_queue()
    return queue


@router.get("/queue/current", response_model=TokenResponse)
async def get_current_token(current_admin: dict = Depends(get_current_admin)):
    """Get the current token being served"""
    token = await queue_service.get_current_serving_token()
    if not token:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No token is currently being served"
        )
    return token


@router.post("/token/{token_id}/call")
async def call_token(token_id: str, current_admin: dict = Depends(get_current_admin)):
    """Call a specific token"""
    db = get_database()
    
    token = await db.tokens.find_one({"_id": ObjectId(token_id)})
    if not token:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Token not found"
        )
    
    if token["status"] not in [TokenStatus.ACTIVE.value, TokenStatus.RAISED.value]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Token is not in active state"
        )
    
    await db.tokens.update_one(
        {"_id": ObjectId(token_id)},
        {"$set": {"status": TokenStatus.CALLED.value}}
    )
    
    # Notify the student
    await manager.notify_token_called(
        token["student_id"],
        {
            "token_number": token["token_number"],
            "message": "Your token is being called! Please confirm your arrival."
        }
    )
    
    await queue_service.broadcast_queue_update()
    
    return {"message": f"Token {token['token_number']} has been called"}


@router.post("/token/{token_id}/finish")
async def finish_token(token_id: str, current_admin: dict = Depends(get_current_admin)):
    """Mark a token as finished after payment - auto calls next token"""
    db = get_database()
    
    token = await db.tokens.find_one({"_id": ObjectId(token_id)})
    if not token:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Token not found"
        )
    
    # Allow finishing both CONFIRMED and CALLED tokens
    if token["status"] not in [TokenStatus.CONFIRMED.value, TokenStatus.CALLED.value]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only confirmed or called tokens can be marked as finished"
        )
    
    # Generate receipt number
    receipt_number = ''.join(random.choices(string.ascii_uppercase + string.digits, k=10))
    
    await db.tokens.update_one(
        {"_id": ObjectId(token_id)},
        {
            "$set": {
                "status": TokenStatus.FINISHED.value,
                "finished_time": datetime.utcnow(),
                "receipt_number": receipt_number
            }
        }
    )
    
    # Update student's pending fees
    await db.students.update_one(
        {"_id": ObjectId(token["student_id"])},
        {"$set": {"pending_fees": 0}}
    )
    
    # Notify student
    await manager.send_notification(
        token["student_id"],
        {
            "type": "payment_complete",
            "message": "Your fee payment has been completed successfully!",
            "receipt_number": receipt_number
        }
    )
    
    # Auto-call next token in queue
    await queue_service.auto_call_next_token()
    
    # Send pre-turn notifications
    await queue_service.send_pre_turn_notifications()
    
    # Broadcast queue update
    await queue_service.broadcast_queue_update()
    
    return {
        "message": f"Token {token['token_number']} marked as finished",
        "receipt_number": receipt_number
    }


@router.post("/token/{token_id}/cancel")
async def cancel_token(token_id: str, current_admin: dict = Depends(get_current_admin)):
    """Cancel a token"""
    db = get_database()
    
    token = await db.tokens.find_one({"_id": ObjectId(token_id)})
    if not token:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Token not found"
        )
    
    await db.tokens.update_one(
        {"_id": ObjectId(token_id)},
        {"$set": {"status": TokenStatus.CANCELLED.value}}
    )
    
    # Notify student
    await manager.send_notification(
        token["student_id"],
        {
            "type": "token_cancelled",
            "message": "Your token has been cancelled by the admin."
        }
    )
    
    # Advance queue
    await queue_service.advance_queue()
    
    return {"message": f"Token {token['token_number']} has been cancelled"}


@router.post("/queue/advance")
async def advance_queue(current_admin: dict = Depends(get_current_admin)):
    """Manually advance to the next token"""
    await queue_service.advance_queue()
    return {"message": "Queue advanced"}


@router.post("/queue/pause")
async def pause_queue(current_admin: dict = Depends(get_current_admin)):
    """Pause the queue - no new tokens will be called"""
    await queue_service.pause_queue()
    return {"message": "Queue has been paused", "is_paused": True}


@router.post("/queue/resume")
async def resume_queue(current_admin: dict = Depends(get_current_admin)):
    """Resume the queue - will auto-call next token"""
    await queue_service.resume_queue()
    return {"message": "Queue has been resumed", "is_paused": False}


@router.get("/queue/settings")
async def get_queue_settings(current_admin: dict = Depends(get_current_admin)):
    """Get current queue settings including pause status and current serving token"""
    settings = await queue_service.get_queue_settings()
    return settings


@router.get("/stats")
async def get_stats(current_admin: dict = Depends(get_current_admin)):
    """Get daily statistics"""
    db = get_database()
    today_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    
    # Count tokens by status for today
    pipeline = [
        {"$match": {"raised_time": {"$gte": today_start}}},
        {"$group": {"_id": "$status", "count": {"$sum": 1}}}
    ]
    
    results = await db.tokens.aggregate(pipeline).to_list(length=100)
    
    stats = {
        "total_tokens": 0,
        "finished": 0,
        "cancelled": 0,
        "expired": 0,
        "in_queue": 0,
        "total_fees_collected": 0
    }
    
    for result in results:
        stats["total_tokens"] += result["count"]
        if result["_id"] == TokenStatus.FINISHED.value:
            stats["finished"] = result["count"]
        elif result["_id"] == TokenStatus.CANCELLED.value:
            stats["cancelled"] = result["count"]
        elif result["_id"] == TokenStatus.EXPIRED.value:
            stats["expired"] = result["count"]
        elif result["_id"] in [TokenStatus.ACTIVE.value, TokenStatus.CALLED.value, 
                               TokenStatus.CONFIRMED.value, TokenStatus.RAISED.value]:
            stats["in_queue"] += result["count"]
    
    # Calculate total fees collected
    fees_pipeline = [
        {
            "$match": {
                "raised_time": {"$gte": today_start},
                "status": TokenStatus.FINISHED.value
            }
        },
        {"$group": {"_id": None, "total": {"$sum": "$pending_fee_amount"}}}
    ]
    
    fees_result = await db.tokens.aggregate(fees_pipeline).to_list(length=1)
    if fees_result:
        stats["total_fees_collected"] = fees_result[0]["total"]
    
    return stats


@router.get("/token/{token_id}/receipt")
async def generate_payment_receipt(
    token_id: str,
    current_admin: dict = Depends(get_current_admin)
):
    """Generate payment receipt for a finished token"""
    db = get_database()
    
    token = await db.tokens.find_one({"_id": ObjectId(token_id)})
    if not token:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Token not found"
        )
    
    if token["status"] != TokenStatus.FINISHED.value:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Can only generate receipt for finished tokens"
        )
    
    token["id"] = str(token["_id"])
    payment_data = {
        "receipt_number": token.get("receipt_number", "N/A"),
        "counter_number": current_admin.get("counter_number", 1)
    }
    
    pdf_buffer = receipt_service.generate_payment_receipt(token, payment_data)
    
    return StreamingResponse(
        pdf_buffer,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f"attachment; filename=receipt_{token['token_number']}.pdf"
        }
    )


# Cabin Status Management
@router.get("/cabin-status", response_model=CabinStatusResponse)
async def get_cabin_status(current_admin: dict = Depends(get_current_admin)):
    """Get current cabin status"""
    return await cabin_status_service.get_cabin_status()


@router.post("/cabin-status/{status}")
async def update_cabin_status(status: CabinStatus, current_admin: dict = Depends(get_current_admin)):
    """Update cabin status (OPEN/CLOSED)"""
    updated_status = await cabin_status_service.update_cabin_status(
        status=status,
        updated_by=current_admin["username"]
    )
    
    # Broadcast status update to all connected clients
    await manager.broadcast({
        "type": "cabin_status_update",
        "data": {
            "status": status.value,
            "updated_by": current_admin["username"],
            "updated_at": updated_status.updated_at.isoformat()
        }
    })
    
    return {"message": f"Cabin status updated to {status.value}", "status": updated_status}


# Daily Reports
@router.get("/report/daily")
async def get_daily_report(date: str = None, current_admin: dict = Depends(get_current_admin)):
    """Get daily report data for a specific date (YYYY-MM-DD format)"""
    try:
        if date:
            report_date = datetime.strptime(date, "%Y-%m-%d")
        else:
            report_date = datetime.now()
        
        report_data = await daily_report_service.get_daily_report_data(report_date)
        return report_data
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid date format. Use YYYY-MM-DD"
        )


@router.get("/report/daily/pdf")
async def download_daily_report_pdf(date: str = None, current_admin: dict = Depends(get_current_admin)):
    """Download daily report as PDF"""
    try:
        if date:
            report_date = datetime.strptime(date, "%Y-%m-%d")
        else:
            report_date = datetime.now()
        
        pdf_buffer = await daily_report_service.generate_pdf_report(report_date)
        
        return StreamingResponse(
            pdf_buffer,
            media_type="application/pdf",
            headers={
                "Content-Disposition": f"attachment; filename=daily_report_{report_date.strftime('%Y-%m-%d')}.pdf"
            }
        )
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid date format. Use YYYY-MM-DD"
        )
