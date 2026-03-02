// src/controllers/AnalyzeController.js
import { z } from 'zod';
import OpenAIService from '../services/OpenAIService.js';
import Meeting from '../models/Meeting.js';
import Analysis from '../models/Analysis.js';

// Validation schemas
const AnalyzeBody = z.object({
    text: z.string().min(8, 'Text quá ngắn, cần ≥ 8 ký tự.'),
    locale: z.string().default('vi').optional(),
    maxHighlights: z.number().int().min(3).max(15).default(8).optional(),
    maxTodos: z.number().int().min(3).max(20).default(10).optional(),
    meetId: z.string().optional(),
    segments: z.array(
        z.object({
            speaker: z.string().optional(),
            text: z.string().optional(),
            start: z.number().optional(),
            end: z.number().optional(),
            at: z.string().optional()
        })
    ).optional(),
    saveToDb: z.boolean().default(true).optional()
});

const ChatFromAnalyzeSchema = z.object({
    summary: z.string(),
    highlights: z.array(z.string()),
    todos: z.array(
        z.object({
            task: z.string(),
            rationale: z.string().optional(),
            priority: z.string().optional(),
            due: z.string().optional(),
            owner_hint: z.string().optional()
        })
    ),
    message: z.string().min(1),
    analysisId: z.number().optional(),
    meetId: z.string().optional()
});

class AnalyzeController {
    /**
     * POST /analyze - Analyze text with OpenAI
     */
    static async analyze(req, res) {
        const startTime = Date.now();

        try {
            const parsed = AnalyzeBody.safeParse(req.body);
            if (!parsed.success) {
                return res.status(400).json({
                    error: 'Invalid request body',
                    details: parsed.error.flatten()
                });
            }

            const { text, locale, maxHighlights, maxTodos, segments, meetId, saveToDb } = parsed.data;

            const result = await OpenAIService.analyze({
                text,
                locale,
                maxHighlights,
                maxTodos,
                segments
            });

            const processingTime = Date.now() - startTime;
            let savedAnalysis = null;

            // Save analysis to database
            if (saveToDb !== false && meetId) {
                try {
                    // Save to analyses table
                    savedAnalysis = await Analysis.create({
                        meetId,
                        analysisType: 'meeting_summary',
                        summary: result.summary,
                        highlights: result.highlights || [],
                        todos: result.todos || [],
                        rawInput: text,
                        inputSegments: segments || [],
                        locale: locale || 'vi',
                        model: result.model || 'gpt-4o',
                        tokensUsed: result.usage?.total_tokens || null,
                        processingTimeMs: processingTime,
                        metadata: {
                            maxHighlights,
                            maxTodos
                        }
                    });

                    // Also update meeting's analysis field
                    try {
                        await Meeting.saveAnalysis(meetId, result);
                    } catch (meetingError) {
                        // Meeting might not exist, try to create it
                        try {
                            await Meeting.upsert({
                                meetId,
                                title: result.title || `Meeting ${meetId}`,
                                platform: 'google_meet'
                            });
                            await Meeting.saveAnalysis(meetId, result);
                        } catch (upsertError) {
                            console.warn('Failed to save analysis to meeting:', upsertError.message);
                        }
                    }

                    console.log(`✅ Analysis saved to DB: id=${savedAnalysis.id}, meetId=${meetId}`);
                } catch (dbError) {
                    console.error('Failed to save analysis to database:', dbError);
                    // Continue returning result even if DB save fails
                }
            }

            res.json({
                ...result,
                analysisId: savedAnalysis?.id || null,
                meetId: meetId || null,
                processingTimeMs: processingTime,
                savedToDb: !!savedAnalysis
            });
        } catch (error) {
            console.error('/analyze error:', error);
            res.status(500).json({
                error: 'ChatGPT processing failed',
                message: error?.message || 'Unknown error'
            });
        }
    }

    /**
     * POST /chat - Chat with context from analysis
     */
    static async chat(req, res) {
        try {
            const parsed = ChatFromAnalyzeSchema.safeParse(req.body);
            if (!parsed.success) {
                return res.status(400).json({
                    error: 'Invalid request body',
                    details: parsed.error.flatten()
                });
            }

            const { summary, highlights, todos, message, analysisId, meetId } = parsed.data;
            const result = await OpenAIService.chat({ summary, highlights, todos, message });

            // Save chat to analysis history if analysisId provided
            if (analysisId) {
                try {
                    await Analysis.addChatMessage(analysisId, 'user', message);
                    await Analysis.addChatMessage(analysisId, 'assistant', result.output);
                    console.log(`💬 Chat saved to analysis: id=${analysisId}`);
                } catch (chatError) {
                    console.warn('Failed to save chat to analysis:', chatError.message);
                }
            }

            res.json({
                ...result,
                analysisId: analysisId || null,
                meetId: meetId || null
            });
        } catch (error) {
            console.error('/chat error:', error);
            res.status(500).json({
                error: 'ChatGPT chat failed',
                message: error?.message
            });
        }
    }

    /**
     * POST /chat/transcript - Chat with AI based on transcript data
     */
    static async chatWithTranscript(req, res) {
        try {
            const { meetId, message, history, locale, transcripts: providedTranscripts } = req.body;

            // Validate required fields
            if (!message || typeof message !== 'string' || message.trim().length === 0) {
                return res.status(400).json({
                    success: false,
                    error: 'message is required'
                });
            }

            let transcripts = providedTranscripts;

            // If transcripts not provided, fetch from database using meetId
            if (!transcripts || !Array.isArray(transcripts) || transcripts.length === 0) {
                if (!meetId) {
                    return res.status(400).json({
                        success: false,
                        error: 'Either meetId or transcripts array is required'
                    });
                }

                // Import Transcript model dynamically to avoid circular dependencies
                const { default: Transcript } = await import('../models/Transcript.js');

                // Fetch transcripts from database
                transcripts = await Transcript.findByMeetId(meetId, { limit: 1000 });

                if (!transcripts || transcripts.length === 0) {
                    return res.status(404).json({
                        success: false,
                        error: 'No transcripts found for this meeting',
                        meetId
                    });
                }
            }

            // Call OpenAI service
            const result = await OpenAIService.chatWithTranscript({
                transcripts,
                message: message.trim(),
                history: history || [],
                locale: locale || 'vi'
            });

            // Save chat history to database if meetId provided
            if (meetId) {
                try {
                    // Find or create analysis for this meeting's chat
                    let analysis = await Analysis.findLatestByMeetId(meetId);

                    if (analysis) {
                        await Analysis.addChatMessage(analysis.id, 'user', message);
                        await Analysis.addChatMessage(analysis.id, 'assistant', result.reply);
                        console.log(`💬 Transcript chat saved to analysis: id=${analysis.id}`);
                    }
                } catch (saveError) {
                    console.warn('Failed to save transcript chat:', saveError.message);
                }
            }

            res.json({
                success: true,
                reply: result.reply,
                model: result.model,
                usage: result.usage,
                context: result.context,
                meetId: meetId || null
            });
        } catch (error) {
            console.error('/chat/transcript error:', error);
            res.status(500).json({
                success: false,
                error: 'Chat with transcript failed',
                message: error?.message
            });
        }
    }

    /**
     * GET /api/analyses/:meetId - Get analyses for a meeting
     */
    static async getAnalyses(req, res) {
        try {
            const { meetId } = req.params;
            const { limit = 50, offset = 0 } = req.query;

            const analyses = await Analysis.findByMeetId(meetId, {
                limit: parseInt(limit),
                offset: parseInt(offset)
            });

            const total = await Analysis.count(meetId);

            res.json({
                meetId,
                analyses,
                total,
                limit: parseInt(limit),
                offset: parseInt(offset)
            });
        } catch (error) {
            console.error('Get analyses error:', error);
            res.status(500).json({
                error: 'Failed to get analyses',
                message: error?.message
            });
        }
    }

    /**
     * GET /api/analyses/:meetId/latest - Get latest analysis for a meeting
     */
    static async getLatestAnalysis(req, res) {
        try {
            const { meetId } = req.params;
            const analysis = await Analysis.findLatestByMeetId(meetId);

            if (!analysis) {
                return res.status(404).json({
                    error: 'No analysis found for this meeting',
                    meetId
                });
            }

            res.json(analysis);
        } catch (error) {
            console.error('Get latest analysis error:', error);
            res.status(500).json({
                error: 'Failed to get latest analysis',
                message: error?.message
            });
        }
    }

    /**
     * GET /api/analyses/stats - Get analysis statistics
     */
    static async getStats(req, res) {
        try {
            const { meetId } = req.query;
            const stats = await Analysis.getStats(meetId || null);

            res.json({
                meetId: meetId || 'all',
                stats
            });
        } catch (error) {
            console.error('Get analysis stats error:', error);
            res.status(500).json({
                error: 'Failed to get analysis stats',
                message: error?.message
            });
        }
    }

    /**
     * DELETE /api/analyses/:id - Delete an analysis
     */
    static async deleteAnalysis(req, res) {
        try {
            const { id } = req.params;
            const deleted = await Analysis.delete(parseInt(id));

            if (!deleted) {
                return res.status(404).json({
                    error: 'Analysis not found',
                    id
                });
            }

            res.json({
                success: true,
                id: parseInt(id),
                deleted: true
            });
        } catch (error) {
            console.error('Delete analysis error:', error);
            res.status(500).json({
                error: 'Failed to delete analysis',
                message: error?.message
            });
        }
    }
}

export default AnalyzeController;
