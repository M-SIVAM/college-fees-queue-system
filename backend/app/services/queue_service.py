from datetime import datetime, timedelta
from typing import Optional, List
from bson import ObjectId
from app.database import get_database
from app.models import TokenStatus
from app.config import settings
from app.websocket_manager import manager
from app.services.cabin_status_service import cabin_status_service
import asyncio


class QueueService:
    def __init__(self):
        self.service_time_per_token = 3  # Average minutes per token

    async def is_queue_paused(self) -> bool:
        """Check if the queue is paused"""
        db = get_database()
        settings = await db.queue_settings.find_one({"_id": "settings"})
        return settings.get("is_paused", False) if settings else False

    async def pause_queue(self):
        """Pause the queue"""
        db = get_database()
        await db.queue_settings.update_one(
            {"_id": "settings"},
            {"$set": {"is_paused": True}},
            upsert=True
        )
        await self.broadcast_queue_update()

    async def resume_queue(self):
        """Resume the queue"""
        db = get_database()
        await db.queue_settings.update_one(
            {"_id": "settings"},
            {"$set": {"is_paused": False}},
            upsert=True
        )
        # Auto-call next token when resuming
        await self.auto_call_next_token()
        await self.broadcast_queue_update()

    async def update_current_serving(self, token):
        """Update the current serving token in settings"""
        db = get_database()
        if token:
            await db.queue_settings.update_one(
                {"_id": "settings"},
                {"$set": {
                    "current_serving_token": str(token.get("_id", token.get("id"))),
                    "current_serving_token_number": token.get("token_number")
                }},
                upsert=True
            )
        else:
            await db.queue_settings.update_one(
                {"_id": "settings"},
                {"$set": {
                    "current_serving_token": None,
                    "current_serving_token_number": None
                }},
                upsert=True
            )

    async def get_queue_settings(self) -> dict:
        """Get queue settings including pause status and current serving token"""
        db = get_database()
        settings = await db.queue_settings.find_one({"_id": "settings"})
        if settings:
            del settings["_id"]
            return settings
        return {"is_paused": False, "current_serving_token": None, "current_serving_token_number": None}

    async def get_next_token_number(self) -> int:
        """Get the next token number for today"""
        db = get_database()
        today_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
        
        last_token = await db.tokens.find_one(
            {"raised_time": {"$gte": today_start}},
            sort=[("token_number", -1)]
        )
        
        if last_token:
            return last_token["token_number"] + 1
        return 1

    async def get_last_token_expiry_time(self) -> Optional[datetime]:
        """Get the expiry time of the last token in queue to calculate new token's service time"""
        db = get_database()
        active_statuses = [TokenStatus.RAISED.value, TokenStatus.ACTIVE.value,
                          TokenStatus.CALLED.value, TokenStatus.CONFIRMED.value]
        
        last_token = await db.tokens.find_one(
            {"status": {"$in": active_statuses}},
            sort=[("expected_service_time", -1)]
        )
        
        if last_token and last_token.get("expected_service_time"):
            return last_token["expected_service_time"]
        return None

    async def calculate_expected_service_time(self, queue_position: int) -> datetime:
        """Calculate expected service time based on last token in queue"""
        # Get the last token's expected service time
        last_expiry = await self.get_last_token_expiry_time()
        
        if last_expiry:
            # New token's service time starts after last token's service time
            return last_expiry + timedelta(minutes=self.service_time_per_token)
        else:
            # If queue is empty, service starts immediately with a small buffer
            return datetime.utcnow() + timedelta(minutes=1)

    async def calculate_expiry_time(self, expected_service_time: datetime) -> datetime:
        """Calculate token expiry time based on expected service time"""
        return expected_service_time + timedelta(minutes=settings.token_validity_minutes)

    async def get_queue_position(self, token_id: str) -> int:
        """Get current position in queue for a token"""
        db = get_database()
        token = await db.tokens.find_one({"_id": ObjectId(token_id)})
        
        if not token:
            return 0
        
        active_statuses = [TokenStatus.RAISED, TokenStatus.ACTIVE, TokenStatus.CALLED, TokenStatus.CONFIRMED]
        
        count = await db.tokens.count_documents({
            "status": {"$in": [s.value for s in active_statuses]},
            "raised_time": {"$lt": token["raised_time"]}
        })
        
        return count + 1

    async def get_active_queue(self) -> List[dict]:
        """Get all active tokens in queue order"""
        db = get_database()
        active_statuses = [TokenStatus.RAISED.value, TokenStatus.ACTIVE.value, 
                          TokenStatus.CALLED.value, TokenStatus.CONFIRMED.value]
        
        cursor = db.tokens.find(
            {"status": {"$in": active_statuses}}
        ).sort("raised_time", 1)
        
        tokens = await cursor.to_list(length=100)
        
        for i, token in enumerate(tokens):
            token["id"] = str(token["_id"])
            token["queue_position"] = i + 1
            del token["_id"]
        
        return tokens

    async def get_current_serving_token(self) -> Optional[dict]:
        """Get the token currently being served"""
        db = get_database()
        
        # Check for CONFIRMED token first, then CALLED
        token = await db.tokens.find_one(
            {"status": {"$in": [TokenStatus.CONFIRMED.value, TokenStatus.CALLED.value]}},
            sort=[("raised_time", 1)]
        )
        
        if token:
            token["id"] = str(token["_id"])
            del token["_id"]
        
        return token

    async def check_and_expire_tokens(self):
        """Check and expire tokens that have exceeded their validity window"""
        db = get_database()
        current_time = datetime.utcnow()
        
        # Find tokens that should be expired (only CALLED tokens that weren't confirmed in time)
        expired_tokens = await db.tokens.find({
            "status": TokenStatus.CALLED.value,
            "expiry_time": {"$lt": current_time}
        }).to_list(length=100)
        
        for token in expired_tokens:
            await db.tokens.update_one(
                {"_id": token["_id"]},
                {"$set": {"status": TokenStatus.EXPIRED.value}}
            )
            
            # Notify the student
            await manager.send_notification(
                token["student_id"],
                {
                    "type": "token_expired",
                    "message": "Your token has expired due to timeout.",
                    "token_number": token["token_number"]
                }
            )
        
        if expired_tokens:
            # Auto-call next token after expiry
            await self.auto_call_next_token()
            await self.broadcast_queue_update()

    async def auto_call_next_token(self):
        """Automatically call the next token in queue"""
        db = get_database()
        
        # Check if queue is paused
        if await self.is_queue_paused():
            return None
        
        # Check if there's already a CALLED or CONFIRMED token being served
        serving_token = await db.tokens.find_one({
            "status": {"$in": [TokenStatus.CALLED.value, TokenStatus.CONFIRMED.value]}
        })
        
        if serving_token:
            # Already serving someone, update current serving and don't auto-call
            await self.update_current_serving(serving_token)
            return None
        
        # Get the next ACTIVE token in queue
        next_token = await db.tokens.find_one(
            {"status": TokenStatus.ACTIVE.value},
            sort=[("raised_time", 1)]
        )
        
        if next_token:
            # Update to CALLED status
            await db.tokens.update_one(
                {"_id": next_token["_id"]},
                {"$set": {"status": TokenStatus.CALLED.value}}
            )
            
            # Update current serving token
            await self.update_current_serving(next_token)
            
            # Notify the student
            await manager.notify_token_called(
                next_token["student_id"],
                {
                    "token_number": next_token["token_number"],
                    "message": "Your token is being called! Please confirm your arrival."
                }
            )
            
            # Notify students who are next in line
            await self.send_pre_turn_notifications()
            
            await self.broadcast_queue_update()
            return next_token
        
        # No more tokens, clear current serving
        await self.update_current_serving(None)
        return None

    async def advance_queue(self):
        """Advance the queue - auto call next token"""
        # Auto-call next token
        await self.auto_call_next_token()
        
        # Check for pre-turn notifications (3-4 positions ahead)
        await self.send_pre_turn_notifications()
        
        await self.broadcast_queue_update()

    async def send_pre_turn_notifications(self):
        """Send notifications to students who are close to being called"""
        queue = await self.get_active_queue()
        
        for i, token in enumerate(queue):
            # Position 0 is current serving, position 1 is next
            if i == 1:
                # Next in line - send urgent notification
                await manager.send_notification(
                    token["student_id"],
                    {
                        "type": "next_in_line",
                        "message": "🚨 You are NEXT! Please be ready, the current token is almost done.",
                        "token_number": token["token_number"],
                        "positions_ahead": 1
                    }
                )
            elif i == 2:
                # 2 positions ahead - send ready check notification
                await manager.send_notification(
                    token["student_id"],
                    {
                        "type": "ready_check",
                        "message": "⏰ You are 2 turns away! Will you be able to come? Please confirm within 60 seconds or you may be removed from the queue.",
                        "token_number": token["token_number"],
                        "token_id": token["id"],
                        "positions_ahead": 2,
                        "timeout_seconds": 60
                    }
                )
            elif 3 <= i <= 4:
                # 3-4 positions ahead
                await manager.notify_pre_turn(
                    token["student_id"],
                    i
                )

    async def send_pre_turn_notifications(self):
        """Send notifications to students who are 3 tokens ahead"""
        try:
            current_token = await self.get_current_serving_token()
            if not current_token:
                return
            
            current_token_number = current_token.get("token_number", 0)
            target_token_number = current_token_number + 3
            
            db = get_database()
            
            # Find the token that is 3 positions ahead
            target_token = await db.tokens.find_one({
                "token_number": target_token_number,
                "status": {"$in": [TokenStatus.ACTIVE.value, TokenStatus.RAISED.value]}
            })
            
            if target_token:
                await manager.send_notification(
                    target_token["student_id"],
                    {
                        "type": "pre_turn_alert",
                        "message": f"Your turn is approaching! You are 3 tokens away. Token {target_token_number} - Please be ready.",
                        "token_number": target_token_number,
                        "current_token": current_token_number
                    }
                )
                
        except Exception as e:
            print(f"Error sending pre-turn notifications: {str(e)}")

    async def broadcast_queue_update(self):
        """Broadcast current queue status to all connected clients"""
        queue = await self.get_active_queue()
        current = await self.get_current_serving_token()
        queue_settings = await self.get_queue_settings()
        
        # Include cabin status in queue update
        cabin_status = await cabin_status_service.get_cabin_status()
        
        queue_data = {
            "current_token": current,
            "queue": queue[:10],  # Next 10 tokens
            "total_in_queue": len(queue),
            "is_paused": queue_settings.get("is_paused", False),
            "current_serving_token_number": queue_settings.get("current_serving_token_number"),
            "cabin_status": {
                "status": cabin_status.status.value,
                "college_hours": cabin_status.college_hours,
                "can_raise_token": await cabin_status_service.can_raise_token()
            }
        }
        
        await manager.broadcast_queue_update(queue_data)

    async def get_student_token(self, student_id: str) -> Optional[dict]:
        """Get active token for a student"""
        db = get_database()
        active_statuses = [TokenStatus.RAISED.value, TokenStatus.ACTIVE.value,
                          TokenStatus.CALLED.value, TokenStatus.CONFIRMED.value]
        
        token = await db.tokens.find_one({
            "student_id": student_id,
            "status": {"$in": active_statuses}
        })
        
        if token:
            token["id"] = str(token["_id"])
            token["queue_position"] = await self.get_queue_position(token["id"])
            del token["_id"]
        
        return token


queue_service = QueueService()
