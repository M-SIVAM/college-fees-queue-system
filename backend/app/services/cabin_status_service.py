from datetime import datetime, time
from typing import Optional
from app.database import get_database
from app.models import CabinStatus, CabinStatusModel, CabinStatusResponse
import logging

logger = logging.getLogger(__name__)

class CabinStatusService:
    def __init__(self):
        pass
        
    async def get_cabin_status(self) -> CabinStatusResponse:
        """Get current cabin status"""
        try:
            db = get_database()
            collection = db.cabin_status
            status_doc = await collection.find_one({}, sort=[("updated_at", -1)])
            
            if status_doc:
                return CabinStatusResponse(
                    status=status_doc["status"],
                    updated_by=status_doc["updated_by"],
                    updated_at=status_doc["updated_at"]
                )
            else:
                # Default status if none exists
                return CabinStatusResponse(
                    status=CabinStatus.CLOSED,
                    updated_by="system",
                    updated_at=datetime.utcnow()
                )
        except Exception as e:
            logger.error(f"Error getting cabin status: {str(e)}")
            raise
    
    async def update_cabin_status(self, status: CabinStatus, updated_by: str) -> CabinStatusResponse:
        """Update cabin status"""
        try:
            db = get_database()
            collection = db.cabin_status
            
            status_data = CabinStatusModel(
                status=status,
                updated_by=updated_by,
                updated_at=datetime.utcnow()
            )
            
            await collection.insert_one(status_data.dict())
            
            return CabinStatusResponse(
                status=status,
                updated_by=updated_by,
                updated_at=status_data.updated_at
            )
        except Exception as e:
            logger.error(f"Error updating cabin status: {str(e)}")
            raise
    
    def is_within_college_hours(self) -> bool:
        """Check if current time is within college hours (9 AM to 5 PM)"""
        now = datetime.now().time()
        start_time = time(9, 0)  # 9:00 AM
        end_time = time(17, 0)   # 5:00 PM
        
        return start_time <= now <= end_time
    
    async def can_raise_token(self) -> tuple[bool, str]:
        """Check if tokens can be raised based on cabin status and college hours"""
        try:
            # Check college hours
            if not self.is_within_college_hours():
                return False, "Tokens can only be raised during college hours (9:00 AM - 5:00 PM)"
            
            # Check cabin status
            cabin_status = await self.get_cabin_status()
            if cabin_status.status == CabinStatus.CLOSED:
                return False, "Token raising is currently disabled by admin"
            
            return True, "Token can be raised"
        except Exception as e:
            logger.error(f"Error checking token eligibility: {str(e)}")
            return False, "System error. Please try again."

# Create singleton instance
cabin_status_service = CabinStatusService()