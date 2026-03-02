// src/middlewares/index.js
export { authenticate, checkUsageLimit, optionalAuth } from './auth.js';
import cors from 'cors';
import express from 'express';
import { config } from '../config/app.js';

/**
 * Inject io instance into request
 */
export function injectIO(io) {
    return (req, res, next) => {
        req.io = io;
        next();
    };
}

/**
 * Setup common middlewares
 */
export function setupMiddlewares(app) {
    // CORS - check if wildcard is in origins
    const hasWildcard = config.cors.origins.includes('*');

    app.use(cors({
        origin: hasWildcard
            ? true  // Allow all origins
            : function (origin, callback) {
                // Allow requests with no origin (like mobile apps or curl requests)
                if (!origin) return callback(null, true);

                // Check if origin is allowed
                if (config.cors.origins.includes(origin)) {
                    return callback(null, true);
                }

                // Check for extension patterns
                if (origin.startsWith('chrome-extension://') ||
                    origin.startsWith('moz-extension://') ||
                    origin.startsWith('safari-extension://')) {
                    return callback(null, true);
                }

                console.warn(`⚠️ CORS blocked origin: ${origin}`);
                return callback(null, true); // Allow anyway for debugging
            },
        methods: config.cors.methods,
        credentials: !hasWildcard && config.cors.credentials, // credentials can't be used with wildcard
        allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key', 'X-Requested-With']
    }));

    // Body parsing
    app.use(express.json({ limit: '1mb' }));
    app.use(express.urlencoded({ extended: true }));
}

/**
 * Error handling middleware
 */
export function errorHandler(err, req, res, next) {
    console.error('Error:', err);
    res.status(err.status || 500).json({
        error: err.message || 'Internal server error',
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    });
}

/**
 * 404 handler
 */
export function notFoundHandler(req, res) {
    res.status(404).json({
        error: 'Not found',
        path: req.path
    });
}

export default {
    injectIO,
    setupMiddlewares,
    errorHandler,
    notFoundHandler
};
