/**
 * Attendance Model - Records attendance data
 * Tracks student attendance with timestamps and validation
 */

const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema({
    // Student Information
    studentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'Student ID is required']
    },
    studentUserId: {
        type: String,
        required: [true, 'Student User ID is required']
    },
    
    // Class Information
    classId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Class',
        required: [true, 'Class ID is required']
    },
    
    // Session Information
    sessionId: {
        type: String,
        required: [true, 'Session ID is required'],
        index: true
    },
    qrCodeId: {
        type: String,
        required: [true, 'QR Code ID is required']
    },
    
    // Attendance Details
    status: {
        type: String,
        enum: ['present', 'absent', 'late', 'excused'],
        default: 'present'
    },
    
    // Timestamps
    markedAt: {
        type: Date,
        default: Date.now,
        required: true
    },
    classStartTime: {
        type: Date,
        required: [true, 'Class start time is required']
    },
    
    // Location and Device Info (for security)
    location: {
        latitude: Number,
        longitude: Number,
        accuracy: Number
    },
    deviceInfo: {
        userAgent: String,
        ipAddress: String,
        platform: String
    },
    
    // Verification
    isVerified: {
        type: Boolean,
        default: true
    },
    verificationMethod: {
        type: String,
        enum: ['qr_scan', 'manual', 'auto'],
        default: 'qr_scan'
    },
    
    // Additional Data
    notes: {
        type: String,
        maxlength: [500, 'Notes cannot exceed 500 characters']
    },
    
    // Metadata
    metadata: {
        scanDuration: Number, // Time taken to scan QR code
        isOnTime: { type: Boolean, default: true },
        minutesLate: { type: Number, default: 0 }
    }
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Compound indexes for performance
attendanceSchema.index({ studentId: 1, classId: 1, sessionId: 1 }, { unique: true });
attendanceSchema.index({ sessionId: 1, studentUserId: 1 }, { unique: true });
attendanceSchema.index({ classId: 1, markedAt: -1 });
attendanceSchema.index({ studentId: 1, markedAt: -1 });
attendanceSchema.index({ createdAt: 1 }, { expireAfterSeconds: 31536000 }); // Expire after 1 year

// Virtual for calculating if student was late
attendanceSchema.virtual('isLate').get(function() {
    if (!this.classStartTime || !this.markedAt) return false;
    return this.markedAt > this.classStartTime;
});

// Virtual for minutes late calculation
attendanceSchema.virtual('minutesLateCalculated').get(function() {
    if (!this.isLate) return 0;
    return Math.floor((this.markedAt - this.classStartTime) / (1000 * 60));
});

// Pre-save middleware to calculate lateness
attendanceSchema.pre('save', function(next) {
    if (this.classStartTime && this.markedAt) {
        const timeDiff = this.markedAt - this.classStartTime;
        this.metadata.isOnTime = timeDiff <= 0;
        this.metadata.minutesLate = timeDiff > 0 ? Math.floor(timeDiff / (1000 * 60)) : 0;
        
        // Set status based on lateness
        if (this.metadata.minutesLate > 15) {
            this.status = 'late';
        }
    }
    next();
});

// Static method to mark attendance with validation
attendanceSchema.statics.markAttendance = async function(attendanceData) {
    try {
        // Check for duplicate attendance
        const existingAttendance = await this.findOne({
            studentId: attendanceData.studentId,
            sessionId: attendanceData.sessionId
        });
        
        if (existingAttendance) {
            throw new Error('Attendance already marked for this session');
        }
        
        // Create new attendance record
        const attendance = new this(attendanceData);
        await attendance.save();
        
        return attendance;
    } catch (error) {
        throw error;
    }
};

// Static method to get attendance statistics
attendanceSchema.statics.getAttendanceStats = async function(query = {}) {
    try {
        const stats = await this.aggregate([
            { $match: query },
            {
                $group: {
                    _id: '$status',
                    count: { $sum: 1 },
                    students: { $addToSet: '$studentId' }
                }
            },
            {
                $project: {
                    status: '$_id',
                    count: 1,
                    uniqueStudents: { $size: '$students' }
                }
            }
        ]);
        
        return stats;
    } catch (error) {
        throw error;
    }
};

// Static method to get student attendance percentage
attendanceSchema.statics.getStudentAttendancePercentage = async function(studentId, startDate, endDate) {
    try {
        const matchQuery = { studentId };
        
        if (startDate && endDate) {
            matchQuery.markedAt = {
                $gte: new Date(startDate),
                $lte: new Date(endDate)
            };
        }
        
        const stats = await this.aggregate([
            { $match: matchQuery },
            {
                $group: {
                    _id: null,
                    totalClasses: { $sum: 1 },
                    presentClasses: {
                        $sum: {
                            $cond: [{ $eq: ['$status', 'present'] }, 1, 0]
                        }
                    },
                    lateClasses: {
                        $sum: {
                            $cond: [{ $eq: ['$status', 'late'] }, 1, 0]
                        }
                    }
                }
            },
            {
                $project: {
                    totalClasses: 1,
                    presentClasses: 1,
                    lateClasses: 1,
                    attendancePercentage: {
                        $multiply: [
                            { $divide: ['$presentClasses', '$totalClasses'] },
                            100
                        ]
                    }
                }
            }
        ]);
        
        return stats[0] || {
            totalClasses: 0,
            presentClasses: 0,
            lateClasses: 0,
            attendancePercentage: 0
        };
    } catch (error) {
        throw error;
    }
};

// Instance method to update gamification points
attendanceSchema.methods.updateStudentGamification = async function() {
    try {
        const User = mongoose.model('User');
        const student = await User.findById(this.studentId);
        
        if (!student || student.role !== 'student') return;
        
        let points = 0;
        
        // Award points based on attendance status
        switch (this.status) {
            case 'present':
                points = this.metadata.isOnTime ? 50 : 25;
                break;
            case 'late':
                points = 10;
                break;
            default:
                points = 0;
        }
        
        // Bonus for punctuality
        if (this.metadata.isOnTime) {
            await student.updateGamification('punctuality', points);
        } else {
            await student.updateGamification('attendance', points);
        }
        
    } catch (error) {
        console.error('Error updating gamification:', error);
    }
};

// Post-save middleware to update gamification
attendanceSchema.post('save', function(doc) {
    // Update gamification in background
    doc.updateStudentGamification().catch(console.error);
});

module.exports = mongoose.model('Attendance', attendanceSchema);