"""Clear all tokens from database"""
import asyncio
from motor.motor_asyncio import AsyncIOMotorClient

async def clear_tokens():
    client = AsyncIOMotorClient("mongodb://localhost:27017/")
    db = client["college_fees_queue"]
    result = await db.tokens.delete_many({})
    print(f"Deleted {result.deleted_count} tokens")
    client.close()

if __name__ == "__main__":
    asyncio.run(clear_tokens())
