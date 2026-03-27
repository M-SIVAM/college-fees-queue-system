from typing import List, Set
from fastapi import WebSocket
import json
import asyncio


class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []
        self.student_connections: dict = {}  # student_id -> WebSocket
        self.admin_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket, user_type: str, user_id: str = None):
        await websocket.accept()
        self.active_connections.append(websocket)
        
        if user_type == "student" and user_id:
            self.student_connections[user_id] = websocket
        elif user_type == "admin":
            self.admin_connections.append(websocket)

    def disconnect(self, websocket: WebSocket, user_type: str, user_id: str = None):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)
        
        if user_type == "student" and user_id and user_id in self.student_connections:
            del self.student_connections[user_id]
        elif user_type == "admin" and websocket in self.admin_connections:
            self.admin_connections.remove(websocket)

    async def send_personal_message(self, message: dict, websocket: WebSocket):
        try:
            await websocket.send_json(message)
        except Exception:
            pass

    async def send_to_student(self, student_id: str, message: dict):
        if student_id in self.student_connections:
            try:
                await self.student_connections[student_id].send_json(message)
            except Exception:
                pass

    async def broadcast_to_admins(self, message: dict):
        for connection in self.admin_connections:
            try:
                await connection.send_json(message)
            except Exception:
                pass

    async def broadcast(self, message: dict):
        for connection in self.active_connections:
            try:
                await connection.send_json(message)
            except Exception:
                pass

    async def broadcast_queue_update(self, queue_data: dict):
        message = {
            "type": "queue_update",
            "data": queue_data
        }
        await self.broadcast(message)

    async def send_notification(self, student_id: str, notification: dict):
        message = {
            "type": "notification",
            "data": notification
        }
        await self.send_to_student(student_id, message)

    async def notify_token_called(self, student_id: str, token_data: dict):
        message = {
            "type": "token_called",
            "data": token_data
        }
        await self.send_to_student(student_id, message)

    async def notify_pre_turn(self, student_id: str, positions_ahead: int):
        message = {
            "type": "pre_turn_notification",
            "data": {
                "positions_ahead": positions_ahead,
                "message": f"Your turn is coming! {positions_ahead} tokens ahead."
            }
        }
        await self.send_to_student(student_id, message)

    async def notify_ready_check(self, student_id: str, token_data: dict):
        """Send a ready check notification that requires confirmation"""
        message = {
            "type": "ready_check",
            "data": token_data
        }
        await self.send_to_student(student_id, message)


manager = ConnectionManager()
