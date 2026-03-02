// src/routes/index.js
import { Router } from 'express';
import transcriptRoutes from './transcripts.js';
import vexaRoutes from './vexa.js';
import botRoutes from './bots.js';
import analyzeRoutes from './analyze.js';
import analysesRoutes from './analyses.js';
import urlRoutes from './urls.js';
import fileRoutes from './files.js';
import meetingRoutes from './meetings.js';
import authRoutes from './auth.js';
import paymentRoutes from './payments.js';
import adminRoutes from './admin.js';

const router = Router();

// Auth routes (public)
router.use('/api/auth', authRoutes);            // /api/auth/register, /api/auth/login
router.use('/api/payments', paymentRoutes);     // /api/payments/*
router.use('/api/admin', adminRoutes);          // /api/admin/* (admin only)

// Mount routes
router.use('/', transcriptRoutes);              // /ingest, /latest/:meetId, /script/:meetId, etc.
router.use('/api/bots', botRoutes);             // /api/bots/* (NEW - with fallback)
router.use('/api', vexaRoutes);                 // /api/bots, /api/transcripts/:platform/:code (legacy Vexa)
router.use('/', analyzeRoutes);                 // /analyze, /chat
router.use('/api/analyses', analysesRoutes);    // /api/analyses/* (NEW - saved analyses)
router.use('/api/urls', urlRoutes);             // /api/urls/*
router.use('/api/files', fileRoutes);           // /api/files/*
router.use('/api/meetings', meetingRoutes);     // /api/meetings/*

export default router;

