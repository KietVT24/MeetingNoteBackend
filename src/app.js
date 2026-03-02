// src/app.js
import express from 'express';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { config, validateConfig } from './config/app.js';
import { pool, initializeDatabase } from './config/database.js';
import routes from './routes/index.js';
import { setupSocket } from './socket/index.js';
import { setupMiddlewares, injectIO, errorHandler, notFoundHandler } from './middlewares/index.js';

// Validate configuration
validateConfig();

// Create Express app
const app = express();
const server = http.createServer(app);

// Create Socket.IO instance
const io = new SocketIOServer(server, {
    cors: {
        origin: config.cors.origins,
        methods: ['GET', 'POST'],
        credentials: true
    }
});

// Setup middlewares
setupMiddlewares(app);

// Inject io into requests
app.use(injectIO(io));

// Mount routes
app.use(routes);

// Health check endpoint
app.get('/', (_req, res) => {
    res.send('✅ Proxy + Socket + OpenAI API is running.');
});

app.get('/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Error handling
app.use(notFoundHandler);
app.use(errorHandler);

// Setup Socket.IO handlers
setupSocket(io);

/**
 * Start the server
 */
async function startServer() {
    try {
        // Initialize database
        await initializeDatabase();

        // Start listening
        server.listen(config.port, () => {
            console.log(`✅ Listening on http://localhost:${config.port}  (→ Vexa ${config.vexaBaseUrl})`);
        });
    } catch (error) {
        console.error('❌ Failed to start server:', error);
        process.exit(1);
    }
}

// Export for testing
export { app, server, io, startServer };
