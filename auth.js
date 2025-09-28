/**
 * Authentication Routes
 * Handles user registration, login, logout, and token refresh
 */

const express = require('express');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const { auth, validateRefreshToken } = require('../middleware/auth');

const router = express.Router();

/**
 * @route   POST /api/auth/register
 * @desc    Register a new user
 * @access  Public
 */
router.post('/register', [
    body('name')
        .trim()
        .isLength({ min: 2, max: 100 })
        .withMessage('Name must be between 2 and 100 characters'),
    body('email')
        .isEmail()
        .normalizeEmail()
        .withMessage('Please provide a valid email'),
    body('password')
        .isLength({ min: 6 })
        .withMessage('Password must be at least 6 characters long'),
    body('role')
        .isIn(['student', 'teacher', 'admin'])
        .withMessage('Role must be student, teacher, or admin'),
    body('userId')
        .trim()
        .isLength({ min: 3, max: 50 })
        .withMessage('User ID must be between 3 and 50 characters'),
    body('department')
        .optional()
        .trim()
        .isLength({ max: 100 })
        .withMessage('Department cannot exceed 100 characters'),
], async (req, res, next) => {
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

        const { name, email, password, role, userId, department, year, section, phone } = req.body;

        // Check if user already exists
        const existingUser = await User.findOne({
            $or: [{ email }, { userId }]
        });

        if (existingUser) {
            return res.status(400).json({
                success: false,
                message: existingUser.email === email 
                    ? 'Email already registered' 
                    : 'User ID already taken'
            });
        }

        // Create user
        const user = new User({
            name,
            email,
            password,
            role,
            userId,
            department,
            year,
            section,
            phone
        });

        await user.save();

        // Generate tokens
        const token = user.getSignedJwtToken();
        const refreshToken = user.generateRefreshToken();
        await user.save();

        res.status(201).json({
            success: true,
            message: 'User registered successfully',
            data: {
                user: {
                    id: user._id,
                    name: user.name,
                    email: user.email,
                    role: user.role,
                    userId: user.userId,
                    department: user.department,
                    year: user.year,
                    section: user.section
                },
                token,
                refreshToken,
                expiresIn: process.env.JWT_EXPIRE
            }
        });

    } catch (error) {
        next(error);
    }
});

/**
 * @route   POST /api/auth/login
 * @desc    Login user
 * @access  Public
 */
router.post('/login', [
    body('email')
        .isEmail()
        .normalizeEmail()
        .withMessage('Please provide a valid email'),
    body('password')
        .notEmpty()
        .withMessage('Password is required')
], async (req, res, next) => {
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

        const { email, password } = req.body;

        try {
            // Find user and check password
            const user = await User.findByCredentials(email, password);

            // Generate tokens
            const token = user.getSignedJwtToken();
            const refreshToken = user.generateRefreshToken();
            await user.save();

            res.json({
                success: true,
                message: 'Login successful',
                data: {
                    user: {
                        id: user._id,
                        name: user.name,
                        email: user.email,
                        role: user.role,
                        userId: user.userId,
                        department: user.department,
                        year: user.year,
                        section: user.section,
                        lastLogin: user.lastLogin,
                        gamification: user.role === 'student' ? user.gamification : undefined
                    },
                    token,
                    refreshToken,
                    expiresIn: process.env.JWT_EXPIRE
                }
            });

        } catch (error) {
            res.status(401).json({
                success: false,
                message: error.message
            });
        }

    } catch (error) {
        next(error);
    }
});

/**
 * @route   POST /api/auth/refresh
 * @desc    Refresh access token
 * @access  Private
 */
router.post('/refresh', validateRefreshToken, async (req, res, next) => {
    try {
        const user = req.user;

        // Generate new access token
        const token = user.getSignedJwtToken();

        res.json({
            success: true,
            message: 'Token refreshed successfully',
            data: {
                token,
                expiresIn: process.env.JWT_EXPIRE
            }
        });

    } catch (error) {
        next(error);
    }
});

/**
 * @route   POST /api/auth/logout
 * @desc    Logout user (invalidate refresh token)
 * @access  Private
 */
router.post('/logout', auth, async (req, res, next) => {
    try {
        const { refreshToken } = req.body;
        
        if (refreshToken) {
            // Remove specific refresh token
            req.user.refreshTokens = req.user.refreshTokens.filter(
                token => token.token !== refreshToken
            );
        } else {
            // Remove all refresh tokens (logout from all devices)
            req.user.refreshTokens = [];
        }

        await req.user.save();

        res.json({
            success: true,
            message: 'Logged out successfully'
        });

    } catch (error) {
        next(error);
    }
});

/**
 * @route   GET /api/auth/me
 * @desc    Get current user profile
 * @access  Private
 */
router.get('/me', auth, async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id)
            .populate('refreshTokens', 'createdAt expiresAt')
            .select('-password');

        res.json({
            success: true,
            data: {
                user: {
                    id: user._id,
                    name: user.name,
                    email: user.email,
                    role: user.role,
                    userId: user.userId,
                    department: user.department,
                    year: user.year,
                    section: user.section,
                    phone: user.phone,
                    address: user.address,
                    avatar: user.avatar,
                    preferences: user.preferences,
                    gamification: user.role === 'student' ? user.gamification : undefined,
                    isActive: user.isActive,
                    emailVerified: user.emailVerified,
                    lastLogin: user.lastLogin,
                    createdAt: user.createdAt
                }
            }
        });

    } catch (error) {
        next(error);
    }
});

/**
 * @route   PUT /api/auth/profile
 * @desc    Update user profile
 * @access  Private
 */
router.put('/profile', auth, [
    body('name')
        .optional()
        .trim()
        .isLength({ min: 2, max: 100 })
        .withMessage('Name must be between 2 and 100 characters'),
    body('phone')
        .optional()
        .matches(/^\+?[\d\s-()]+$/)
        .withMessage('Please provide a valid phone number'),
    body('department')
        .optional()
        .trim()
        .isLength({ max: 100 })
        .withMessage('Department cannot exceed 100 characters')
], async (req, res, next) => {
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

        const allowedUpdates = ['name', 'phone', 'department', 'address', 'preferences'];
        const updates = {};

        // Filter allowed updates
        Object.keys(req.body).forEach(key => {
            if (allowedUpdates.includes(key)) {
                updates[key] = req.body[key];
            }
        });

        const user = await User.findByIdAndUpdate(
            req.user._id,
            updates,
            { new: true, runValidators: true }
        ).select('-password');

        res.json({
            success: true,
            message: 'Profile updated successfully',
            data: { user }
        });

    } catch (error) {
        next(error);
    }
});

/**
 * @route   PUT /api/auth/change-password
 * @desc    Change user password
 * @access  Private
 */
router.put('/change-password', auth, [
    body('currentPassword')
        .notEmpty()
        .withMessage('Current password is required'),
    body('newPassword')
        .isLength({ min: 6 })
        .withMessage('New password must be at least 6 characters long')
], async (req, res, next) => {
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

        const { currentPassword, newPassword } = req.body;

        // Get user with password
        const user = await User.findById(req.user._id).select('+password');

        // Check current password
        const isMatch = await user.matchPassword(currentPassword);
        if (!isMatch) {
            return res.status(400).json({
                success: false,
                message: 'Current password is incorrect'
            });
        }

        // Update password
        user.password = newPassword;
        user.refreshTokens = []; // Invalidate all refresh tokens
        await user.save();

        res.json({
            success: true,
            message: 'Password changed successfully'
        });

    } catch (error) {
        next(error);
    }
});

/**
 * @route   GET /api/auth/validate-token
 * @desc    Validate JWT token
 * @access  Private
 */
router.get('/validate-token', auth, (req, res) => {
    res.json({
        success: true,
        message: 'Token is valid',
        data: {
            user: {
                id: req.user._id,
                role: req.user.role,
                email: req.user.email
            }
        }
    });
});

module.exports = router;