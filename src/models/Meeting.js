// src/models/Meeting.js
import { pool } from '../config/database.js';

class Meeting {
    /**
     * Create or update a meeting
     */
    static async upsert({ meetId, userId, title, platform, startedAt, participants, metadata }) {
        try {
            const result = await pool.query(
                `INSERT INTO meetings (meet_id, user_id, title, platform, started_at, participants, metadata, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
         ON CONFLICT (meet_id) 
         DO UPDATE SET 
           user_id = COALESCE($2, meetings.user_id),
           title = COALESCE($3, meetings.title),
           participants = COALESCE($6, meetings.participants),
           metadata = meetings.metadata || COALESCE($7, '{}')::jsonb,
           updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
                [
                    meetId,
                    userId || null,
                    title || null,
                    platform || 'google_meet',
                    startedAt || new Date().toISOString(),
                    JSON.stringify(participants || []),
                    JSON.stringify(metadata || {})
                ]
            );
            return result.rows[0];
        } catch (error) {
            console.error('Error upserting meeting:', error);
            throw error;
        }
    }

    /**
     * Find meeting by meet_id
     */
    static async findByMeetId(meetId) {
        try {
            const result = await pool.query(
                'SELECT * FROM meetings WHERE meet_id = $1',
                [meetId]
            );
            return result.rows[0] || null;
        } catch (error) {
            console.error('Error finding meeting:', error);
            throw error;
        }
    }

    /**
     * Find meeting by meet_id and user_id (for authorization)
     */
    static async findByMeetIdAndUserId(meetId, userId) {
        try {
            const result = await pool.query(
                'SELECT * FROM meetings WHERE meet_id = $1 AND user_id = $2',
                [meetId, userId]
            );
            return result.rows[0] || null;
        } catch (error) {
            console.error('Error finding meeting by meet_id and user_id:', error);
            throw error;
        }
    }

    /**
     * Find meetings by user ID
     */
    static async findByUserId(userId, options = {}) {
        try {
            const { limit = 50, offset = 0, status = null, orderBy = 'started_at', order = 'DESC' } = options;

            let query = 'SELECT * FROM meetings WHERE user_id = $1';
            const params = [userId];

            if (status) {
                query += ' AND status = $2';
                params.push(status);
            }

            query += ` ORDER BY ${orderBy} ${order} LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
            params.push(limit, offset);

            const result = await pool.query(query, params);
            return result.rows;
        } catch (error) {
            console.error('Error finding meetings by user:', error);
            throw error;
        }
    }

    /**
     * Get all meetings with pagination
     */
    static async findAll(options = {}) {
        try {
            const { limit = 50, offset = 0, status = null, userId = null, orderBy = 'started_at', order = 'DESC' } = options;

            let query = 'SELECT * FROM meetings';
            const params = [];
            const conditions = [];

            if (status) {
                conditions.push(`status = $${params.length + 1}`);
                params.push(status);
            }

            if (userId) {
                conditions.push(`user_id = $${params.length + 1}`);
                params.push(userId);
            }

            if (conditions.length > 0) {
                query += ' WHERE ' + conditions.join(' AND ');
            }

            query += ` ORDER BY ${orderBy} ${order} LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
            params.push(limit, offset);

            const result = await pool.query(query, params);
            return result.rows;
        } catch (error) {
            console.error('Error finding all meetings:', error);
            throw error;
        }
    }

    /**
     * Update meeting status
     */
    static async updateStatus(meetId, status) {
        try {
            const updates = { status };
            if (status === 'ended') {
                updates.ended_at = new Date().toISOString();
            }

            const result = await pool.query(
                `UPDATE meetings 
         SET status = $2, ended_at = $3, updated_at = CURRENT_TIMESTAMP
         WHERE meet_id = $1
         RETURNING *`,
                [meetId, status, status === 'ended' ? new Date().toISOString() : null]
            );
            return result.rows[0];
        } catch (error) {
            console.error('Error updating meeting status:', error);
            throw error;
        }
    }

    /**
     * Update meeting title
     */
    static async updateTitle(meetId, title) {
        try {
            const result = await pool.query(
                `UPDATE meetings 
         SET title = $2, updated_at = CURRENT_TIMESTAMP
         WHERE meet_id = $1
         RETURNING *`,
                [meetId, title]
            );
            return result.rows[0] || null;
        } catch (error) {
            console.error('Error updating meeting title:', error);
            throw error;
        }
    }

    /**
     * Save analysis results
     */
    static async saveAnalysis(meetId, analysis) {
        try {
            const result = await pool.query(
                `UPDATE meetings 
         SET analysis = $2, updated_at = CURRENT_TIMESTAMP
         WHERE meet_id = $1
         RETURNING *`,
                [meetId, JSON.stringify(analysis)]
            );
            return result.rows[0];
        } catch (error) {
            console.error('Error saving analysis:', error);
            throw error;
        }
    }

    /**
     * Add participant to meeting
     */
    static async addParticipant(meetId, participant) {
        try {
            const result = await pool.query(
                `UPDATE meetings 
         SET participants = participants || $2::jsonb, updated_at = CURRENT_TIMESTAMP
         WHERE meet_id = $1
         RETURNING *`,
                [meetId, JSON.stringify([participant])]
            );
            return result.rows[0];
        } catch (error) {
            console.error('Error adding participant:', error);
            throw error;
        }
    }

    /**
     * Delete meeting and its transcripts
     */
    static async delete(meetId) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            // Delete transcripts first (foreign key constraint)
            await client.query('DELETE FROM transcripts WHERE meet_id = $1', [meetId]);

            // Delete meeting
            const result = await client.query('DELETE FROM meetings WHERE meet_id = $1', [meetId]);

            await client.query('COMMIT');
            return result.rowCount > 0;
        } catch (error) {
            await client.query('ROLLBACK');
            console.error('Error deleting meeting:', error);
            throw error;
        } finally {
            client.release();
        }
    }

    /**
     * Get meeting count
     */
    static async count(status = null, userId = null) {
        try {
            let query = 'SELECT COUNT(*) FROM meetings';
            const params = [];
            const conditions = [];

            if (status) {
                conditions.push(`status = $${params.length + 1}`);
                params.push(status);
            }

            if (userId) {
                conditions.push(`user_id = $${params.length + 1}`);
                params.push(userId);
            }

            if (conditions.length > 0) {
                query += ' WHERE ' + conditions.join(' AND ');
            }

            const result = await pool.query(query, params);
            return parseInt(result.rows[0].count);
        } catch (error) {
            console.error('Error counting meetings:', error);
            throw error;
        }
    }

    /**
     * Publish meeting - Generate share token and set is_published = true
     */
    static async publish(meetId) {
        try {
            // Generate unique share token
            const shareToken = this.generateShareToken();
            
            const result = await pool.query(
                `UPDATE meetings 
         SET is_published = TRUE, 
             share_token = $2, 
             published_at = CURRENT_TIMESTAMP,
             updated_at = CURRENT_TIMESTAMP
         WHERE meet_id = $1
         RETURNING *`,
                [meetId, shareToken]
            );
            return result.rows[0];
        } catch (error) {
            console.error('Error publishing meeting:', error);
            throw error;
        }
    }

    /**
     * Unpublish meeting - Set is_published = false
     */
    static async unpublish(meetId) {
        try {
            const result = await pool.query(
                `UPDATE meetings 
         SET is_published = FALSE,
             updated_at = CURRENT_TIMESTAMP
         WHERE meet_id = $1
         RETURNING *`,
                [meetId]
            );
            return result.rows[0];
        } catch (error) {
            console.error('Error unpublishing meeting:', error);
            throw error;
        }
    }

    /**
     * Find meeting by share token (for public access)
     */
    static async findByShareToken(shareToken) {
        try {
            const result = await pool.query(
                'SELECT * FROM meetings WHERE share_token = $1 AND is_published = TRUE',
                [shareToken]
            );
            return result.rows[0] || null;
        } catch (error) {
            console.error('Error finding meeting by share token:', error);
            throw error;
        }
    }

    /**
     * Generate unique share token
     */
    static generateShareToken() {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        let token = '';
        for (let i = 0; i < 32; i++) {
            token += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return token;
    }

    /**
     * Get all published meetings (public)
     */
    static async findAllPublished(options = {}) {
        try {
            const { limit = 50, offset = 0, orderBy = 'published_at', order = 'DESC' } = options;

            const query = `
                SELECT id, meet_id, title, platform, started_at, ended_at, 
                       participants, status, share_token, published_at, created_at
                FROM meetings 
                WHERE is_published = TRUE
                ORDER BY ${orderBy} ${order} 
                LIMIT $1 OFFSET $2
            `;

            const result = await pool.query(query, [limit, offset]);
            return result.rows;
        } catch (error) {
            console.error('Error finding published meetings:', error);
            throw error;
        }
    }
}

export default Meeting;
