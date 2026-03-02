// src/routes/vexa.js
import { Router } from 'express';
import VexaController from '../controllers/VexaController.js';
import BotController from '../controllers/BotController.js';

const router = Router();

// Create bot (legacy - uses only Vexa)
// Note: Use /api/bots for new unified endpoint with fallback
router.post('/bots', VexaController.createBot);

// Delete bot (legacy)
router.delete('/bots/:platform/:code', VexaController.deleteBot);

// Get transcript - NOW uses BotController with fallback (New Bot -> Vexa)
router.get('/transcripts/:platform/:code', BotController.getTranscript);

export default router;
