const express = require('express');
const router = express.Router();
const { body, param, query, validationResult } = require('express-validator');
const Attendance = require('../models/Attendance');
const User = require('../models/User');
const Class = require('../models/Class');
const auth = require('../middleware/auth');

// @desc    Mark attendance
// @route   POST /api/attendance/mark
// @access  Private (Student)
router.post('/mark', [
  auth,
  body('sessionId').notEmpty().withMessage('Session ID is required'),
  body('qrCode').notEmpty().withMessage('QR code is required'),
  body('location').optional().isObject().withMessage('Location must be an object')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { sessionId, qrCode, location } = req.body;
    const studentId = req.user._id;

    // Verify student role
    if (req.user.role !== 'student') {
      return res.status(403).json({
        success: false,
        message: 'Only students can mark attendance'
      });
    }

    // Find the class session
    const classSession = await Class.findOne({
      'qrSessions.sessionId': sessionId,
      'qrSessions.isActive': true
    });

    if (!classSession) {
      return res.status(404).json({
        success: false,
        message: 'Invalid or expired QR session'
      });
    }

    // Find the specific QR session
    const qrSession = classSession.qrSessions.find(session => 
      session.sessionId === sessionId && session.isActive
    );

    if (!qrSession) {
      return res.status(404).json({
        success: false,
        message: 'QR session not found or expired'
      });
    }

    // Check if QR session has expired (2 minutes)
    const currentTime = new Date();
    const sessionTime = new Date(qrSession.createdAt);
    const timeDifference = (currentTime - sessionTime) / 1000 / 60; // in minutes

    if (timeDifference > 2) {
      // Mark session as inactive
      qrSession.isActive = false;
      await classSession.save();
      
      return res.status(400).json({
        success: false,
        message: 'QR code has expired. Please request a new one from your teacher.'
      });
    }

    // Verify QR code matches
    if (qrSession.qrCode !== qrCode) {
      return res.status(400).json({
        success: false,
        message: 'Invalid QR code'
      });
    }

    // Check for duplicate attendance
    const existingAttendance = await Attendance.findOne({
      studentId,
      sessionId,
      date: {
        $gte: new Date(new Date().setHours(0, 0, 0, 0)),
        $lt: new Date(new Date().setHours(23, 59, 59, 999))
      }
    });

    if (existingAttendance) {
      return res.status(400).json({
        success: false,
        message: 'Attendance already marked for this session'
      });
    }

    // Mark attendance
    const attendanceData = {
      studentId,
      classId: classSession._id,
      sessionId,
      status: 'present',
      timestamp: new Date(),
      location: location || null,
      method: 'qr_scan'
    };

    const attendance = await Attendance.markAttendance(attendanceData);

    // Update student's gamification stats
    const student = await User.findById(studentId);
    if (student) {
      student.gamification.totalClasses += 1;
      student.gamification.attendedClasses += 1;
      student.gamification.currentStreak += 1;
      student.gamification.points += 10; // Base points for attendance
      
      // Bonus points for consistent attendance
      if (student.gamification.currentStreak >= 7) {
        student.gamification.points += 5; // Weekly streak bonus
      }
      
      student.gamification.lastActivity = new Date();
      await student.save();
    }

    res.status(201).json({
      success: true,
      message: 'Attendance marked successfully',
      data: {
        attendance: {
          id: attendance._id,
          status: attendance.status,
          timestamp: attendance.timestamp,
          points_earned: 10 + (student.gamification.currentStreak >= 7 ? 5 : 0)
        },
        gamification: {
          total_points: student.gamification.points,
          current_streak: student.gamification.currentStreak,
          attendance_rate: ((student.gamification.attendedClasses / student.gamification.totalClasses) * 100).toFixed(1)
        }
      }
    });

  } catch (error) {
    console.error('Mark attendance error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// @desc    Get student's attendance history
// @route   GET /api/attendance/student/:id
// @access  Private (Student can view own, Teacher/Admin can view any)
router.get('/student/:id', [
  auth,
  param('id').isMongoId().withMessage('Invalid student ID'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be at least 1'),
  query('startDate').optional().isISO8601().withMessage('Invalid start date'),
  query('endDate').optional().isISO8601().withMessage('Invalid end date'),
  query('status').optional().isIn(['present', 'absent', 'late', 'excused']).withMessage('Invalid status')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { id } = req.params;
    const { limit = 20, page = 1, startDate, endDate, status } = req.query;

    // Authorization check
    if (req.user.role === 'student' && req.user._id.toString() !== id) {
      return res.status(403).json({
        success: false,
        message: 'Students can only view their own attendance'
      });
    }

    // Verify student exists
    const student = await User.findById(id);
    if (!student || student.role !== 'student') {
      return res.status(404).json({
        success: false,
        message: 'Student not found'
      });
    }

    // Build query
    const query = { studentId: id };
    
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }
    
    if (status) {
      query.status = status;
    }

    // Calculate pagination
    const skip = (page - 1) * limit;

    // Get attendance records with class details
    const attendanceRecords = await Attendance.find(query)
      .populate('classId', 'subject teacherId schedule department')
      .populate('classId.teacherId', 'name email')
      .sort({ timestamp: -1 })
      .limit(parseInt(limit))
      .skip(skip);

    // Get total count for pagination
    const totalRecords = await Attendance.countDocuments(query);
    const totalPages = Math.ceil(totalRecords / limit);

    // Calculate attendance statistics
    const stats = await Attendance.aggregate([
      { $match: { studentId: student._id } },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    const attendanceStats = {
      total: 0,
      present: 0,
      absent: 0,
      late: 0,
      excused: 0
    };

    stats.forEach(stat => {
      attendanceStats[stat._id] = stat.count;
      attendanceStats.total += stat.count;
    });

    attendanceStats.attendance_rate = attendanceStats.total > 0 
      ? ((attendanceStats.present / attendanceStats.total) * 100).toFixed(1)
      : 0;

    res.json({
      success: true,
      data: {
        student: {
          id: student._id,
          name: student.name,
          email: student.email,
          department: student.department
        },
        attendance: attendanceRecords,
        statistics: attendanceStats,
        pagination: {
          current_page: parseInt(page),
          total_pages: totalPages,
          total_records: totalRecords,
          limit: parseInt(limit),
          has_next: page < totalPages,
          has_prev: page > 1
        },
        gamification: student.gamification
      }
    });

  } catch (error) {
    console.error('Get student attendance error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// @desc    Get class-wise attendance (Teacher/Admin view)
// @route   GET /api/attendance/class/:id
// @access  Private (Teacher/Admin)
router.get('/class/:id', [
  auth,
  param('id').isMongoId().withMessage('Invalid class ID'),
  query('date').optional().isISO8601().withMessage('Invalid date'),
  query('sessionId').optional().notEmpty().withMessage('Session ID cannot be empty')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { id } = req.params;
    const { date, sessionId } = req.query;

    // Verify class exists
    const classData = await Class.findById(id).populate('teacherId', 'name email');
    if (!classData) {
      return res.status(404).json({
        success: false,
        message: 'Class not found'
      });
    }

    // Authorization check for teachers
    if (req.user.role === 'teacher' && classData.teacherId._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Teachers can only view their own class attendance'
      });
    }

    // Build query
    const query = { classId: id };
    
    if (date) {
      const selectedDate = new Date(date);
      query.date = {
        $gte: new Date(selectedDate.setHours(0, 0, 0, 0)),
        $lt: new Date(selectedDate.setHours(23, 59, 59, 999))
      };
    }
    
    if (sessionId) {
      query.sessionId = sessionId;
    }

    // Get attendance records with student details
    const attendanceRecords = await Attendance.find(query)
      .populate('studentId', 'name email studentId department')
      .sort({ timestamp: -1 });

    // Get all students enrolled in this class (for absent students)
    const enrolledStudents = await User.find({
      role: 'student',
      department: classData.department
    }).select('name email studentId department');

    // Calculate attendance summary
    const summary = {
      total_students: enrolledStudents.length,
      present: attendanceRecords.filter(record => record.status === 'present').length,
      absent: 0,
      late: attendanceRecords.filter(record => record.status === 'late').length,
      excused: attendanceRecords.filter(record => record.status === 'excused').length
    };

    summary.absent = summary.total_students - summary.present - summary.late - summary.excused;
    summary.attendance_rate = summary.total_students > 0 
      ? ((summary.present / summary.total_students) * 100).toFixed(1)
      : 0;

    // Get absent students
    const presentStudentIds = attendanceRecords.map(record => record.studentId._id.toString());
    const absentStudents = enrolledStudents.filter(student => 
      !presentStudentIds.includes(student._id.toString())
    );

    // Get recent sessions for this class
    const recentSessions = classData.qrSessions
      .filter(session => {
        if (date) {
          const sessionDate = new Date(session.createdAt);
          const selectedDate = new Date(date);
          return sessionDate.toDateString() === selectedDate.toDateString();
        }
        return true;
      })
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 10);

    res.json({
      success: true,
      data: {
        class: {
          id: classData._id,
          subject: classData.subject,
          teacher: classData.teacherId,
          department: classData.department,
          schedule: classData.schedule
        },
        attendance: {
          records: attendanceRecords,
          absent_students: absentStudents
        },
        summary,
        sessions: recentSessions,
        query_params: {
          date: date || null,
          session_id: sessionId || null
        }
      }
    });

  } catch (error) {
    console.error('Get class attendance error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// @desc    Get attendance summary for multiple classes (Admin view)
// @route   GET /api/attendance/summary
// @access  Private (Admin)
router.get('/summary', [
  auth,
  query('startDate').optional().isISO8601().withMessage('Invalid start date'),
  query('endDate').optional().isISO8601().withMessage('Invalid end date'),
  query('department').optional().notEmpty().withMessage('Department cannot be empty')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    // Check admin role
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Admin role required.'
      });
    }

    const { startDate, endDate, department } = req.query;

    // Build date range query
    const dateQuery = {};
    if (startDate || endDate) {
      dateQuery.date = {};
      if (startDate) dateQuery.date.$gte = new Date(startDate);
      if (endDate) dateQuery.date.$lte = new Date(endDate);
    }

    // Get overall attendance statistics
    const attendanceStats = await Attendance.aggregate([
      { $match: dateQuery },
      {
        $lookup: {
          from: 'classes',
          localField: 'classId',
          foreignField: '_id',
          as: 'class'
        }
      },
      { $unwind: '$class' },
      ...(department ? [{ $match: { 'class.department': department } }] : []),
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    // Get department-wise statistics
    const departmentStats = await Attendance.aggregate([
      { $match: dateQuery },
      {
        $lookup: {
          from: 'classes',
          localField: 'classId',
          foreignField: '_id',
          as: 'class'
        }
      },
      { $unwind: '$class' },
      {
        $group: {
          _id: {
            department: '$class.department',
            status: '$status'
          },
          count: { $sum: 1 }
        }
      },
      {
        $group: {
          _id: '$_id.department',
          attendance: {
            $push: {
              status: '$_id.status',
              count: '$count'
            }
          }
        }
      }
    ]);

    res.json({
      success: true,
      data: {
        overall_statistics: attendanceStats,
        department_statistics: departmentStats,
        query_params: {
          start_date: startDate || null,
          end_date: endDate || null,
          department: department || null
        }
      }
    });

  } catch (error) {
    console.error('Get attendance summary error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

module.exports = router;