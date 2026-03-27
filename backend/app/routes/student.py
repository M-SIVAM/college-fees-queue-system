from fastapi import APIRouter, HTTPException, status, Depends
from fastapi.responses import StreamingResponse
from datetime import datetime
from bson import ObjectId
from typing import List, Optional
from app.database import get_database
from app.models import TokenResponse, TokenStatus, TokenConfirmation, StudentResponse
from app.auth import get_current_student
from app.services.queue_service import queue_service
from app.services.receipt_service import receipt_service
from app.services.cabin_status_service import cabin_status_service

router = APIRouter(prefix="/student", tags=["Student"])


@router.get("/me", response_model=StudentResponse)
async def get_current_student_info(current_student: dict = Depends(get_current_student)):
    student = current_student.copy()
    if "password" in student:
        del student["password"]
    if "_id" in student:
        del student["_id"]
    return student


@router.get("/token", response_model=Optional[TokenResponse])
async def get_my_token(current_student: dict = Depends(get_current_student)):
    """Get the current active token for the logged-in student"""
    token = await queue_service.get_student_token(current_student["id"])
    return token


@router.post("/token/raise", response_model=TokenResponse)
async def raise_token(current_student: dict = Depends(get_current_student)):
    """Raise a new token for the student"""
    
    # Check if tokens can be raised (cabin status and college hours)
    can_raise, message = await cabin_status_service.can_raise_token()
    if not can_raise:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=message
        )
    
    db = get_database()
    
    # Check if student already has an active token
    existing_token = await queue_service.get_student_token(current_student["id"])
    if existing_token:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You already have an active token"
        )
    
    # Get next token number
    token_number = await queue_service.get_next_token_number()
    
    # Get queue position (for new token, it's end of queue)
    active_queue = await queue_service.get_active_queue()
    queue_position = len(active_queue) + 1
    
    # Calculate times based on last token in queue
    expected_service_time = await queue_service.calculate_expected_service_time(queue_position)
    expiry_time = await queue_service.calculate_expiry_time(expected_service_time)
    
    # Create token with ACTIVE status
    token_data = {
        "token_number": token_number,
        "student_id": current_student["id"],
        "student_register_number": current_student["register_number"],
        "student_name": current_student["name"],
        "pending_fee_amount": current_student.get("pending_fees", 0),
        "status": TokenStatus.ACTIVE.value,
        "raised_time": datetime.utcnow(),
        "expected_service_time": expected_service_time,
        "expiry_time": expiry_time
    }
    
    result = await db.tokens.insert_one(token_data)
    
    created_token = await db.tokens.find_one({"_id": result.inserted_id})
    created_token["id"] = str(created_token["_id"])
    created_token["queue_position"] = queue_position
    del created_token["_id"]
    
    # Broadcast queue update
    await queue_service.broadcast_queue_update()
    
    # If this is the first token in queue, auto-call it
    if queue_position == 1:
        await queue_service.auto_call_next_token()
    
    # Refresh token data after potential auto-call
    updated_token = await db.tokens.find_one({"_id": result.inserted_id})
    updated_token["id"] = str(updated_token["_id"])
    updated_token["queue_position"] = queue_position
    del updated_token["_id"]
    
    return updated_token


@router.post("/token/confirm")
async def confirm_arrival(
    confirmation: TokenConfirmation,
    current_student: dict = Depends(get_current_student)
):
    """Confirm or decline arrival when token is called"""
    db = get_database()
    
    token = await queue_service.get_student_token(current_student["id"])
    if not token:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No active token found"
        )
    
    if token["status"] not in [TokenStatus.CALLED.value, TokenStatus.ACTIVE.value]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Token is not in a state that can be confirmed"
        )
    
    if confirmation.confirmed:
        # Student confirms arrival
        await db.tokens.update_one(
            {"_id": ObjectId(token["id"])},
            {
                "$set": {
                    "status": TokenStatus.CONFIRMED.value,
                    "confirmed_time": datetime.utcnow()
                }
            }
        )
        message = "Your arrival has been confirmed. Please proceed to the counter."
    else:
        # Student declines - cancel the token
        await db.tokens.update_one(
            {"_id": ObjectId(token["id"])},
            {"$set": {"status": TokenStatus.CANCELLED.value}}
        )
        message = "Your token has been cancelled."
    
    # Advance queue
    await queue_service.advance_queue()
    
    return {"message": message, "confirmed": confirmation.confirmed}


@router.post("/token/cancel")
async def cancel_token(current_student: dict = Depends(get_current_student)):
    """Cancel the current token"""
    db = get_database()
    
    token = await queue_service.get_student_token(current_student["id"])
    if not token:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No active token found"
        )
    
    await db.tokens.update_one(
        {"_id": ObjectId(token["id"])},
        {"$set": {"status": TokenStatus.CANCELLED.value}}
    )
    
    # Advance queue
    await queue_service.advance_queue()
    
    return {"message": "Token cancelled successfully"}


@router.post("/token/ready-check")
async def respond_ready_check(
    response: TokenConfirmation,
    current_student: dict = Depends(get_current_student)
):
    """Respond to ready check notification - confirm if student will come or not"""
    db = get_database()
    
    token = await queue_service.get_student_token(current_student["id"])
    if not token:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No active token found"
        )
    
    if response.confirmed:
        # Student confirms they will come
        return {"message": "Thank you for confirming! Please be ready when your turn comes.", "confirmed": True}
    else:
        # Student says they won't come - remove from queue
        await db.tokens.update_one(
            {"_id": ObjectId(token["id"])},
            {"$set": {"status": TokenStatus.CANCELLED.value}}
        )
        
        # Advance queue
        await queue_service.advance_queue()
        
        return {"message": "Your token has been cancelled as you indicated you won't be coming.", "confirmed": False}


@router.get("/token/download")
async def download_token_receipt(current_student: dict = Depends(get_current_student)):
    """Download token receipt as PDF"""
    token = await queue_service.get_student_token(current_student["id"])
    if not token:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No active token found"
        )
    
    pdf_buffer = receipt_service.generate_token_receipt(token)
    
    return StreamingResponse(
        pdf_buffer,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f"attachment; filename=token_{token['token_number']}.pdf"
        }
    )


@router.get("/queue/status")
async def get_queue_status(current_student: dict = Depends(get_current_student)):
    """Get current queue status"""
    queue = await queue_service.get_active_queue()
    current = await queue_service.get_current_serving_token()
    my_token = await queue_service.get_student_token(current_student["id"])
    queue_settings = await queue_service.get_queue_settings()
    
    # Get cabin status and token raising eligibility
    can_raise, message = await cabin_status_service.can_raise_token()
    cabin_status_data = await cabin_status_service.get_cabin_status()
    
    return {
        "current_token": current,
        "my_token": my_token,
        "total_in_queue": len(queue),
        "queue": queue[:10],  # Show next 10 tokens
        "is_paused": queue_settings.get("is_paused", False),
        "current_serving_token_number": queue_settings.get("current_serving_token_number"),
        "cabin_status": {
            "status": cabin_status_data.status.value,
            "can_raise_token": (can_raise, message),
            "updated_at": cabin_status_data.updated_at.isoformat()
        }
    }


@router.get("/cabin-status")
async def get_cabin_status(current_student: dict = Depends(get_current_student)):
    """Get cabin status and token raising eligibility"""
    can_raise, message = await cabin_status_service.can_raise_token()
    cabin_status_data = await cabin_status_service.get_cabin_status()
    
    return {
        "status": cabin_status_data.status.value,
        "can_raise_token": can_raise,
        "message": message,
        "updated_at": cabin_status_data.updated_at.isoformat()
    }


@router.get("/token/history", response_model=List[TokenResponse])
async def get_token_history(current_student: dict = Depends(get_current_student)):
    """Get token history for the student"""
    db = get_database()
    
    cursor = db.tokens.find(
        {"student_id": current_student["id"]}
    ).sort("raised_time", -1).limit(20)
    
    tokens = await cursor.to_list(length=20)
    
    for token in tokens:
        token["id"] = str(token["_id"])
        del token["_id"]
    
    return tokens
