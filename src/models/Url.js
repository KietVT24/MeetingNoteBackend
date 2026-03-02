// src/models/Url.js
import { pool } from '../config/database.js';

class Url {
    /**
     * Get all active URLs
     */
    static async findAll(nameServer = null) {
        try {
            let query = 'SELECT id, url, name_server, created_at, updated_at, is_active FROM urls WHERE is_active = TRUE';
            const params = [];

            if (nameServer) {
                query += ' AND name_server = $1';
                params.push(nameServer);
            }

            query += ' ORDER BY created_at DESC';

            const result = await pool.query(query, params);
            return result.rows;
        } catch (error) {
            console.error('Error getting URLs from database:', error);
            return [];
        }
    }

    /**
     * Get only URL strings
     */
    static async findAllStrings(nameServer = null) {
        const rows = await this.findAll(nameServer);
        return rows.map(row => row.url);
    }

    /**
     * Add or reactivate URL
     */
    static async create(url, nameServer = null) {
        try {
            const result = await pool.query(
                `INSERT INTO urls (url, name_server, is_active, created_at, updated_at)
         VALUES ($1, $2, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
         ON CONFLICT (url)
         DO UPDATE SET is_active = TRUE, name_server = COALESCE($2, urls.name_server), updated_at = CURRENT_TIMESTAMP
         RETURNING id, url, name_server, created_at, updated_at, is_active`,
                [url, nameServer]
            );
            return result.rows.length > 0 ? result.rows[0] : null;
        } catch (error) {
            console.error('Error adding URL to database:', error);
            return null;
        }
    }

    /**
     * Update name_server for URL
     */
    static async updateNameServer(url, nameServer) {
        try {
            const result = await pool.query(
                `UPDATE urls SET name_server = $2, updated_at = CURRENT_TIMESTAMP
         WHERE url = $1
         RETURNING id, url, name_server, created_at, updated_at, is_active`,
                [url, nameServer]
            );
            return result.rows.length > 0 ? result.rows[0] : null;
        } catch (error) {
            console.error('Error updating URL name_server:', error);
            return null;
        }
    }

    /**
     * Update URL by ID
     */
    static async updateById(id, updates) {
        try {
            const { url, nameServer, isActive } = updates;
            const result = await pool.query(
                `UPDATE urls SET 
          url = COALESCE($2, url),
          name_server = COALESCE($3, name_server),
          is_active = COALESCE($4, is_active),
          updated_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING id, url, name_server, created_at, updated_at, is_active`,
                [id, url, nameServer, isActive]
            );
            return result.rows.length > 0 ? result.rows[0] : null;
        } catch (error) {
            console.error('Error updating URL by ID:', error);
            return null;
        }
    }

    /**
     * Hard delete by URL
     */
    static async deleteByUrl(url) {
        try {
            const result = await pool.query('DELETE FROM urls WHERE url = $1', [url]);
            return result.rowCount > 0;
        } catch (error) {
            console.error('Error deleting URL from database:', error);
            return false;
        }
    }

    /**
     * Delete by ID
     */
    static async deleteById(id) {
        try {
            const result = await pool.query('DELETE FROM urls WHERE id = $1', [id]);
            return result.rowCount > 0;
        } catch (error) {
            console.error('Error deleting URL by ID:', error);
            return false;
        }
    }

    /**
     * Count active URLs
     */
    static async count(nameServer = null) {
        try {
            let query = 'SELECT COUNT(*) FROM urls WHERE is_active = TRUE';
            const params = [];

            if (nameServer) {
                query += ' AND name_server = $1';
                params.push(nameServer);
            }

            const result = await pool.query(query, params);
            return parseInt(result.rows[0].count);
        } catch (error) {
            console.error('Error counting URLs:', error);
            return 0;
        }
    }

    /**
     * Get unique name servers
     */
    static async getNameServers() {
        try {
            const result = await pool.query(
                `SELECT DISTINCT name_server FROM urls 
         WHERE name_server IS NOT NULL AND is_active = TRUE
         ORDER BY name_server`
            );
            return result.rows.map(row => row.name_server);
        } catch (error) {
            console.error('Error getting name servers:', error);
            return [];
        }
    }
}

export default Url;
