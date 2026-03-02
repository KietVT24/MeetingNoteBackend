// src/models/Transcript.js
import { pool } from '../config/database.js';

class Transcript {
    /**
     * Create a new transcript entry
     */
    static async create({ meetId, speaker, text, recordedAt, startTime, endTime, metadata }) {
        try {
            const result = await pool.query(
                `INSERT INTO transcripts (meet_id, speaker, text, recorded_at, start_time, end_time, metadata)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
                [
                    meetId,
                    speaker || null,
                    text,
                    recordedAt || new Date().toISOString(),
                    startTime || null,
                    endTime || null,
                    JSON.stringify(metadata || {})
                ]
            );
            return result.rows[0];
        } catch (error) {
            console.error('Error creating transcript:', error);
            throw error;
        }
    }

    /**
     * Bulk insert transcripts
     */
    static async bulkCreate(transcripts) {
        if (!transcripts || transcripts.length === 0) return [];

        try {
            const values = transcripts.map((t, i) => {
                const offset = i * 7;
                return `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5}, $${offset + 6}, $${offset + 7})`;
            }).join(', ');

            const params = transcripts.flatMap(t => [
                t.meetId,
                t.speaker || null,
                t.text,
                t.recordedAt || new Date().toISOString(),
                t.startTime || null,
                t.endTime || null,
                JSON.stringify(t.metadata || {})
            ]);

            const result = await pool.query(
                `INSERT INTO transcripts (meet_id, speaker, text, recorded_at, start_time, end_time, metadata)
         VALUES ${values}
         RETURNING *`,
                params
            );
            return result.rows;
        } catch (error) {
            console.error('Error bulk creating transcripts:', error);
            throw error;
        }
    }

    /**
     * Get all transcripts for a meeting
     */
    static async findByMeetId(meetId, options = {}) {
        try {
            const { limit = 1000, offset = 0, orderBy = 'recorded_at', order = 'ASC' } = options;

            const result = await pool.query(
                `SELECT * FROM transcripts 
         WHERE meet_id = $1 
         ORDER BY ${orderBy} ${order}
         LIMIT $2 OFFSET $3`,
                [meetId, limit, offset]
            );
            return result.rows;
        } catch (error) {
            console.error('Error finding transcripts:', error);
            throw error;
        }
    }

    /**
     * Get latest transcript for a meeting
     */
    static async findLatest(meetId) {
        try {
            const result = await pool.query(
                `SELECT * FROM transcripts 
         WHERE meet_id = $1 
         ORDER BY recorded_at DESC 
         LIMIT 1`,
                [meetId]
            );
            return result.rows[0] || null;
        } catch (error) {
            console.error('Error finding latest transcript:', error);
            throw error;
        }
    }

    /**
     * Count transcripts for a meeting
     */
    static async countByMeetId(meetId) {
        try {
            const result = await pool.query(
                'SELECT COUNT(*) FROM transcripts WHERE meet_id = $1',
                [meetId]
            );
            return parseInt(result.rows[0].count);
        } catch (error) {
            console.error('Error counting transcripts:', error);
            throw error;
        }
    }

    /**
     * Delete all transcripts for a meeting
     */
    static async deleteByMeetId(meetId) {
        try {
            const result = await pool.query(
                'DELETE FROM transcripts WHERE meet_id = $1',
                [meetId]
            );
            return result.rowCount;
        } catch (error) {
            console.error('Error deleting transcripts:', error);
            throw error;
        }
    }

    /**
     * Get transcript statistics for a meeting
     */
    static async getStats(meetId) {
        try {
            const result = await pool.query(
                `SELECT 
          COUNT(*) as total_entries,
          COUNT(DISTINCT speaker) as unique_speakers,
          SUM(LENGTH(text)) as total_characters,
          MIN(recorded_at) as first_entry,
          MAX(recorded_at) as last_entry,
          array_agg(DISTINCT speaker) FILTER (WHERE speaker IS NOT NULL) as speakers
         FROM transcripts 
         WHERE meet_id = $1`,
                [meetId]
            );
            return result.rows[0];
        } catch (error) {
            console.error('Error getting transcript stats:', error);
            throw error;
        }
    }

    /**
     * Get grouped text by speaker
     */
    static async getTextBySpeaker(meetId) {
        try {
            const result = await pool.query(
                `SELECT speaker, 
                array_agg(text ORDER BY recorded_at) as texts,
                COUNT(*) as entry_count
         FROM transcripts 
         WHERE meet_id = $1 
         GROUP BY speaker
         ORDER BY entry_count DESC`,
                [meetId]
            );
            return result.rows;
        } catch (error) {
            console.error('Error getting text by speaker:', error);
            throw error;
        }
    }

    /**
     * Get full transcript as formatted text
     */
    static async getFullText(meetId, format = 'txt') {
        try {
            const transcripts = await this.findByMeetId(meetId);

            switch (format) {
                case 'json':
                    return transcripts;
                case 'md':
                    return transcripts.map(t => {
                        const who = t.speaker ? `**${t.speaker}:** ` : '';
                        return `- ${who}${t.text}`;
                    }).join('\n');
                case 'txt':
                default:
                    return transcripts.map(t => {
                        const who = t.speaker ? `${t.speaker}: ` : '';
                        return `${who}${t.text}`;
                    }).join('\n');
            }
        } catch (error) {
            console.error('Error getting full text:', error);
            throw error;
        }
    }

    /**
     * Search transcripts by text content
     */
    static async search(meetId, searchText, options = {}) {
        try {
            const { limit = 100 } = options;

            const result = await pool.query(
                `SELECT * FROM transcripts 
         WHERE meet_id = $1 AND text ILIKE $2
         ORDER BY recorded_at ASC
         LIMIT $3`,
                [meetId, `%${searchText}%`, limit]
            );
            return result.rows;
        } catch (error) {
            console.error('Error searching transcripts:', error);
            throw error;
        }
    }
}

export default Transcript;
