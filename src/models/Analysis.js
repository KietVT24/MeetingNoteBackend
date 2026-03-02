// src/models/Analysis.js
import { pool } from '../config/database.js';

class Analysis {
    /**
     * Create a new analysis record
     */
    static async create({
        meetId,
        analysisType = 'meeting_summary',
        summary,
        highlights = [],
        todos = [],
        rawInput,
        inputSegments = [],
        locale = 'vi',
        model,
        tokensUsed,
        processingTimeMs,
        metadata = {}
    }) {
        try {
            const result = await pool.query(
                `INSERT INTO analyses (
                    meet_id, analysis_type, summary, highlights, todos,
                    raw_input, input_segments, locale, model,
                    tokens_used, processing_time_ms, metadata
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
                RETURNING *`,
                [
                    meetId,
                    analysisType,
                    summary,
                    JSON.stringify(highlights),
                    JSON.stringify(todos),
                    rawInput,
                    JSON.stringify(inputSegments),
                    locale,
                    model,
                    tokensUsed,
                    processingTimeMs,
                    JSON.stringify(metadata)
                ]
            );
            return result.rows[0];
        } catch (error) {
            console.error('Error creating analysis:', error);
            throw error;
        }
    }

    /**
     * Find analysis by ID
     */
    static async findById(id) {
        try {
            const result = await pool.query(
                'SELECT * FROM analyses WHERE id = $1',
                [id]
            );
            return result.rows[0] || null;
        } catch (error) {
            console.error('Error finding analysis:', error);
            throw error;
        }
    }

    /**
     * Find analyses by meeting ID
     */
    static async findByMeetId(meetId, options = {}) {
        try {
            const { limit = 50, offset = 0, orderBy = 'created_at', order = 'DESC' } = options;

            const result = await pool.query(
                `SELECT * FROM analyses 
                 WHERE meet_id = $1 
                 ORDER BY ${orderBy} ${order}
                 LIMIT $2 OFFSET $3`,
                [meetId, limit, offset]
            );
            return result.rows;
        } catch (error) {
            console.error('Error finding analyses by meet_id:', error);
            throw error;
        }
    }

    /**
     * Get latest analysis for a meeting
     */
    static async findLatestByMeetId(meetId) {
        try {
            const result = await pool.query(
                `SELECT * FROM analyses 
                 WHERE meet_id = $1 
                 ORDER BY created_at DESC 
                 LIMIT 1`,
                [meetId]
            );
            return result.rows[0] || null;
        } catch (error) {
            console.error('Error finding latest analysis:', error);
            throw error;
        }
    }

    /**
     * Update chat history for an analysis
     */
    static async addChatMessage(analysisId, role, content) {
        try {
            const result = await pool.query(
                `UPDATE analyses 
                 SET chat_history = chat_history || $2::jsonb,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE id = $1
                 RETURNING *`,
                [
                    analysisId,
                    JSON.stringify([{ role, content, timestamp: new Date().toISOString() }])
                ]
            );
            return result.rows[0];
        } catch (error) {
            console.error('Error adding chat message:', error);
            throw error;
        }
    }

    /**
     * Get all analyses with pagination
     */
    static async findAll(options = {}) {
        try {
            const { limit = 50, offset = 0, orderBy = 'created_at', order = 'DESC' } = options;

            const result = await pool.query(
                `SELECT * FROM analyses 
                 ORDER BY ${orderBy} ${order}
                 LIMIT $1 OFFSET $2`,
                [limit, offset]
            );
            return result.rows;
        } catch (error) {
            console.error('Error finding all analyses:', error);
            throw error;
        }
    }

    /**
     * Delete analysis by ID
     */
    static async delete(id) {
        try {
            const result = await pool.query(
                'DELETE FROM analyses WHERE id = $1',
                [id]
            );
            return result.rowCount > 0;
        } catch (error) {
            console.error('Error deleting analysis:', error);
            throw error;
        }
    }

    /**
     * Delete all analyses for a meeting
     */
    static async deleteByMeetId(meetId) {
        try {
            const result = await pool.query(
                'DELETE FROM analyses WHERE meet_id = $1',
                [meetId]
            );
            return result.rowCount;
        } catch (error) {
            console.error('Error deleting analyses by meet_id:', error);
            throw error;
        }
    }

    /**
     * Count analyses
     */
    static async count(meetId = null) {
        try {
            let query = 'SELECT COUNT(*) FROM analyses';
            const params = [];

            if (meetId) {
                query += ' WHERE meet_id = $1';
                params.push(meetId);
            }

            const result = await pool.query(query, params);
            return parseInt(result.rows[0].count);
        } catch (error) {
            console.error('Error counting analyses:', error);
            throw error;
        }
    }

    /**
     * Get statistics for analyses
     */
    static async getStats(meetId = null) {
        try {
            let query = `
                SELECT 
                    COUNT(*) as total,
                    SUM(tokens_used) as total_tokens,
                    AVG(processing_time_ms) as avg_processing_time,
                    MIN(created_at) as first_analysis,
                    MAX(created_at) as last_analysis
                FROM analyses
            `;
            const params = [];

            if (meetId) {
                query += ' WHERE meet_id = $1';
                params.push(meetId);
            }

            const result = await pool.query(query, params);
            return result.rows[0];
        } catch (error) {
            console.error('Error getting analysis stats:', error);
            throw error;
        }
    }
}

export default Analysis;
