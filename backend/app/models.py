from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime
from enum import Enum
from bson import ObjectId


class PyObjectId(ObjectId):
    @classmethod
    def __get_validators__(cls):
        yield cls.validate

    @classmethod
    def validate(cls, v, handler):
        if not ObjectId.is_valid(v):
            raise ValueError("Invalid ObjectId")
        return ObjectId(v)

    @classmethod
    def __get_pydantic_json_schema__(cls, field_schema):
        field_schema.update(type="string")


class TokenStatus(str, Enum):
    RAISED = "RAISED"
    ACTIVE = "ACTIVE"
    CALLED = "CALLED"
    CONFIRMED = "CONFIRMED"
    FINISHED = "FINISHED"
    CANCELLED = "CANCELLED"
    EXPIRED = "EXPIRED"


# Student Models
class StudentBase(BaseModel):
    register_number: str
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    department: Optional[str] = None
    pending_fees: float = 0.0


class StudentCreate(StudentBase):
    password: str


class StudentLogin(BaseModel):
    register_number: str
    password: str


class StudentResponse(StudentBase):
    id: str
    created_at: datetime

    class Config:
        from_attributes = True


# Admin Models
class AdminBase(BaseModel):
    username: str
    name: str
    counter_number: int = 1


class AdminCreate(AdminBase):
    password: str


class AdminLogin(BaseModel):
    username: str
    password: str


class AdminResponse(AdminBase):
    id: str
    created_at: datetime

    class Config:
        from_attributes = True


# Cabin Status Models
class CabinStatus(str, Enum):
    OPEN = "OPEN"
    CLOSED = "CLOSED"


class CabinStatusModel(BaseModel):
    status: CabinStatus = CabinStatus.OPEN
    updated_by: str
    updated_at: datetime


class CabinStatusResponse(BaseModel):
    status: CabinStatus
    updated_by: str
    updated_at: datetime
    college_hours: dict = {
        "start": "09:00",
        "end": "17:00"
    }


# Daily Report Models
class DailyReportData(BaseModel):
    date: str
    total_tokens: int
    completed_tokens: int
    cancelled_tokens: int
    expired_tokens: int
    total_fees_collected: float
    tokens_by_hour: dict
    department_wise_stats: dict


# Token Models
class TokenBase(BaseModel):
    token_number: int
    student_id: str
    student_register_number: str
    student_name: str
    pending_fee_amount: float
    status: TokenStatus = TokenStatus.RAISED


class TokenCreate(BaseModel):
    student_id: str


class TokenResponse(TokenBase):
    id: str
    raised_time: datetime
    expected_service_time: Optional[datetime] = None
    expiry_time: Optional[datetime] = None
    confirmed_time: Optional[datetime] = None
    finished_time: Optional[datetime] = None
    queue_position: Optional[int] = None

    class Config:
        from_attributes = True


class TokenConfirmation(BaseModel):
    confirmed: bool  # True for "I'm Coming", False for "Not Available"


# Queue Status
class QueueStatus(BaseModel):
    current_token: Optional[TokenResponse] = None
    next_tokens: List[TokenResponse] = []
    total_in_queue: int = 0
    estimated_wait_time: int = 0  # in minutes


# Notification Models
class NotificationBase(BaseModel):
    student_id: str
    message: str
    notification_type: str  # "PRE_TURN", "CALLED", "EXPIRED", etc.
    read: bool = False


class NotificationResponse(NotificationBase):
    id: str
    created_at: datetime

    class Config:
        from_attributes = True


# Auth Models
class Token(BaseModel):
    access_token: str
    token_type: str
    user_type: str  # "student" or "admin"
    user_id: str


class TokenData(BaseModel):
    user_id: Optional[str] = None
    user_type: Optional[str] = None


# WebSocket Messages
class WSMessage(BaseModel):
    type: str  # "queue_update", "notification", "token_called", etc.
    data: dict
