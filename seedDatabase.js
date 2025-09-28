/**
 * EduTrack+ Database Seeding Script
 * Populates the database with initial data for testing
 */

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

// Import models
const User = require('../models/User');
const Class = require('../models/Class');
const Attendance = require('../models/Attendance');

// Sample data
const sampleUsers = [
  {
    name: 'Admin User',
    email: 'admin@edutrack.com',
    password: 'admin123',
    role: 'admin',
    department: 'Administration'
  },
  {
    name: 'Dr. Sarah Johnson',
    email: 'sarah.johnson@edutrack.com',
    password: 'teacher123',
    role: 'teacher',
    department: 'Computer Science'
  },
  {
    name: 'Prof. Michael Chen',
    email: 'michael.chen@edutrack.com',
    password: 'teacher123',
    role: 'teacher',
    department: 'Mathematics'
  },
  {
    name: 'John Smith',
    email: 'john.smith@student.edutrack.com',
    password: 'student123',
    role: 'student',
    department: 'Computer Science',
    studentId: 'CS2024001'
  },
  {
    name: 'Emily Davis',
    email: 'emily.davis@student.edutrack.com',
    password: 'student123',
    role: 'student',
    department: 'Computer Science',
    studentId: 'CS2024002'
  },
  {
    name: 'Alex Wilson',
    email: 'alex.wilson@student.edutrack.com',
    password: 'student123',
    role: 'student',
    department: 'Mathematics',
    studentId: 'MT2024001'
  }
];

const sampleClasses = [
  {
    subject: 'Data Structures and Algorithms',
    department: 'Computer Science',
    schedule: [
      { day: 'Monday', startTime: '09:00', endTime: '10:30', location: 'Room 101' },
      { day: 'Wednesday', startTime: '09:00', endTime: '10:30', location: 'Room 101' },
      { day: 'Friday', startTime: '11:00', endTime: '12:30', location: 'Lab 201' }
    ]
  },
  {
    subject: 'Database Management Systems',
    department: 'Computer Science',
    schedule: [
      { day: 'Tuesday', startTime: '14:00', endTime: '15:30', location: 'Room 203' },
      { day: 'Thursday', startTime: '14:00', endTime: '15:30', location: 'Lab 301' }
    ]
  },
  {
    subject: 'Linear Algebra',
    department: 'Mathematics',
    schedule: [
      { day: 'Monday', startTime: '11:00', endTime: '12:30', location: 'Room 105' },
      { day: 'Wednesday', startTime: '14:00', endTime: '15:30', location: 'Room 105' }
    ]
  },
  {
    subject: 'Calculus II',
    department: 'Mathematics',
    schedule: [
      { day: 'Tuesday', startTime: '09:00', endTime: '10:30', location: 'Room 107' },
      { day: 'Thursday', startTime: '11:00', endTime: '12:30', location: 'Room 107' }
    ]
  }
];

const connectDB = async () => {
  try {
    const mongoURI = process.env.MONGODB_URI || 'mongodb://localhost:27017/edutrackplus';
    await mongoose.connect(mongoURI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('✅ Connected to MongoDB');
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
    process.exit(1);
  }
};

const seedDatabase = async () => {
  try {
    console.log('🌱 Starting database seeding...');

    // Clear existing data
    await User.deleteMany({});
    await Class.deleteMany({});
    await Attendance.deleteMany({});
    console.log('🗑️  Cleared existing data');

    // Create users
    const users = [];
    for (const userData of sampleUsers) {
      const salt = await bcrypt.genSalt(12);
      const hashedPassword = await bcrypt.hash(userData.password, salt);
      
      const user = new User({
        ...userData,
        password: hashedPassword,
        isActive: true
      });
      
      const savedUser = await user.save();
      users.push(savedUser);
      console.log(`👤 Created user: ${savedUser.name} (${savedUser.role})`);
    }

    // Create classes and assign teachers
    const teachers = users.filter(user => user.role === 'teacher');
    const classes = [];
    
    for (let i = 0; i < sampleClasses.length; i++) {
      const classData = sampleClasses[i];
      const teacher = teachers.find(t => t.department === classData.department);
      
      if (teacher) {
        const classObj = new Class({
          ...classData,
          teacherId: teacher._id,
          isActive: true
        });
        
        const savedClass = await classObj.save();
        classes.push(savedClass);
        console.log(`📚 Created class: ${savedClass.subject} (${teacher.name})`);
      }
    }

    // Create sample attendance records
    const students = users.filter(user => user.role === 'student');
    const attendanceRecords = [];

    // Generate attendance for the last 30 days
    for (let day = 0; day < 30; day++) {
      const date = new Date();
      date.setDate(date.getDate() - day);
      
      for (const student of students) {
        const studentClasses = classes.filter(c => c.department === student.department);
        
        for (const classObj of studentClasses) {
          // 85% attendance rate simulation
          if (Math.random() > 0.15) {
            const attendance = new Attendance({
              studentId: student._id,
              classId: classObj._id,
              sessionId: `session_${day}_${classObj._id}_${student._id}`,
              status: Math.random() > 0.05 ? 'present' : 'late',
              date: date,
              timestamp: new Date(date.getTime() + Math.random() * 24 * 60 * 60 * 1000),
              method: 'qr_scan'
            });
            
            attendanceRecords.push(attendance);
          }
        }
      }
    }

    await Attendance.insertMany(attendanceRecords);
    console.log(`📊 Created ${attendanceRecords.length} attendance records`);

    // Update student gamification stats based on attendance
    for (const student of students) {
      const studentAttendance = attendanceRecords.filter(
        record => record.studentId.toString() === student._id.toString()
      );
      
      const presentCount = studentAttendance.filter(record => record.status === 'present').length;
      
      student.gamification.totalClasses = studentAttendance.length;
      student.gamification.attendedClasses = presentCount;
      student.gamification.points = presentCount * 10;
      student.gamification.currentStreak = Math.floor(Math.random() * 15);
      student.gamification.lastActivity = new Date();
      
      await student.save();
      console.log(`🎮 Updated gamification for ${student.name}`);
    }

    console.log('✅ Database seeding completed successfully!');
    console.log('\n📋 Seeded Data Summary:');
    console.log(`👥 Users: ${users.length}`);
    console.log(`📚 Classes: ${classes.length}`);
    console.log(`📊 Attendance Records: ${attendanceRecords.length}`);
    
    console.log('\n🔑 Login Credentials:');
    console.log('Admin: admin@edutrack.com / admin123');
    console.log('Teacher: sarah.johnson@edutrack.com / teacher123');
    console.log('Student: john.smith@student.edutrack.com / student123');

  } catch (error) {
    console.error('❌ Seeding failed:', error);
  } finally {
    mongoose.connection.close();
    console.log('📴 Database connection closed');
  }
};

// Run the seeding script
const runSeed = async () => {
  await connectDB();
  await seedDatabase();
};

if (require.main === module) {
  runSeed();
}

module.exports = { runSeed };