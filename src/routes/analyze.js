// src/routes/analyze.js
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import AnalyzeController from '../controllers/AnalyzeController.js';
import { config } from '../config/app.js';

const router = Router();

// Rate limiting for analyze endpoints
const analyzeRateLimit = rateLimit({
    windowMs: config.rateLimit.windowMs,
    max: config.rateLimit.max,
    standardHeaders: true,
    legacyHeaders: false
});

// Analyze text (no authentication required - free to use)
router.post('/analyze', analyzeRateLimit, AnalyzeController.analyze);

// Chat with context (no authentication required - free to use)
router.post('/chat', analyzeRateLimit, AnalyzeController.chat);

// Chat with transcript data (no authentication required - free to use)
router.post('/chat/transcript', analyzeRateLimit, AnalyzeController.chatWithTranscript);

export default router;

