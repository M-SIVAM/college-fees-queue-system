"""
Database Seed Script
Adds 1 admin and 10 students to the database
"""

import asyncio
from motor.motor_asyncio import AsyncIOMotorClient
import bcrypt
from datetime import datetime

# MongoDB connection
MONGO_URL = "mongodb://localhost:27017/"
DATABASE_NAME = "college_fees_queue"

def hash_password(password: str) -> str:
    password_bytes = password.encode('utf-8')
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(password_bytes, salt)
    return hashed.decode('utf-8')

async def seed_database():
    # Connect to MongoDB
    client = AsyncIOMotorClient(MONGO_URL)
    db = client[DATABASE_NAME]
    
    print("Connected to MongoDB...")
    
    # Clear existing data
    await db.admins.delete_many({})
    await db.students.delete_many({})
    await db.tokens.delete_many({})
    
    print("Cleared existing data...")
    
    # Add admin
    admin_data = {
        "username": "mayil",
        "password": hash_password("1207"),
        "name": "Admin User",
        "counter_number": 1,
        "is_active": True,
        "created_at": datetime.utcnow()
    }
    
    await db.admins.insert_one(admin_data)
    print("Added admin: username='mayil', password='1207'")
    
    # Add 10 students
    students = []
    for i in range(1, 11):
        reg_num = f"927624bad{i:03d}"  # 927624bad001 to 927624bad010
        student_data = {
            "register_number": reg_num,
            "password": hash_password("mkce@2025"),
            "name": f"Student {i}",
            "email": f"student{i}@mkce.ac.in",
            "phone": f"900000000{i}",
            "department": "B.Arch",
            "pending_fees": 50000 + (i * 1000),  # Varying pending fees
            "created_at": datetime.utcnow()
        }
        students.append(student_data)
    
    await db.students.insert_many(students)
    print(f"Added {len(students)} students:")
    for i in range(1, 11):
        print(f"  - Register Number: 927624bad{i:03d}, Password: mkce@2025")
    
    # Create indexes
    await db.students.create_index("register_number", unique=True)
    await db.admins.create_index("username", unique=True)
    await db.tokens.create_index("token_number")
    await db.tokens.create_index("student_id")
    await db.tokens.create_index("status")
    
    print("\nDatabase seeding completed successfully!")
    print("\n" + "="*50)
    print("LOGIN CREDENTIALS:")
    print("="*50)
    print("\nADMIN:")
    print("  Username: mayil")
    print("  Password: 1207")
    print("\nSTUDENTS:")
    print("  Register Numbers: 927624bad001 to 927624bad010")
    print("  Password (for all): mkce@2025")
    print("="*50)
    
    client.close()

if __name__ == "__main__":
    asyncio.run(seed_database())
