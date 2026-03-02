// src/routes/analyses.js
import { Router } from 'express';
import AnalyzeController from '../controllers/AnalyzeController.js';

const router = Router();

// Get analysis statistics
router.get('/stats', AnalyzeController.getStats);

// Get all analyses for a meeting
router.get('/:meetId', AnalyzeController.getAnalyses);

// Get latest analysis for a meeting
router.get('/:meetId/latest', AnalyzeController.getLatestAnalysis);

// Delete an analysis
router.delete('/:id', AnalyzeController.deleteAnalysis);

export default router;
