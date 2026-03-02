// src/socket/index.js
import VexaService from '../services/VexaService.js';
import TranscriptService from '../services/TranscriptService.js';

// Active pollers for realtime transcript
const pollers = new Map(); // key: `${platform}:${code}` -> { timer, lastCount }

/**
 * Start polling for transcript updates
 */
function startPolling(io, platform, code) {
    const key = `${platform}:${code}`;
    if (pollers.has(key)) return;

    let lastCount = 0;
    const timer = setInterval(async () => {
        try {
            const segs = await VexaService.fetchTranscriptSegments(platform, code);
            if (segs.length > lastCount) {
                const newSegs = segs.slice(lastCount);
                lastCount = segs.length;
                io.to(key).emit('transcript:new', newSegs);
            }
        } catch (e) {
            io.to(key).emit('transcript:error', e?.message || String(e));
        }
    }, 1000); // 1s for realtime feel

    pollers.set(key, { timer });
}

/**
 * Stop polling for a room
 */
function stopPolling(platform, code) {
    const key = `${platform}:${code}`;
    const p = pollers.get(key);
    if (p) {
        clearInterval(p.timer);
        pollers.delete(key);
    }
}

/**
 * Setup Socket.IO handlers
 */
export function setupSocket(io) {
    io.on('connection', (socket) => {
        console.log(`🔌 Socket connected: ${socket.id}`);

        // Join Vexa transcript room
        socket.on('join', ({ platform = 'google_meet', code }) => {
            if (!code) return;
            const room = `${platform}:${code}`;
            socket.join(room);
            startPolling(io, platform, code);
        });

        // Leave Vexa transcript room
        socket.on('leave', ({ platform = 'google_meet', code }) => {
            if (!code) return;
            const room = `${platform}:${code}`;
            socket.leave(room);
            // Stop poller if room is empty
            const size = io.sockets.adapter.rooms.get(room)?.size;
            if (!size || size === 0) stopPolling(platform, code);
        });

        // Join meeting room (for extension/FE)
        socket.on('meet:join', async ({ meetId }) => {
            if (!meetId) return;
            const room = `meet:${meetId}`;
            socket.join(room);

            try {
                // Send existing transcripts from database
                const transcripts = await TranscriptService.getTranscripts(meetId);
                const items = transcripts.map(t => ({
                    meetId,
                    at: t.recorded_at,
                    speaker: t.speaker,
                    text: t.text
                }));
                socket.emit('ingest:full', { meetId, items });
            } catch (err) {
                socket.emit('ingest:error', { meetId, error: String(err?.message || err) });
            }
        });

        // Leave meeting room
        socket.on('meet:leave', ({ meetId }) => {
            if (!meetId) return;
            socket.leave(`meet:${meetId}`);
        });

        // Disconnect handler
        socket.on('disconnect', () => {
            console.log(`🔌 Socket disconnected: ${socket.id}`);
        });
    });
}

export default { setupSocket };
