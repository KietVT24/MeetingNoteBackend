// src/routes/bots.js
import { Router } from 'express';
import BotController from '../controllers/BotController.js';
import { authenticate, checkUsageLimit, optionalAuth } from '../middlewares/auth.js';

const router = Router();

// Health check for bot providers
router.get('/health', BotController.healthCheck);

// Get status of all running bots from both providers
router.get('/status', BotController.getBotStatus);

// Create bot - REQUIRES authentication and tracks usage (3 free trials)
// Uses optionalAuth to get user info if available, then checkUsageLimit enforces limits
router.post('/', authenticate, checkUsageLimit, BotController.createBot);

// Get transcript (with fallback: New Bot -> Vexa)
// Note: Also available at /api/transcripts/:platform/:code for backward compatibility
router.get('/transcripts/:platform/:code', BotController.getTranscript);

// Stop/Delete bot
router.delete('/:platform/:code', BotController.deleteBot);

export default router;
