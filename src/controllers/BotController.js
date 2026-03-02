// src/controllers/BotController.js
import BotService from '../services/BotService.js';
import VexaService from '../services/VexaService.js';
import Meeting from '../models/Meeting.js';
import { cleanText } from '../utils/textCleaner.js';

class BotController {
    /**
     * POST /api/bots - Create a bot with fallback
     * Uses New Bot first, falls back to Vexa
     */
    static async createBot(req, res) {
        try {
            const userId = req.user?.id; // Get user ID from auth middleware
            const { meetingUrl, meetUrl, platform = 'google_meet' } = req.body;

            const result = await BotService.createBot(req.body);

            // Save meeting to database with user_id
            const fullMeetUrl = meetingUrl || meetUrl;
            if (result.meetingCode && userId) {
                try {
                    await Meeting.upsert({
                        meetId: result.meetingCode,
                        userId: userId,
                        title: req.body.title || `Meeting ${result.meetingCode}`,
                        platform: platform,
                        metadata: {
                            provider: result.provider,
                            botName: req.body.botName || req.body.bot_name,
                            language: req.body.language || 'vi',
                            meetingUrl: fullMeetUrl
                        }
                    });
                    console.log(`✅ Meeting ${result.meetingCode} saved for user ${userId}`);
                } catch (dbError) {
                    console.error('Failed to save meeting to database:', dbError);
                    // Don't fail the request if DB save fails
                }
            }

            res.status(201).json({
                ...result.data,
                provider: result.provider,
                meetingCode: result.meetingCode,
                message: result.provider === 'new_bot'
                    ? '✅ Bot created using New Bot service'
                    : '✅ Bot created using Vexa service (fallback)'
            });
        } catch (error) {
            console.error('Create bot error:', error);
            res.status(error?.status || 500).json({
                success: false,
                error: error?.error || error?.message || 'Failed to create bot',
                details: error?.details
            });
        }
    }

    /**
     * DELETE /api/bots/:platform/:code - Stop a bot
     */
    static async deleteBot(req, res) {
        try {
            const { platform, code } = req.params;
            const { sessionId } = req.query; // Optional sessionId for New Bot

            // Validate platform
            const allowedPlatforms = new Set(['google_meet', 'zoom', 'teams']);
            if (!allowedPlatforms.has(platform)) {
                return res.status(400).json({ error: 'Unsupported platform' });
            }

            // Validate Google Meet code format
            if (platform === 'google_meet') {
                const meetCodeLike = /^[a-z0-9]{3}-[a-z0-9]{4}-[a-z0-9]{3}$/i;
                if (!meetCodeLike.test(code)) {
                    return res.status(400).json({ error: 'Invalid Google Meet code format' });
                }
            }

            const result = await BotService.stopBot(platform, code, sessionId);

            res.json({
                ...result.data,
                provider: result.provider,
                message: `✅ Bot stopped using ${result.provider} service`
            });
        } catch (error) {
            console.error('Delete bot error:', error);
            res.status(error?.status || 500).json(error);
        }
    }

    /**
     * GET /api/transcripts/:platform/:code - Get transcript with fallback
     */
    static async getTranscript(req, res) {
        try {
            const { platform, code } = req.params;
            const { offset, limit, date } = req.query;

            const result = await BotService.getTranscript(platform, code, {
                offset: offset ? parseInt(offset) : 0,
                limit: limit ? parseInt(limit) : 500,
                date
            });

            // Clean transcript text
            if (result.data.segments) {
                result.data.segments = result.data.segments
                    .map(seg => ({
                        ...seg,
                        text: cleanText(seg.text)
                    }))
                    .filter(seg =>
                        Boolean(seg?.speaker && String(seg.speaker).trim()) &&
                        Boolean(seg.text && seg.text.trim().length > 2)
                    );
            }

            res.json({
                ...result.data,
                provider: result.provider
            });
        } catch (error) {
            console.error('Get transcript error:', error);

            const statusCode = error?.status || error?.response?.status || 500;
            const errorMessage = error?.message || error?.error || 'Failed to get transcript';

            res.status(statusCode).json({
                success: false,
                error: errorMessage,
                details: error?.details || null,
                meetingId: req.params?.code
            });
        }
    }

    /**
     * GET /api/bots/status - Get status from both providers
     */
    static async getBotStatus(req, res) {
        try {
            const status = await BotService.getBotStatus();
            res.json(status);
        } catch (error) {
            console.error('Get bot status error:', error);
            res.status(500).json({ error: error.message });
        }
    }

    /**
     * GET /api/bots/health - Health check for both providers
     */
    static async healthCheck(req, res) {
        try {
            const health = await BotService.healthCheck();
            res.json({
                status: health.primary !== 'none' ? 'OK' : 'DEGRADED',
                providers: health,
                message: health.newBot && health.vexa
                    ? '✅ All providers healthy'
                    : health.newBot || health.vexa
                        ? `⚠️ Only ${health.primary} is available`
                        : '❌ No providers available'
            });
        } catch (error) {
            console.error('Health check error:', error);
            res.status(500).json({ status: 'ERROR', error: error.message });
        }
    }
}

export default BotController;
