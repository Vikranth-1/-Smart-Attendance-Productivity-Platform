/**
 * User Model - Students, Teachers, and Admins
 * Includes authentication and profile information
 */

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const userSchema = new mongoose.Schema({
    // Basic Information
    name: {
        type: String,
        required: [true, 'Name is required'],
        trim: true,
        maxlength: [100, 'Name cannot exceed 100 characters']
    },
    email: {
        type: String,
        required: [true, 'Email is required'],
        unique: true,
        lowercase: true,
        trim: true,
        match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please enter a valid email']
    },
    password: {
        type: String,
        required: [true, 'Password is required'],
        minlength: [6, 'Password must be at least 6 characters'],
        select: false // Don't include in queries by default
    },
    
    // Role and Permissions
    role: {
        type: String,
        enum: ['student', 'teacher', 'admin'],
        required: [true, 'Role is required'],
        default: 'student'
    },
    
    // Profile Information
    userId: {
        type: String,
        required: [true, 'User ID is required'],
        unique: true,
        trim: true
    },
    department: {
        type: String,
        trim: true,
        maxlength: [100, 'Department name cannot exceed 100 characters']
    },
    year: {
        type: Number,
        min: [1, 'Year must be at least 1'],
        max: [6, 'Year cannot exceed 6']
    },
    section: {
        type: String,
        trim: true,
        maxlength: [10, 'Section cannot exceed 10 characters']
    },
    
    // Contact Information
    phone: {
        type: String,
        trim: true,
        match: [/^\+?[\d\s-()]+$/, 'Please enter a valid phone number']
    },
    address: {
        street: String,
        city: String,
        state: String,
        zipCode: String,
        country: { type: String, default: 'India' }
    },
    
    // Profile & Settings
    avatar: {
        type: String,
        default: ''
    },
    preferences: {
        notifications: { type: Boolean, default: true },
        theme: { type: String, enum: ['light', 'dark', 'auto'], default: 'light' },
        language: { type: String, default: 'en' }
    },
    
    // Gamification (for students)
    gamification: {
        points: { type: Number, default: 0 },
        level: { type: Number, default: 1 },
        badges: [{ type: String }],
        streaks: {
            attendance: { type: Number, default: 0 },
            productivity: { type: Number, default: 0 },
            punctuality: { type: Number, default: 0 }
        }
    },
    
    // Account Status
    isActive: {
        type: Boolean,
        default: true
    },
    emailVerified: {
        type: Boolean,
        default: false
    },
    lastLogin: {
        type: Date,
        default: Date.now
    },
    loginAttempts: {
        type: Number,
        default: 0
    },
    lockUntil: Date,
    
    // Refresh Token for JWT
    refreshTokens: [{
        token: String,
        createdAt: { type: Date, default: Date.now },
        expiresAt: Date
    }]
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Indexes for performance
userSchema.index({ email: 1 });
userSchema.index({ userId: 1 });
userSchema.index({ role: 1 });
userSchema.index({ department: 1, year: 1, section: 1 });

// Virtual for account lock status
userSchema.virtual('isLocked').get(function() {
    return !!(this.lockUntil && this.lockUntil > Date.now());
});

// Pre-save middleware to hash password
userSchema.pre('save', async function(next) {
    // Only hash password if it has been modified
    if (!this.isModified('password')) return next();
    
    try {
        // Hash password with cost of 12
        const salt = await bcrypt.genSalt(12);
        this.password = await bcrypt.hash(this.password, salt);
        next();
    } catch (error) {
        next(error);
    }
});

// Method to check password
userSchema.methods.matchPassword = async function(enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.password);
};

// Method to generate JWT token
userSchema.methods.getSignedJwtToken = function() {
    return jwt.sign(
        { 
            id: this._id,
            role: this.role,
            email: this.email 
        },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRE }
    );
};

// Method to generate refresh token
userSchema.methods.generateRefreshToken = function() {
    const refreshToken = jwt.sign(
        { id: this._id },
        process.env.JWT_REFRESH_SECRET,
        { expiresIn: process.env.JWT_REFRESH_EXPIRE }
    );
    
    // Store refresh token
    this.refreshTokens.push({
        token: refreshToken,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days
    });
    
    return refreshToken;
};

// Method to handle failed login attempts
userSchema.methods.incLoginAttempts = function() {
    // If we have a previous lock that has expired, restart at 1
    if (this.lockUntil && this.lockUntil < Date.now()) {
        return this.updateOne({
            $unset: { lockUntil: 1 },
            $set: { loginAttempts: 1 }
        });
    }
    
    const updates = { $inc: { loginAttempts: 1 } };
    
    // Lock account after 5 failed attempts for 2 hours
    if (this.loginAttempts + 1 >= 5 && !this.isLocked) {
        updates.$set = { lockUntil: Date.now() + 2 * 60 * 60 * 1000 }; // 2 hours
    }
    
    return this.updateOne(updates);
};

// Method to reset login attempts
userSchema.methods.resetLoginAttempts = function() {
    return this.updateOne({
        $unset: { loginAttempts: 1, lockUntil: 1 }
    });
};

// Method to update gamification stats
userSchema.methods.updateGamification = function(type, points = 0) {
    if (this.role !== 'student') return;
    
    this.gamification.points += points;
    
    // Update level based on points
    const newLevel = Math.floor(this.gamification.points / 100) + 1;
    if (newLevel > this.gamification.level) {
        this.gamification.level = newLevel;
    }
    
    // Update streaks
    if (type && this.gamification.streaks.hasOwnProperty(type)) {
        this.gamification.streaks[type] += 1;
    }
    
    return this.save();
};

// Static method to find user by credentials
userSchema.statics.findByCredentials = async function(email, password) {
    const user = await this.findOne({ email }).select('+password');
    
    if (!user) {
        throw new Error('Invalid login credentials');
    }
    
    if (user.isLocked) {
        throw new Error('Account temporarily locked due to too many failed login attempts');
    }
    
    const isMatch = await user.matchPassword(password);
    
    if (!isMatch) {
        await user.incLoginAttempts();
        throw new Error('Invalid login credentials');
    }
    
    // Reset login attempts on successful login
    if (user.loginAttempts > 0) {
        await user.resetLoginAttempts();
    }
    
    // Update last login
    user.lastLogin = new Date();
    await user.save();
    
    return user;
};

module.exports = mongoose.model('User', userSchema);