/**
 * QR Code Routes
 * Handles QR code generation, validation, and attendance scanning
 */

const express = require('express');
const { body, param, validationResult } = require('express-validator');
const QRCode = require('qrcode');
const { v4: uuidv4 } = require('uuid');
const crypto = require('crypto');
const Class = require('../models/Class');
const User = require('../models/User');
const { authorize, userRateLimit } = require('../middleware/auth');

const router = express.Router();

/**
 * @route   POST /api/qrcode/generate
 * @desc    Generate QR code for attendance (Teachers only)
 * @access  Private (Teacher, Admin)
 */
router.post('/generate', 
    authorize('teacher', 'admin'),
    userRateLimit(10, 60000), // 10 requests per minute
    [
        body('classId')
            .isMongoId()
            .withMessage('Valid class ID is required'),
        body('duration')
            .optional()
            .isInt({ min: 1, max: 10 })
            .withMessage('Duration must be between 1 and 10 minutes')
    ], 
    async (req, res, next) => {
        try {
            // Check for validation errors
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Validation failed',
                    errors: errors.array()
                });
            }

            const { classId, duration = 2 } = req.body;
            const teacherId = req.user._id;

            // Find and validate class
            const classDoc = await Class.findById(classId);
            if (!classDoc) {
                return res.status(404).json({
                    success: false,
                    message: 'Class not found'
                });
            }

            // Check if user is the teacher of this class or admin
            if (req.user.role !== 'admin' && classDoc.teacherId.toString() !== teacherId.toString()) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied. You are not the teacher of this class.'
                });
            }

            // Check if class is currently scheduled
            if (!classDoc.isCurrentlyScheduled() && req.user.role !== 'admin') {
                return res.status(400).json({
                    success: false,
                    message: 'Cannot generate QR code outside of scheduled class time'
                });
            }

            // End any existing active session
            if (classDoc.hasActiveSession) {
                await classDoc.endAttendanceSession();
            }

            // Start new attendance session
            await classDoc.startAttendanceSession();

            // Create QR code data
            const qrData = {
                sessionId: classDoc.currentSession.sessionId,
                qrCodeId: classDoc.currentSession.qrCodeId,
                classId: classDoc._id,
                teacherId: teacherId,
                timestamp: Date.now(),
                expiresAt: classDoc.currentSession.expiresAt.getTime()
            };

            // Create encrypted QR payload
            const qrPayload = Buffer.from(JSON.stringify(qrData)).toString('base64');
            const qrString = `EDUTRACK:${qrPayload}`;

            // Generate QR code image
            const qrCodeDataURL = await QRCode.toDataURL(qrString, {
                errorCorrectionLevel: 'M',
                type: 'image/png',
                quality: 0.92,
                margin: 1,
                color: {
                    dark: '#2563eb',
                    light: '#ffffff'
                },
                width: 300
            });

            res.json({
                success: true,
                message: 'QR code generated successfully',
                data: {
                    qrCode: {
                        id: classDoc.currentSession.qrCodeId,
                        sessionId: classDoc.currentSession.sessionId,
                        dataURL: qrCodeDataURL,
                        expiresAt: classDoc.currentSession.expiresAt,
                        expiresIn: duration * 60, // seconds
                        classInfo: {
                            id: classDoc._id,
                            subject: classDoc.subject,
                            code: classDoc.code,
                            room: classDoc.getTodaySchedule()[0]?.room || 'N/A',
                            enrolledCount: classDoc.enrolledCount
                        }
                    }
                }
            });

        } catch (error) {
            next(error);
        }
    }
);

/**
 * @route   GET /api/qrcode/validate/:sessionId
 * @desc    Validate QR code session (Internal validation)
 * @access  Private
 */
router.get('/validate/:sessionId',
    [
        param('sessionId')
            .isUUID()
            .withMessage('Valid session ID is required')
    ],
    async (req, res, next) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Validation failed',
                    errors: errors.array()
                });
            }

            const { sessionId } = req.params;

            // Find class with active session
            const classDoc = await Class.findOne({
                'currentSession.sessionId': sessionId,
                'currentSession.isActive': true
            });

            if (!classDoc) {
                return res.status(404).json({
                    success: false,
                    message: 'Invalid or expired QR code session'
                });
            }

            // Check if session is still valid
            if (!classDoc.hasActiveSession) {
                return res.status(400).json({
                    success: false,
                    message: 'QR code session has expired'
                });
            }

            res.json({
                success: true,
                message: 'QR code session is valid',
                data: {
                    session: {
                        sessionId: classDoc.currentSession.sessionId,
                        qrCodeId: classDoc.currentSession.qrCodeId,
                        expiresAt: classDoc.currentSession.expiresAt,
                        attendanceCount: classDoc.currentSession.attendanceCount,
                        classInfo: {
                            id: classDoc._id,
                            subject: classDoc.subject,
                            code: classDoc.code,
                            teacherName: classDoc.teacherName
                        }
                    }
                }
            });

        } catch (error) {
            next(error);
        }
    }
);

/**
 * @route   POST /api/qrcode/scan
 * @desc    Process QR code scan for attendance
 * @access  Private (Student)
 */
router.post('/scan',
    authorize('student'),
    userRateLimit(20, 60000), // 20 scans per minute
    [
        body('qrData')
            .notEmpty()
            .withMessage('QR code data is required'),
        body('location')
            .optional()
            .isObject()
            .withMessage('Location must be an object'),
        body('location.latitude')
            .optional()
            .isFloat({ min: -90, max: 90 })
            .withMessage('Invalid latitude'),
        body('location.longitude')
            .optional()
            .isFloat({ min: -180, max: 180 })
            .withMessage('Invalid longitude')
    ],
    async (req, res, next) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Validation failed',
                    errors: errors.array()
                });
            }

            const { qrData, location } = req.body;
            const studentId = req.user._id;

            // Parse QR code data
            let parsedData;
            try {
                if (!qrData.startsWith('EDUTRACK:')) {
                    throw new Error('Invalid QR code format');
                }

                const payload = qrData.replace('EDUTRACK:', '');
                const decodedData = Buffer.from(payload, 'base64').toString('utf8');
                parsedData = JSON.parse(decodedData);
            } catch (error) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid QR code format'
                });
            }

            const { sessionId, qrCodeId, classId, expiresAt } = parsedData;

            // Check if QR code has expired
            if (Date.now() > expiresAt) {
                return res.status(400).json({
                    success: false,
                    message: 'QR code has expired'
                });
            }

            // Find and validate class
            const classDoc = await Class.findById(classId);
            if (!classDoc) {
                return res.status(404).json({
                    success: false,
                    message: 'Class not found'
                });
            }

            // Validate session
            if (!classDoc.isValidSession(sessionId, qrCodeId)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid or expired QR code session'
                });
            }

            // Check if student is enrolled in this class
            if (!classDoc.isStudentEnrolled(studentId)) {
                return res.status(403).json({
                    success: false,
                    message: 'You are not enrolled in this class'
                });
            }

            // Import Attendance model here to avoid circular dependency
            const Attendance = require('../models/Attendance');

            // Check for duplicate attendance
            const existingAttendance = await Attendance.findOne({
                studentId,
                sessionId
            });

            if (existingAttendance) {
                return res.status(400).json({
                    success: false,
                    message: 'Attendance already marked for this session'
                });
            }

            // Get today's schedule for this class
            const todaySchedule = classDoc.getTodaySchedule()[0];
            let classStartTime = new Date();
            
            if (todaySchedule) {
                const [hours, minutes] = todaySchedule.startTime.split(':');
                classStartTime.setHours(parseInt(hours), parseInt(minutes), 0, 0);
            }

            // Create attendance record
            const attendanceData = {
                studentId,
                studentUserId: req.user.userId,
                classId,
                sessionId,
                qrCodeId,
                status: 'present',
                classStartTime,
                location,
                deviceInfo: {
                    userAgent: req.get('User-Agent'),
                    ipAddress: req.ip,
                    platform: req.get('sec-ch-ua-platform') || 'Unknown'
                },
                verificationMethod: 'qr_scan',
                metadata: {
                    scanDuration: 0 // Could be passed from frontend
                }
            };

            const attendance = await Attendance.markAttendance(attendanceData);

            // Increment class attendance count
            await classDoc.incrementAttendanceCount();

            // Update student gamification (handled by Attendance post-save middleware)

            res.json({
                success: true,
                message: 'Attendance marked successfully!',
                data: {
                    attendance: {
                        id: attendance._id,
                        status: attendance.status,
                        markedAt: attendance.markedAt,
                        isOnTime: attendance.metadata.isOnTime,
                        minutesLate: attendance.metadata.minutesLate,
                        classInfo: {
                            subject: classDoc.subject,
                            code: classDoc.code,
                            teacherName: classDoc.teacherName
                        }
                    },
                    points: attendance.metadata.isOnTime ? 50 : 25,
                    gamification: {
                        message: attendance.metadata.isOnTime 
                            ? 'Great! You\'re on time. +50 points!' 
                            : 'Attendance marked. +25 points'
                    }
                }
            });

        } catch (error) {
            next(error);
        }
    }
);

/**
 * @route   GET /api/qrcode/active-sessions
 * @desc    Get all active QR sessions (Admin/Teacher)
 * @access  Private (Teacher, Admin)
 */
router.get('/active-sessions',
    authorize('teacher', 'admin'),
    async (req, res, next) => {
        try {
            let query = {};
            
            // Teachers can only see their own classes
            if (req.user.role === 'teacher') {
                query.teacherId = req.user._id;
            }

            const activeSessions = await Class.find({
                ...query,
                'currentSession.isActive': true,
                'currentSession.expiresAt': { $gt: new Date() }
            }).select('subject code teacherName currentSession enrolledStudents');

            res.json({
                success: true,
                data: {
                    sessions: activeSessions.map(classDoc => ({
                        classId: classDoc._id,
                        subject: classDoc.subject,
                        code: classDoc.code,
                        teacherName: classDoc.teacherName,
                        session: {
                            sessionId: classDoc.currentSession.sessionId,
                            startedAt: classDoc.currentSession.startedAt,
                            expiresAt: classDoc.currentSession.expiresAt,
                            attendanceCount: classDoc.currentSession.attendanceCount,
                            enrolledCount: classDoc.enrolledCount
                        }
                    }))
                }
            });

        } catch (error) {
            next(error);
        }
    }
);

/**
 * @route   PUT /api/qrcode/end-session/:classId
 * @desc    End active QR session (Teachers only)
 * @access  Private (Teacher, Admin)
 */
router.put('/end-session/:classId',
    authorize('teacher', 'admin'),
    [
        param('classId')
            .isMongoId()
            .withMessage('Valid class ID is required')
    ],
    async (req, res, next) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Validation failed',
                    errors: errors.array()
                });
            }

            const { classId } = req.params;

            const classDoc = await Class.findById(classId);
            if (!classDoc) {
                return res.status(404).json({
                    success: false,
                    message: 'Class not found'
                });
            }

            // Check authorization
            if (req.user.role !== 'admin' && classDoc.teacherId.toString() !== req.user._id.toString()) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied'
                });
            }

            if (!classDoc.hasActiveSession) {
                return res.status(400).json({
                    success: false,
                    message: 'No active session to end'
                });
            }

            await classDoc.endAttendanceSession();

            res.json({
                success: true,
                message: 'QR code session ended successfully',
                data: {
                    finalAttendanceCount: classDoc.currentSession.attendanceCount
                }
            });

        } catch (error) {
            next(error);
        }
    }
);

module.exports = router;