# 🎓 EduTrack+ Full-Stack Attendance & Productivity System

A comprehensive web application for educational institutions featuring QR code-based attendance tracking, productivity management, and gamification elements.

## 🌟 Features

### 📱 **Frontend (Responsive Web App)**
- **Role-Based Dashboards**: Student, Teacher, and Admin interfaces
- **QR Code System**: Real-time generation and scanning for attendance
- **Gamification**: Points, streaks, and achievement systems
- **Productivity Tracker**: Task management and free-period planning
- **Reports & Analytics**: Comprehensive attendance and performance reports
- **Mobile Optimized**: Responsive design with touch interactions
- **Accessibility**: ARIA labels, keyboard navigation, screen reader support

### 🚀 **Backend (Node.js + Express)**
- **RESTful API**: Complete CRUD operations for all entities
- **JWT Authentication**: Secure login with refresh tokens
- **Role-Based Access**: Student, Teacher, Admin permissions
- **QR Code Management**: Dynamic generation with 2-minute expiry
- **MongoDB Integration**: Flexible document-based storage
- **Security Features**: Rate limiting, input validation, CORS protection
- **Real-time Updates**: WebSocket support for live attendance

### 🔐 **Security & Performance**
- **Input Validation**: XSS prevention and data sanitization
- **Password Security**: bcrypt hashing with salt
- **Rate Limiting**: API protection against abuse
- **HTTPS Ready**: Production-ready security headers
- **Data Compression**: Optimized storage and transfer
- **Error Handling**: Comprehensive error management

## 🛠️ Technology Stack

### **Frontend**
- HTML5, CSS3, JavaScript (Vanilla)
- Web APIs (QR Code, Geolocation, Local Storage)
- Progressive Web App (PWA) capabilities
- Font Awesome icons
- Responsive Grid & Flexbox layouts

### **Backend**
- Node.js with Express.js framework
- MongoDB with Mongoose ODM
- JWT for authentication
- bcryptjs for password hashing
- QR code generation library
- Express-validator for input validation

### **Security & Middleware**
- Helmet for security headers
- CORS for cross-origin requests
- Rate limiting for API protection
- Morgan for logging
- Compression for performance

## 📁 Project Structure

```
EduTrack+ Attendance System/
├── frontend/
│   ├── index.html              # Main application file
│   ├── css/
│   │   └── styles.css          # Responsive styles
│   ├── js/
│   │   ├── app.js              # Main application logic
│   │   ├── api.js              # Backend integration
│   │   ├── gamification.js     # Points & achievements
│   │   └── qr-simulator.js     # QR code functionality
│   └── assets/                 # Images and icons
│
├── backend/
│   ├── server.js               # Express server setup
│   ├── models/                 # MongoDB schemas
│   │   ├── User.js             # User model with roles
│   │   ├── Attendance.js       # Attendance tracking
│   │   └── Class.js            # Class management
│   ├── routes/                 # API endpoints
│   │   ├── auth.js             # Authentication routes
│   │   ├── attendance.js       # Attendance management
│   │   ├── qrcode.js           # QR code operations
│   │   ├── planner.js          # Task management
│   │   ├── reports.js          # Analytics & reports
│   │   └── users.js            # User management
│   ├── middleware/             # Express middleware
│   │   ├── auth.js             # JWT validation
│   │   └── errorHandler.js     # Error management
│   ├── scripts/
│   │   └── seedDatabase.js     # Sample data seeding
│   └── test/                   # API tests
│
├── docs/
│   ├── API_DOCUMENTATION.md    # Complete API reference
│   └── DEPLOYMENT_GUIDE.md     # Production deployment
│
├── .env.example                # Environment configuration
└── README.md                   # This file
```

## 🚀 Quick Start

### **Prerequisites**
- Node.js 16+
- MongoDB 4.4+ (or MongoDB Atlas)
- Modern web browser

### **Installation**

1. **Clone the repository**
   ```bash
   git clone https://github.com/your-username/edutrack-plus.git
   cd edutrack-plus
   ```

2. **Backend Setup**
   ```bash
   cd backend
   npm install
   cp .env.example .env
   # Edit .env with your configuration
   npm run seed    # Initialize with sample data
   npm start       # Start server on port 5000
   ```

3. **Frontend Setup**
   ```bash
   # Serve frontend (choose one method)
   
   # Using Python
   python -m http.server 8000
   
   # Using Node.js
   npx http-server -p 8000
   
   # Using VS Code Live Server extension
   # Right-click index.html -> Open with Live Server
   ```

4. **Access the Application**
   - Frontend: http://localhost:8000
   - Backend API: http://localhost:5000
   - API Documentation: See `docs/API_DOCUMENTATION.md`

### **Default Login Credentials**
```
Admin:   admin@edutrack.com / admin123
Teacher: sarah.johnson@edutrack.com / teacher123  
Student: john.smith@student.edutrack.com / student123
```

## 📋 API Endpoints

### **Authentication**
- `POST /api/auth/login` - User login
- `POST /api/auth/register` - User registration
- `POST /api/auth/refresh` - Refresh JWT token
- `POST /api/auth/logout` - User logout

### **Attendance Management**
- `POST /api/attendance/mark` - Mark attendance via QR
- `GET /api/attendance/student/:id` - Student attendance history
- `GET /api/attendance/class/:id` - Class attendance data
- `GET /api/attendance/summary` - Institution summary

### **QR Code System**
- `POST /api/qrcode/generate` - Generate QR for class
- `POST /api/qrcode/scan` - Scan QR for attendance
- `GET /api/qrcode/active-sessions` - Active QR sessions
- `POST /api/qrcode/end-session/:id` - End QR session

### **Productivity Planner**
- `GET /api/planner/:studentId` - Get timetable & tasks
- `POST /api/planner/task` - Create new task
- `POST /api/planner/task/complete` - Mark task complete
- `PUT /api/planner/task/:id` - Update task

### **Reports & Analytics**
- `GET /api/reports/student/:id` - Student performance
- `GET /api/reports/class/:id` - Class analytics
- `GET /api/reports/institution` - Institution reports

### **User Management**
- `GET /api/users` - List users with filtering
- `POST /api/users` - Create new user
- `PUT /api/users/:id` - Update user
- `DELETE /api/users/:id` - Deactivate user

For complete API documentation, see `docs/API_DOCUMENTATION.md`

## 🎮 Gamification System

### **Point System**
- **Attendance**: 10 points per class
- **Streak Bonus**: 5 extra points for 7+ day streaks  
- **Task Completion**: 5-15 points based on priority
- **Early Completion**: Up to 5 bonus points
- **Consistency Bonus**: Weekly streak rewards

### **Achievements**
- Perfect Week: 100% attendance for a week
- Early Bird: Consistent early arrivals
- Task Master: High task completion rate
- Streak Champion: Long attendance streaks

## 📊 Features Overview

### **For Students**
- 📱 Scan QR codes for quick attendance
- 📈 View attendance history and analytics
- 🎯 Track productivity with task management
- 🏆 Earn points and maintain streaks
- 📅 Visual timetable with free periods
- 📊 Personal performance reports

### **For Teachers**
- 🔢 Generate QR codes for classes
- 👥 View class attendance in real-time
- 📋 Monitor student performance
- 📈 Generate class analytics reports
- ⏰ Manage QR session timing
- 🎯 Track at-risk students

### **For Administrators**
- 🏢 Institution-wide analytics
- 👤 Complete user management
- 📊 Department-wise reports
- 🔧 System configuration
- 📈 Attendance trend analysis
- 🚨 Performance alerts

## 🔒 Security Features

- **JWT Authentication** with refresh tokens
- **Role-based Access Control** (RBAC)
- **Input Validation** and sanitization
- **Rate Limiting** to prevent abuse
- **Password Hashing** with bcrypt
- **CORS Protection** for API security
- **XSS Prevention** in all inputs
- **MongoDB Injection** prevention

## 📱 Mobile Features

- **Responsive Design** for all screen sizes
- **Touch Optimized** interactions
- **PWA Support** for app-like experience
- **Offline Capabilities** with local storage
- **Camera Access** for QR scanning
- **Haptic Feedback** on mobile devices
- **Geolocation** for attendance verification

## 🚀 Deployment Options

### **Cloud Platforms**
- **Backend**: Heroku, Railway, Render, AWS
- **Frontend**: Netlify, Vercel, GitHub Pages
- **Database**: MongoDB Atlas, AWS DocumentDB

### **Self-Hosted**
- **Server**: Ubuntu/CentOS with PM2
- **Web Server**: Nginx reverse proxy
- **Database**: Self-hosted MongoDB
- **SSL**: Let's Encrypt certificates

See `docs/DEPLOYMENT_GUIDE.md` for detailed deployment instructions.

## 🧪 Testing

```bash
# Backend tests
cd backend
npm test

# API endpoint testing
npm run test:api

# Load testing
npm run test:load
```

## 📈 Performance

- **Frontend**: Optimized for sub-3-second load times
- **Backend**: Sub-200ms API response times
- **Database**: Indexed queries for fast lookups
- **Caching**: Redis integration ready
- **CDN**: Static asset optimization

## 🤝 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 👨‍💻 Authors

- **Development Team** - *Initial work* - [EduTrack+ Team](https://github.com/edutrack-plus)

## 🙏 Acknowledgments

- Font Awesome for icons
- MongoDB for flexible database
- Express.js community
- Open source contributors

## 📞 Support

- **Documentation**: See `docs/` folder
- **Issues**: GitHub Issues tracker
- **Email**: support@edutrackplus.com
- **Website**: https://edutrackplus.com

---

**🎉 Transform your institution's attendance management with EduTrack+!**