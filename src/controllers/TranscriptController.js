// src/controllers/TranscriptController.js
import TranscriptService from '../services/TranscriptService.js';
import Meeting from '../models/Meeting.js';

class TranscriptController {
    /**
     * POST /ingest - Save new transcript entry
     */
    static async ingest(req, res) {
        try {
            const { meetId, at, item } = req.body || {};

            if (!meetId || !item || !item.text) {
                return res.status(400).json({ ok: false, error: 'invalid_payload' });
            }

            const transcript = await TranscriptService.saveTranscript({
                meetId,
                speaker: item.speaker ?? null,
                text: String(item.text),
                recordedAt: at || new Date().toISOString()
            });

            if (!transcript) {
                return res.json({ ok: true, saved: false, reason: 'empty_or_short_text' });
            }

            // Emit to socket room
            if (req.io) {
                req.io.to(`meet:${meetId}`).emit('ingest:new', {
                    meetId,
                    at: transcript.recorded_at,
                    speaker: transcript.speaker,
                    text: transcript.text
                });
            }

            res.json({ ok: true, saved: true, last: transcript });
        } catch (error) {
            console.error('ingest error', error);
            res.status(500).json({ ok: false, error: 'ingest_failed', detail: String(error?.message || error) });
        }
    }

    /**
     * GET /latest/:meetId - Get latest transcript
     */
    static async getLatest(req, res) {
        try {
            const { meetId } = req.params;
            const latest = await TranscriptService.getLatest(meetId);

            if (!latest) {
                return res.status(404).json({ ok: false, error: 'not_found' });
            }

            res.json(latest);
        } catch (error) {
            console.error('getLatest error', error);
            res.status(500).json({ ok: false, error: 'fetch_failed' });
        }
    }

    /**
     * GET /script/:meetId - Get formatted transcript
     */
    static async getScript(req, res) {
        try {
            const { meetId } = req.params;
            const format = (req.query.format || 'txt').toString().toLowerCase();

            const result = await TranscriptService.getFormattedTranscript(meetId, format);

            if (format === 'json') {
                return res.json(result);
            }

            const contentTypes = {
                md: 'text/markdown; charset=utf-8',
                srt: 'application/x-subrip; charset=utf-8',
                vtt: 'text/vtt; charset=utf-8',
                txt: 'text/plain; charset=utf-8'
            };

            res.type(contentTypes[format] || 'text/plain; charset=utf-8').send(result);
        } catch (error) {
            console.error('getScript error', error);
            res.status(500).json({ ok: false, error: 'build_script_failed', detail: String(error?.message || error) });
        }
    }

    /**
     * GET /extension_script/:meetId - Get transcript for extension
     */
    static async getExtensionScript(req, res) {
        try {
            const { meetId } = req.params;
            const format = (req.query.format || 'json').toString();

            const transcripts = await TranscriptService.getTranscripts(meetId, { order: 'DESC' });

            if (format === 'ndjson') {
                const ndjson = transcripts.map(t => JSON.stringify({
                    meetId,
                    at: t.recorded_at,
                    speaker: t.speaker,
                    text: t.text
                })).join('\n');
                return res.type('text/plain; charset=utf-8').send(ndjson);
            }

            const items = transcripts.map(t => ({
                meetId,
                at: t.recorded_at,
                speaker: t.speaker,
                text: t.text
            }));

            res.json({
                ok: true,
                meetId,
                count: items.length,
                last: items[0] || null,
                items
            });
        } catch (error) {
            console.error('getExtensionScript error', error);
            res.status(500).json({ ok: false, error: 'read_failed', detail: String(error?.message || error) });
        }
    }

    /**
     * GET /transcripts/:meetId - Get all transcripts with pagination
     */
    static async getTranscripts(req, res) {
        try {
            const { meetId } = req.params;
            const { limit = 100, offset = 0 } = req.query;

            const transcripts = await TranscriptService.getTranscripts(meetId, {
                limit: parseInt(limit),
                offset: parseInt(offset)
            });

            const stats = await TranscriptService.getStats(meetId);

            res.json({
                ok: true,
                meetId,
                transcripts,
                stats,
                pagination: {
                    limit: parseInt(limit),
                    offset: parseInt(offset),
                    total: parseInt(stats.total_entries)
                }
            });
        } catch (error) {
            console.error('getTranscripts error', error);
            res.status(500).json({ ok: false, error: 'fetch_failed' });
        }
    }

    /**
     * DELETE /transcripts/:meetId - Delete all transcripts for a meeting
     */
    static async deleteTranscripts(req, res) {
        try {
            const { meetId } = req.params;
            const deleted = await TranscriptService.deleteTranscripts(meetId);

            res.json({
                ok: true,
                meetId,
                deletedCount: deleted
            });
        } catch (error) {
            console.error('deleteTranscripts error', error);
            res.status(500).json({ ok: false, error: 'delete_failed' });
        }
    }

    /**
     * POST /transcripts/:meetId/migrate - Migrate file-based transcripts to DB
     */
    static async migrate(req, res) {
        try {
            const { meetId } = req.params;
            const result = await TranscriptService.migrateFromFile(meetId);

            res.json({
                ok: true,
                meetId,
                ...result
            });
        } catch (error) {
            console.error('migrate error', error);
            res.status(500).json({ ok: false, error: 'migration_failed' });
        }
    }

    /**
     * GET /transcripts/:meetId/stats - Get transcript statistics
     */
    static async getStats(req, res) {
        try {
            const { meetId } = req.params;
            const stats = await TranscriptService.getStats(meetId);

            res.json({
                ok: true,
                meetId,
                stats
            });
        } catch (error) {
            console.error('getStats error', error);
            res.status(500).json({ ok: false, error: 'stats_failed' });
        }
    }

    /**
     * GET /transcripts/:meetId/search - Search transcripts
     */
    static async search(req, res) {
        try {
            const { meetId } = req.params;
            const { q, limit = 100 } = req.query;

            if (!q) {
                return res.status(400).json({ ok: false, error: 'search_query_required' });
            }

            const results = await TranscriptService.search(meetId, q, { limit: parseInt(limit) });

            res.json({
                ok: true,
                meetId,
                query: q,
                results,
                count: results.length
            });
        } catch (error) {
            console.error('search error', error);
            res.status(500).json({ ok: false, error: 'search_failed' });
        }
    }
}

export default TranscriptController;
