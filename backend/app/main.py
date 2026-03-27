from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from contextlib import asynccontextmanager
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from datetime import datetime
import json

from app.database import connect_to_mongo, close_mongo_connection
from app.routes import auth, student, admin
from app.websocket_manager import manager
from app.services.queue_service import queue_service

scheduler = AsyncIOScheduler()


class CustomJSONEncoder(json.JSONEncoder):
    """Custom JSON encoder that ensures datetime is serialized with Z suffix for UTC"""
    def default(self, obj):
        if isinstance(obj, datetime):
            # Ensure datetime is serialized with Z suffix to indicate UTC
            return obj.isoformat() + 'Z' if not obj.isoformat().endswith('Z') else obj.isoformat()
        return super().default(obj)


async def check_expired_tokens():
    """Background task to check and expire tokens"""
    await queue_service.check_and_expire_tokens()


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    await connect_to_mongo()
    
    # Start scheduler for token expiry checking
    scheduler.add_job(check_expired_tokens, 'interval', seconds=30)
    scheduler.start()
    
    yield
    
    # Shutdown
    scheduler.shutdown()
    await close_mongo_connection()


app = FastAPI(
    title="College Fees Queue Management System",
    description="Real-time queue management system for college fee payments",
    version="1.0.0",
    lifespan=lifespan
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173", "http://localhost:5174", "http://localhost:5175", "http://localhost:5176", "http://localhost:5177", "http://127.0.0.1:5173", "http://127.0.0.1:5174", "http://127.0.0.1:5175", "http://127.0.0.1:5176", "http://127.0.0.1:5177"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(auth.router)
app.include_router(student.router)
app.include_router(admin.router)


@app.get("/")
async def root():
    return {
        "message": "College Fees Queue Management System API",
        "version": "1.0.0",
        "docs": "/docs"
    }


@app.get("/health")
async def health_check():
    return {"status": "healthy"}


@app.websocket("/ws/{user_type}/{user_id}")
async def websocket_endpoint(websocket: WebSocket, user_type: str, user_id: str):
    await manager.connect(websocket, user_type, user_id)
    try:
        # Send initial queue status
        queue = await queue_service.get_active_queue()
        current = await queue_service.get_current_serving_token()
        await manager.send_personal_message({
            "type": "initial_status",
            "data": {
                "current_token": current,
                "queue": queue[:10],
                "total_in_queue": len(queue)
            }
        }, websocket)
        
        while True:
            data = await websocket.receive_text()
            # Handle incoming messages if needed
            if data == "ping":
                await manager.send_personal_message({"type": "pong"}, websocket)
                
    except WebSocketDisconnect:
        manager.disconnect(websocket, user_type, user_id)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
