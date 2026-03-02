// src/controllers/VexaController.js
import VexaService from '../services/VexaService.js';

class VexaController {
    /**
     * POST /api/bots - Create a new bot
     */
    static async createBot(req, res) {
        try {
            const data = await VexaService.createBot(req.body);
            res.status(201).json(data);
        } catch (error) {
            res.status(error?.status || 500).json(error);
        }
    }

    /**
     * DELETE /api/bots/:platform/:code - Delete a bot
     */
    static async deleteBot(req, res) {
        try {
            const { platform, code } = req.params;

            // Validate platform
            if (!VexaService.constructor.isValidPlatform(platform)) {
                return res.status(400).json({ error: 'Unsupported platform' });
            }

            // Validate Google Meet code format
            if (platform === 'google_meet' && !VexaService.constructor.isValidMeetCode(code)) {
                return res.status(400).json({ error: 'Invalid Google Meet code format' });
            }

            const data = await VexaService.deleteBot(platform, code);
            res.json(data);
        } catch (error) {
            res.status(error?.status || 500).json(error);
        }
    }

    /**
     * GET /api/transcripts/:platform/:code - Get transcript
     */
    static async getTranscript(req, res) {
        try {
            const { platform, code } = req.params;
            const data = await VexaService.getCleanTranscript(platform, code);
            res.json(data);
        } catch (error) {
            res.status(error?.status || 500).json(error);
        }
    }
}

export default VexaController;
