from motor.motor_asyncio import AsyncIOMotorClient
from app.config import settings

client: AsyncIOMotorClient = None
database = None


async def connect_to_mongo():
    global client, database
    client = AsyncIOMotorClient(settings.mongodb_url)
    database = client[settings.database_name]
    
    # Create indexes
    await database.students.create_index("register_number", unique=True)
    await database.admins.create_index("username", unique=True)
    await database.tokens.create_index("token_number")
    await database.tokens.create_index("status")
    await database.tokens.create_index("student_id")
    
    # Initialize queue settings if not exists
    queue_settings = await database.queue_settings.find_one({"_id": "settings"})
    if not queue_settings:
        await database.queue_settings.insert_one({
            "_id": "settings",
            "is_paused": False,
            "current_serving_token": None,
            "current_serving_token_number": None
        })
    
    print("Connected to MongoDB")


async def close_mongo_connection():
    global client
    if client:
        client.close()
        print("Disconnected from MongoDB")


def get_database():
    return database
