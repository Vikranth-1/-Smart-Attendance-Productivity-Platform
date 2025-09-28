# EduTrack+ Backend API Documentation

## 🚀 Quick Start

### Prerequisites
- Node.js 16+
- MongoDB 4.4+
- npm or yarn

### Installation
```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your configuration
npm run seed  # Initialize database with sample data
npm start     # Start server on port 5000
```

## 🔐 Authentication

All protected endpoints require JWT token in header:
```
Authorization: Bearer <jwt_token>
```

### Authentication Endpoints

#### POST `/api/auth/register`
Register a new user
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "password123",
  "role": "student",
  "department": "Computer Science",
  "studentId": "CS2024001"
}
```

#### POST `/api/auth/login`
User login
```json
{
  "email": "john@example.com",
  "password": "password123"
}
```

#### POST `/api/auth/refresh`
Refresh JWT token
```json
{
  "refreshToken": "refresh_token_here"
}
```

#### POST `/api/auth/logout`
Logout user (requires auth)

## 📊 Attendance API

#### POST `/api/attendance/mark`
Mark attendance via QR scan (Student only)
```json
{
  "sessionId": "session_uuid",
  "qrCode": "qr_code_string",
  "location": {
    "latitude": 40.7128,
    "longitude": -74.0060
  }
}
```

#### GET `/api/attendance/student/:id`
Get student attendance history
- Query params: `limit`, `page`, `startDate`, `endDate`, `status`

#### GET `/api/attendance/class/:id`
Get class attendance (Teacher/Admin)
- Query params: `date`, `sessionId`

#### GET `/api/attendance/summary`
Get attendance summary (Admin only)
- Query params: `startDate`, `endDate`, `department`

## 🏫 QR Code API

#### POST `/api/qrcode/generate`
Generate QR code for class (Teacher only)
```json
{
  "classId": "class_object_id",
  "duration": 120,
  "location": "Room 101"
}
```

#### GET `/api/qrcode/validate/:sessionId`
Validate QR session

#### POST `/api/qrcode/scan`
Scan QR code for attendance
```json
{
  "qrCode": "qr_code_string",
  "location": {
    "latitude": 40.7128,
    "longitude": -74.0060
  }
}
```

#### GET `/api/qrcode/active-sessions`
Get active QR sessions (Teacher)

#### POST `/api/qrcode/end-session/:classId`
End QR session (Teacher)

## 📅 Planner API

#### GET `/api/planner/:studentId`
Get student timetable and tasks
- Query params: `date`, `week`, `includeCompleted`

#### POST `/api/planner/task`
Create new task
```json
{
  "studentId": "student_id",
  "title": "Complete Assignment",
  "description": "Database design project",
  "type": "assignment",
  "priority": "high",
  "dueDate": "2024-01-15T10:00:00Z",
  "estimatedDuration": 120
}
```

#### POST `/api/planner/task/complete`
Mark task as complete
```json
{
  "taskId": "task_id",
  "actualDuration": 90,
  "notes": "Completed ahead of schedule"
}
```

#### PUT `/api/planner/task/:id`
Update task

#### DELETE `/api/planner/task/:id`
Delete task

## 📈 Reports API

#### GET `/api/reports/student/:id`
Get student performance report
- Query params: `startDate`, `endDate`, `detailed`

#### GET `/api/reports/class/:id`
Get class analytics (Teacher/Admin)
- Query params: `startDate`, `endDate`, `detailed`

#### GET `/api/reports/institution`
Get institution-wide analytics (Admin only)
- Query params: `startDate`, `endDate`, `department`

## 👥 User Management API

#### GET `/api/users`
Get all users with filtering (Admin/Teacher)
- Query params: `role`, `department`, `page`, `limit`, `search`

#### GET `/api/users/:id`
Get user by ID

#### POST `/api/users`
Create new user (Admin only)
```json
{
  "name": "Jane Doe",
  "email": "jane@example.com",
  "password": "password123",
  "role": "teacher",
  "department": "Mathematics"
}
```

#### PUT `/api/users/:id`
Update user

#### DELETE `/api/users/:id`
Deactivate user (Admin only)

#### POST `/api/users/:id/reset-password`
Reset user password (Admin only)
```json
{
  "newPassword": "newpassword123"
}
```

#### GET `/api/users/:id/dashboard`
Get user dashboard data

## 🎮 Gamification System

Integrated with attendance and task completion:
- **Attendance Points**: 10 points per class
- **Streak Bonus**: 5 extra points for 7+ day streaks
- **Task Completion**: 5-15 points based on priority
- **Early Completion**: Up to 5 bonus points

## 🔒 Security Features

- JWT with refresh tokens
- Rate limiting (100 requests/15min, 5 auth/15min)
- Input validation and sanitization
- CORS protection
- Helmet security headers
- Password hashing with bcrypt
- MongoDB injection protection

## 📱 QR Code System

- **Expiry**: 2 minutes from generation
- **Validation**: Location-based verification
- **Duplicate Prevention**: One scan per student per session
- **Real-time**: WebSocket support for live updates

## 🗄️ Database Models

### User Model
```javascript
{
  name: String,
  email: String (unique),
  password: String (hashed),
  role: ['student', 'teacher', 'admin'],
  department: String,
  studentId: String (for students),
  gamification: {
    points: Number,
    currentStreak: Number,
    attendedClasses: Number,
    totalClasses: Number
  }
}
```

### Attendance Model
```javascript
{
  studentId: ObjectId,
  classId: ObjectId,
  sessionId: String,
  status: ['present', 'absent', 'late', 'excused'],
  timestamp: Date,
  location: Object,
  method: String
}
```

### Class Model
```javascript
{
  subject: String,
  teacherId: ObjectId,
  department: String,
  schedule: [{
    day: String,
    startTime: String,
    endTime: String,
    location: String
  }],
  qrSessions: [{
    sessionId: String,
    qrCode: String,
    createdAt: Date,
    expiresAt: Date,
    isActive: Boolean
  }]
}
```

## 🚨 Error Handling

All endpoints return consistent error format:
```json
{
  "success": false,
  "message": "Error description",
  "errors": [
    {
      "field": "email",
      "message": "Invalid email format"
    }
  ]
}
```

## 📊 Response Format

Success responses:
```json
{
  "success": true,
  "data": {
    // Response data
  },
  "message": "Optional success message"
}
```

## 🔧 Environment Variables

See `.env.example` for complete configuration options.

## 🧪 Testing

```bash
npm test          # Run test suite
npm run dev       # Development mode with nodemon
npm run lint      # Code linting
```

## 🚀 Deployment

### Production Setup
1. Set `NODE_ENV=production`
2. Configure production MongoDB URI
3. Set secure JWT secrets
4. Configure CORS for production domain
5. Enable SSL/HTTPS
6. Set up process manager (PM2)

### Docker Support
```dockerfile
FROM node:16-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 5000
CMD ["npm", "start"]
```