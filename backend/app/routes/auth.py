from fastapi import APIRouter, HTTPException, status
from datetime import datetime, timedelta
from bson import ObjectId
from app.database import get_database
from app.models import (
    StudentCreate, StudentLogin, StudentResponse,
    AdminCreate, AdminLogin, AdminResponse, Token
)
from app.auth import get_password_hash, verify_password, create_access_token
from app.config import settings

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/student/register", response_model=StudentResponse)
async def register_student(student: StudentCreate):
    db = get_database()
    
    # Check if student already exists
    existing = await db.students.find_one({"register_number": student.register_number})
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Student with this register number already exists"
        )
    
    # Create student
    student_dict = student.model_dump()
    student_dict["password"] = get_password_hash(student.password)
    student_dict["created_at"] = datetime.utcnow()
    
    result = await db.students.insert_one(student_dict)
    
    created_student = await db.students.find_one({"_id": result.inserted_id})
    created_student["id"] = str(created_student["_id"])
    del created_student["_id"]
    del created_student["password"]
    
    return created_student


@router.post("/student/login", response_model=Token)
async def login_student(login_data: StudentLogin):
    db = get_database()
    
    student = await db.students.find_one({"register_number": login_data.register_number})
    if not student:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials"
        )
    
    if not verify_password(login_data.password, student["password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials"
        )
    
    access_token_expires = timedelta(minutes=settings.access_token_expire_minutes)
    access_token = create_access_token(
        data={"sub": str(student["_id"]), "user_type": "student"},
        expires_delta=access_token_expires
    )
    
    return Token(
        access_token=access_token,
        token_type="bearer",
        user_type="student",
        user_id=str(student["_id"])
    )


@router.post("/admin/register", response_model=AdminResponse)
async def register_admin(admin: AdminCreate):
    db = get_database()
    
    # Check if admin already exists
    existing = await db.admins.find_one({"username": admin.username})
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Admin with this username already exists"
        )
    
    # Create admin
    admin_dict = admin.model_dump()
    admin_dict["password"] = get_password_hash(admin.password)
    admin_dict["created_at"] = datetime.utcnow()
    
    result = await db.admins.insert_one(admin_dict)
    
    created_admin = await db.admins.find_one({"_id": result.inserted_id})
    created_admin["id"] = str(created_admin["_id"])
    del created_admin["_id"]
    del created_admin["password"]
    
    return created_admin


@router.post("/admin/login", response_model=Token)
async def login_admin(login_data: AdminLogin):
    db = get_database()
    
    admin = await db.admins.find_one({"username": login_data.username})
    if not admin:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials"
        )
    
    if not verify_password(login_data.password, admin["password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials"
        )
    
    access_token_expires = timedelta(minutes=settings.access_token_expire_minutes)
    access_token = create_access_token(
        data={"sub": str(admin["_id"]), "user_type": "admin"},
        expires_delta=access_token_expires
    )
    
    return Token(
        access_token=access_token,
        token_type="bearer",
        user_type="admin",
        user_id=str(admin["_id"])
    )
