/**
 * Global Error Handler Middleware
 * Handles all application errors with proper formatting
 */

const mongoose = require('mongoose');

const errorHandler = (err, req, res, next) => {
    let error = { ...err };
    error.message = err.message;
    
    // Log error to console in development
    if (process.env.NODE_ENV !== 'production') {
        console.error('Error Details:', {
            message: err.message,
            stack: err.stack,
            url: req.originalUrl,
            method: req.method,
            ip: req.ip,
            userAgent: req.get('User-Agent')
        });
    }
    
    // Mongoose bad ObjectId
    if (err.name === 'CastError') {
        const message = 'Resource not found';
        error = {
            statusCode: 404,
            message
        };
    }
    
    // Mongoose duplicate key
    if (err.code === 11000) {
        const field = Object.keys(err.keyValue)[0];
        const value = err.keyValue[field];
        const message = `Duplicate field value: ${field} '${value}' already exists`;
        error = {
            statusCode: 400,
            message
        };
    }
    
    // Mongoose validation error
    if (err.name === 'ValidationError') {
        const message = Object.values(err.errors).map(val => val.message).join(', ');
        error = {
            statusCode: 400,
            message
        };
    }
    
    // JWT errors
    if (err.name === 'JsonWebTokenError') {
        const message = 'Invalid token';
        error = {
            statusCode: 401,
            message
        };
    }
    
    if (err.name === 'TokenExpiredError') {
        const message = 'Token expired';
        error = {
            statusCode: 401,
            message
        };
    }
    
    // MongoDB connection errors
    if (err.name === 'MongoError' || err.name === 'MongooseServerSelectionError') {
        const message = 'Database connection error';
        error = {
            statusCode: 500,
            message
        };
    }
    
    // Express-validator errors
    if (err.type === 'validation') {
        const message = err.errors.map(e => e.msg).join(', ');
        error = {
            statusCode: 400,
            message
        };
    }
    
    // File upload errors
    if (err.code === 'LIMIT_FILE_SIZE') {
        const message = 'File size too large';
        error = {
            statusCode: 400,
            message
        };
    }
    
    // Rate limit errors
    if (err.type === 'rate_limit') {
        const message = 'Too many requests, please try again later';
        error = {
            statusCode: 429,
            message
        };
    }
    
    // Default error
    const statusCode = error.statusCode || err.statusCode || 500;
    const message = error.message || 'Server Error';
    
    // Prepare error response
    const errorResponse = {
        success: false,
        message,
        ...(process.env.NODE_ENV !== 'production' && {
            error: err.message,
            stack: err.stack
        })
    };
    
    // Add request info in development
    if (process.env.NODE_ENV !== 'production') {
        errorResponse.request = {
            method: req.method,
            url: req.originalUrl,
            headers: req.headers,
            body: req.body,
            params: req.params,
            query: req.query
        };
    }
    
    res.status(statusCode).json(errorResponse);
};

module.exports = errorHandler;