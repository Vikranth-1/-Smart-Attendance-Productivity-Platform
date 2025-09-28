/**
 * Class Model - Course/Subject classes with scheduling
 * Manages class sessions, QR codes, and schedules
 */

const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');

const classSchema = new mongoose.Schema({
    // Basic Class Information
    subject: {
        type: String,
        required: [true, 'Subject name is required'],
        trim: true,
        maxlength: [100, 'Subject name cannot exceed 100 characters']
    },
    code: {
        type: String,
        required: [true, 'Subject code is required'],
        unique: true,
        trim: true,
        uppercase: true,
        maxlength: [20, 'Subject code cannot exceed 20 characters']
    },
    description: {
        type: String,
        trim: true,
        maxlength: [500, 'Description cannot exceed 500 characters']
    },
    
    // Teacher Information
    teacherId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'Teacher ID is required']
    },
    teacherName: {
        type: String,
        required: [true, 'Teacher name is required']
    },
    
    // Class Details
    department: {
        type: String,
        required: [true, 'Department is required'],
        trim: true
    },
    year: {
        type: Number,
        required: [true, 'Year is required'],
        min: [1, 'Year must be at least 1'],
        max: [6, 'Year cannot exceed 6']
    },
    section: {
        type: String,
        required: [true, 'Section is required'],
        trim: true,
        maxlength: [10, 'Section cannot exceed 10 characters']
    },
    semester: {
        type: Number,
        required: [true, 'Semester is required'],
        min: [1, 'Semester must be at least 1'],
        max: [8, 'Semester cannot exceed 8']
    },
    
    // Scheduling
    schedule: [{
        dayOfWeek: {
            type: Number,
            required: true,
            min: [0, 'Day of week must be between 0-6'],
            max: [6, 'Day of week must be between 0-6'] // 0 = Sunday, 6 = Saturday
        },
        startTime: {
            type: String,
            required: [true, 'Start time is required'],
            match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format (HH:MM)']
        },
        endTime: {
            type: String,
            required: [true, 'End time is required'],
            match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format (HH:MM)']
        },
        room: {
            type: String,
            required: [true, 'Room is required'],
            trim: true
        },
        building: {
            type: String,
            trim: true
        }
    }],
    
    // Current Session
    currentSession: {
        sessionId: {
            type: String,
            default: null
        },
        qrCodeId: {
            type: String,
            default: null
        },
        isActive: {
            type: Boolean,
            default: false
        },
        startedAt: Date,
        expiresAt: Date,
        attendanceCount: {
            type: Number,
            default: 0
        }
    },
    
    // Enrolled Students
    enrolledStudents: [{
        studentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true
        },
        enrolledAt: {
            type: Date,
            default: Date.now
        },
        status: {
            type: String,
            enum: ['active', 'dropped', 'completed'],
            default: 'active'
        }
    }],
    
    // Class Settings
    settings: {
        attendanceRequired: {
            type: Boolean,
            default: true
        },
        allowLateMarking: {
            type: Boolean,
            default: true
        },
        lateThresholdMinutes: {
            type: Number,
            default: 15
        },
        qrExpiryMinutes: {
            type: Number,
            default: 2
        },
        locationRequired: {
            type: Boolean,
            default: false
        },
        maxStudents: {
            type: Number,
            default: 100
        }
    },
    
    // Academic Information
    credits: {
        type: Number,
        required: [true, 'Credits are required'],
        min: [1, 'Credits must be at least 1'],
        max: [10, 'Credits cannot exceed 10']
    },
    academicYear: {
        type: String,
        required: [true, 'Academic year is required'],
        match: [/^\d{4}-\d{4}$/, 'Academic year format should be YYYY-YYYY']
    },
    
    // Status
    isActive: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Indexes for performance
classSchema.index({ teacherId: 1, isActive: 1 });
classSchema.index({ department: 1, year: 1, section: 1 });
classSchema.index({ code: 1 }, { unique: true });
classSchema.index({ 'currentSession.sessionId': 1 });
classSchema.index({ 'currentSession.isActive': 1 });

// Virtual for enrolled student count
classSchema.virtual('enrolledCount').get(function() {
    return this.enrolledStudents.filter(student => student.status === 'active').length;
});

// Virtual for current session status
classSchema.virtual('hasActiveSession').get(function() {
    return this.currentSession.isActive && 
           this.currentSession.expiresAt && 
           this.currentSession.expiresAt > new Date();
});

// Method to start a new attendance session
classSchema.methods.startAttendanceSession = function() {
    const sessionId = uuidv4();
    const qrCodeId = uuidv4();
    const expiryMinutes = this.settings.qrExpiryMinutes || 2;
    
    this.currentSession = {
        sessionId,
        qrCodeId,
        isActive: true,
        startedAt: new Date(),
        expiresAt: new Date(Date.now() + expiryMinutes * 60 * 1000),
        attendanceCount: 0
    };
    
    return this.save();
};

// Method to end current session
classSchema.methods.endAttendanceSession = function() {
    this.currentSession.isActive = false;
    this.currentSession.expiresAt = new Date();
    
    return this.save();
};

// Method to validate current session
classSchema.methods.isValidSession = function(sessionId, qrCodeId) {
    if (!this.currentSession.isActive) return false;
    if (this.currentSession.sessionId !== sessionId) return false;
    if (this.currentSession.qrCodeId !== qrCodeId) return false;
    if (this.currentSession.expiresAt < new Date()) return false;
    
    return true;
};

// Method to increment attendance count
classSchema.methods.incrementAttendanceCount = function() {
    this.currentSession.attendanceCount += 1;
    return this.save();
};

// Method to check if student is enrolled
classSchema.methods.isStudentEnrolled = function(studentId) {
    return this.enrolledStudents.some(
        student => student.studentId.toString() === studentId.toString() && 
                  student.status === 'active'
    );
};

// Method to enroll a student
classSchema.methods.enrollStudent = function(studentId) {
    // Check if already enrolled
    const existingEnrollment = this.enrolledStudents.find(
        student => student.studentId.toString() === studentId.toString()
    );
    
    if (existingEnrollment) {
        if (existingEnrollment.status === 'active') {
            throw new Error('Student is already enrolled in this class');
        } else {
            // Reactivate enrollment
            existingEnrollment.status = 'active';
            existingEnrollment.enrolledAt = new Date();
        }
    } else {
        // New enrollment
        this.enrolledStudents.push({
            studentId,
            enrolledAt: new Date(),
            status: 'active'
        });
    }
    
    return this.save();
};

// Method to get today's schedule
classSchema.methods.getTodaySchedule = function() {
    const today = new Date().getDay(); // 0 = Sunday, 6 = Saturday
    return this.schedule.filter(slot => slot.dayOfWeek === today);
};

// Method to check if class is currently scheduled
classSchema.methods.isCurrentlyScheduled = function() {
    const todaySchedule = this.getTodaySchedule();
    if (todaySchedule.length === 0) return false;
    
    const now = new Date();
    const currentTime = now.getHours().toString().padStart(2, '0') + ':' + 
                       now.getMinutes().toString().padStart(2, '0');
    
    return todaySchedule.some(slot => 
        slot.startTime <= currentTime && slot.endTime >= currentTime
    );
};

// Static method to find classes by teacher
classSchema.statics.findByTeacher = function(teacherId, isActive = true) {
    return this.find({ teacherId, isActive });
};

// Static method to find classes by student enrollment
classSchema.statics.findByStudent = function(studentId) {
    return this.find({
        'enrolledStudents.studentId': studentId,
        'enrolledStudents.status': 'active',
        isActive: true
    });
};

// Static method to get active sessions
classSchema.statics.getActiveSessions = function() {
    return this.find({
        'currentSession.isActive': true,
        'currentSession.expiresAt': { $gt: new Date() }
    });
};

// Pre-save middleware to validate schedule
classSchema.pre('save', function(next) {
    // Validate schedule times
    for (const slot of this.schedule) {
        const startTime = slot.startTime.split(':');
        const endTime = slot.endTime.split(':');
        
        const startMinutes = parseInt(startTime[0]) * 60 + parseInt(startTime[1]);
        const endMinutes = parseInt(endTime[0]) * 60 + parseInt(endTime[1]);
        
        if (startMinutes >= endMinutes) {
            return next(new Error('End time must be after start time'));
        }
    }
    
    next();
});

// Middleware to auto-expire sessions
classSchema.pre('find', function() {
    // Auto-expire sessions that have passed their expiry time
    this.updateMany(
        {
            'currentSession.isActive': true,
            'currentSession.expiresAt': { $lt: new Date() }
        },
        {
            $set: { 'currentSession.isActive': false }
        }
    );
});

module.exports = mongoose.model('Class', classSchema);