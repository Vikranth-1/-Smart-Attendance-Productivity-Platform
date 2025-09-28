const express = require('express');
const router = express.Router();
const { param, query, validationResult } = require('express-validator');
const mongoose = require('mongoose');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const Class = require('../models/Class');
const auth = require('../middleware/auth');

// @desc    Get individual student performance report
// @route   GET /api/reports/student/:id
// @access  Private (Student can view own, Teacher/Admin can view any)
router.get('/student/:id', [
  auth,
  param('id').isMongoId().withMessage('Invalid student ID'),
  query('startDate').optional().isISO8601().withMessage('Invalid start date'),
  query('endDate').optional().isISO8601().withMessage('Invalid end date')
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
    const { startDate, endDate } = req.query;

    // Authorization check
    if (req.user.role === 'student' && req.user._id.toString() !== id) {
      return res.status(403).json({
        success: false,
        message: 'Students can only view their own reports'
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

    // Build date range query
    const dateQuery = { studentId: id };
    if (startDate || endDate) {
      dateQuery.date = {};
      if (startDate) dateQuery.date.$gte = new Date(startDate);
      if (endDate) dateQuery.date.$lte = new Date(endDate);
    }

    // Get attendance statistics
    const attendanceStats = await Attendance.aggregate([
      { $match: dateQuery },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    const attendanceSummary = {
      total: 0,
      present: 0,
      absent: 0,
      late: 0,
      excused: 0
    };

    attendanceStats.forEach(stat => {
      attendanceSummary[stat._id] = stat.count;
      attendanceSummary.total += stat.count;
    });

    attendanceSummary.attendance_rate = attendanceSummary.total > 0 
      ? ((attendanceSummary.present / attendanceSummary.total) * 100).toFixed(1)
      : 0;

    // Get subject-wise attendance
    const subjectAttendance = await Attendance.aggregate([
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
            subject: '$class.subject',
            status: '$status'
          },
          count: { $sum: 1 }
        }
      },
      {
        $group: {
          _id: '$_id.subject',
          attendance: {
            $push: {
              status: '$_id.status',
              count: '$count'
            }
          }
        }
      }
    ]);

    // Calculate performance metrics
    const attendanceRate = parseFloat(attendanceSummary.attendance_rate);
    const performanceMetrics = {
      overall_grade: calculateOverallGrade(attendanceRate, student.gamification.points),
      risk_level: attendanceRate >= 90 ? 'Low' : attendanceRate >= 75 ? 'Medium' : attendanceRate >= 60 ? 'High' : 'Critical'
    };

    // Generate recommendations
    const recommendations = [];
    if (attendanceRate < 75) {
      recommendations.push({
        type: 'urgent',
        message: 'Immediate attention required: Attendance below 75%',
        action: 'Schedule meeting with academic advisor'
      });
    }

    res.json({
      success: true,
      data: {
        student: {
          id: student._id,
          name: student.name,
          email: student.email,
          department: student.department
        },
        attendance: {
          summary: attendanceSummary,
          by_subject: subjectAttendance
        },
        performance: performanceMetrics,
        gamification: student.gamification,
        recommendations,
        report_period: {
          start_date: startDate || 'All time',
          end_date: endDate || 'Present',
          generated_at: new Date()
        }
      }
    });

  } catch (error) {
    console.error('Get student report error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// @desc    Get class/subject-wise analytics
// @route   GET /api/reports/class/:id
// @access  Private (Teacher can view own classes, Admin can view all)
router.get('/class/:id', [
  auth,
  param('id').isMongoId().withMessage('Invalid class ID'),
  query('startDate').optional().isISO8601().withMessage('Invalid start date'),
  query('endDate').optional().isISO8601().withMessage('Invalid end date')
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
    const { startDate, endDate } = req.query;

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
        message: 'Teachers can only view their own class reports'
      });
    }

    // Build date range query
    const dateQuery = { classId: id };
    if (startDate || endDate) {
      dateQuery.date = {};
      if (startDate) dateQuery.date.$gte = new Date(startDate);
      if (endDate) dateQuery.date.$lte = new Date(endDate);
    }

    // Get overall class attendance statistics
    const classStats = await Attendance.aggregate([
      { $match: dateQuery },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    const classSummary = {
      total: 0,
      present: 0,
      absent: 0,
      late: 0,
      excused: 0
    };

    classStats.forEach(stat => {
      classSummary[stat._id] = stat.count;
      classSummary.total += stat.count;
    });

    classSummary.attendance_rate = classSummary.total > 0 
      ? ((classSummary.present / classSummary.total) * 100).toFixed(1)
      : 0;

    // Get student-wise performance
    const studentPerformance = await Attendance.aggregate([
      { $match: dateQuery },
      {
        $group: {
          _id: '$studentId',
          total: { $sum: 1 },
          present: { $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] } },
          late: { $sum: { $cond: [{ $eq: ['$status', 'late'] }, 1, 0] } },
          absent: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } }
        }
      },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'student'
        }
      },
      { $unwind: '$student' },
      {
        $project: {
          student: {
            id: '$student._id',
            name: '$student.name',
            email: '$student.email',
            studentId: '$student.studentId'
          },
          attendance: {
            total: '$total',
            present: '$present',
            late: '$late',
            absent: '$absent',
            rate: {
              $multiply: [
                { $divide: ['$present', '$total'] },
                100
              ]
            }
          }
        }
      },
      { $sort: { 'attendance.rate': -1 } }
    ]);

    // Get at-risk students and top performers
    const atRiskStudents = studentPerformance.filter(student => 
      student.attendance.rate < 75
    );
    const topPerformers = studentPerformance.filter(student => 
      student.attendance.rate >= 95
    );

    res.json({
      success: true,
      data: {
        class: {
          id: classData._id,
          subject: classData.subject,
          teacher: classData.teacherId,
          department: classData.department
        },
        attendance: {
          summary: classSummary,
          student_performance: studentPerformance
        },
        highlights: {
          top_performers: topPerformers,
          at_risk_students: atRiskStudents,
          average_attendance: studentPerformance.length > 0 
            ? (studentPerformance.reduce((sum, student) => sum + student.attendance.rate, 0) / studentPerformance.length).toFixed(1)
            : 0
        },
        report_period: {
          start_date: startDate || 'All time',
          end_date: endDate || 'Present',
          generated_at: new Date()
        }
      }
    });

  } catch (error) {
    console.error('Get class report error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// @desc    Get institution-wide analytics (Admin only)
// @route   GET /api/reports/institution
// @access  Private (Admin only)
router.get('/institution', [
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

    // Overall institution statistics
    const overallStats = await Attendance.aggregate([
      { $match: dateQuery },
      ...(department ? [
        {
          $lookup: {
            from: 'classes',
            localField: 'classId',
            foreignField: '_id',
            as: 'class'
          }
        },
        { $unwind: '$class' },
        { $match: { 'class.department': department } }
      ] : []),
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    const institutionSummary = {
      total: 0,
      present: 0,
      absent: 0,
      late: 0,
      excused: 0
    };

    overallStats.forEach(stat => {
      institutionSummary[stat._id] = stat.count;
      institutionSummary.total += stat.count;
    });

    institutionSummary.attendance_rate = institutionSummary.total > 0 
      ? ((institutionSummary.present / institutionSummary.total) * 100).toFixed(1)
      : 0;

    // Department-wise statistics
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
      ...(department ? [{ $match: { 'class.department': department } }] : []),
      {
        $group: {
          _id: '$class.department',
          total: { $sum: 1 },
          present: { $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] } }
        }
      },
      {
        $project: {
          department: '$_id',
          total: 1,
          present: 1,
          rate: {
            $multiply: [
              { $divide: ['$present', '$total'] },
              100
            ]
          }
        }
      },
      { $sort: { rate: -1 } }
    ]);

    // Get user counts
    const userCounts = await User.aggregate([
      {
        $group: {
          _id: '$role',
          count: { $sum: 1 }
        }
      }
    ]);

    const userSummary = {
      total: 0,
      students: 0,
      teachers: 0,
      admins: 0
    };

    userCounts.forEach(user => {
      userSummary[user._id + 's'] = user.count;
      userSummary.total += user.count;
    });

    res.json({
      success: true,
      data: {
        institution: {
          name: process.env.INSTITUTION_NAME || 'EduTrack+ Institution',
          department: department || 'All Departments'
        },
        overview: {
          users: userSummary,
          attendance: institutionSummary,
          total_classes: await Class.countDocuments(department ? { department } : {})
        },
        departments: departmentStats,
        report_period: {
          start_date: startDate || 'All time',
          end_date: endDate || 'Present',
          generated_at: new Date()
        }
      }
    });

  } catch (error) {
    console.error('Get institution report error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Helper function
function calculateOverallGrade(attendanceRate, points) {
  const normalizedPoints = Math.min(points / 500, 1) * 100;
  const overallScore = (attendanceRate * 0.7) + (normalizedPoints * 0.3);
  
  if (overallScore >= 90) return 'A';
  if (overallScore >= 80) return 'B';
  if (overallScore >= 70) return 'C';
  if (overallScore >= 60) return 'D';
  return 'F';
}

module.exports = router;