// src/routes/transcripts.js
import { Router } from 'express';
import TranscriptController from '../controllers/TranscriptController.js';

const router = Router();

// Ingest new transcript
router.post('/ingest', TranscriptController.ingest);

// Get latest transcript
router.get('/latest/:meetId', TranscriptController.getLatest);

// Get formatted script
router.get('/script/:meetId', TranscriptController.getScript);

// Get extension script
router.get('/extension_script/:meetId', TranscriptController.getExtensionScript);

// Get all transcripts with pagination
router.get('/transcripts/:meetId', TranscriptController.getTranscripts);

// Get transcript statistics
router.get('/transcripts/:meetId/stats', TranscriptController.getStats);

// Search transcripts
router.get('/transcripts/:meetId/search', TranscriptController.search);

// Migrate file-based transcripts to DB
router.post('/transcripts/:meetId/migrate', TranscriptController.migrate);

// Delete all transcripts for a meeting
router.delete('/transcripts/:meetId', TranscriptController.deleteTranscripts);

export default router;
