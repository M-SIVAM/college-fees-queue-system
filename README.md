# College Fees Queue Management System

A full-stack, real-time web application for managing college fee payment queues. This system replaces manual token calling and physical waiting lines with a digital, time-bound token system.

## 🌟 Features

### Student Features
- 🎫 Raise digital tokens for fee payment
- 📊 Real-time queue position tracking
- ⏱️ Countdown timer for token validity
- 🔔 Pre-turn notifications (3-4 positions ahead)
- ✅ Confirm arrival when called
- 📥 Download token receipt (PDF with QR code)
- 🚫 Cancel token anytime

### Admin Features
- 📋 Live token dashboard
- 📞 Call tokens manually
- ✅ Mark tokens as finished after payment
- ❌ Cancel tokens
- 📊 Daily statistics and reports
- 🧾 Generate payment receipts

### System Features
- 🔄 Real-time updates via WebSockets
- ⏰ Automatic token expiry
- 🔄 Auto queue advancement
- 📱 Responsive design
- 🔐 Secure authentication

## 🛠️ Tech Stack

- **Frontend**: React 18, Vite, TailwindCSS
- **Backend**: Python FastAPI
- **Database**: MongoDB
- **Real-time**: WebSockets
- **PDF Generation**: ReportLab

## 📁 Project Structure

```
college-fees-queue-system/
├── backend/
│   ├── app/
│   │   ├── routes/
│   │   │   ├── auth.py
│   │   │   ├── student.py
│   │   │   └── admin.py
│   │   ├── services/
│   │   │   ├── queue_service.py
│   │   │   └── receipt_service.py
│   │   ├── main.py
│   │   ├── config.py
│   │   ├── database.py
│   │   ├── models.py
│   │   ├── auth.py
│   │   └── websocket_manager.py
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
└── README.md
```

## 🚀 Getting Started

### Prerequisites

- Python 3.9+
- Node.js 18+
- MongoDB (local or Atlas)

### Backend Setup

1. Navigate to backend directory:
   ```bash
   cd backend
   ```

2. Create virtual environment:
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```

3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```

4. Create `.env` file:
   ```bash
   cp .env.example .env
   ```

5. Update `.env` with your MongoDB connection string

6. Start the server:
   ```bash
   uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
   ```

### Frontend Setup

1. Navigate to frontend directory:
   ```bash
   cd frontend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start development server:
   ```bash
   npm run dev
   ```

4. Open http://localhost:5173 in your browser

## 📡 API Endpoints

### Authentication
- `POST /auth/student/register` - Register student
- `POST /auth/student/login` - Student login
- `POST /auth/admin/register` - Register admin
- `POST /auth/admin/login` - Admin login

### Student
- `GET /student/me` - Get current student info
- `GET /student/token` - Get active token
- `POST /student/token/raise` - Raise new token
- `POST /student/token/confirm` - Confirm arrival
- `POST /student/token/cancel` - Cancel token
- `GET /student/token/download` - Download receipt
- `GET /student/queue/status` - Get queue status

### Admin
- `GET /admin/me` - Get current admin info
- `GET /admin/queue` - Get all tokens in queue
- `POST /admin/token/{id}/call` - Call token
- `POST /admin/token/{id}/finish` - Mark finished
- `POST /admin/token/{id}/cancel` - Cancel token
- `GET /admin/stats` - Get daily statistics

### WebSocket
- `WS /ws/{user_type}/{user_id}` - Real-time updates

## 🔄 Token Lifecycle

```
RAISED → ACTIVE → CALLED → CONFIRMED → FINISHED
                     ↘ NOT CONFIRMED → EXPIRED
```

## ⏱️ Token Validity

Each token has a 10-minute validity window based on expected service time. If the student doesn't confirm arrival within this window, the token automatically expires.

## 📱 Screenshots

The application includes:
- Landing page with role selection
- Student/Admin login pages
- Student dashboard with token card and queue view
- Admin dashboard with queue management

## 🤝 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License.
