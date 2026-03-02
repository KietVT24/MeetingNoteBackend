// src/controllers/UrlController.js
import UrlService from '../services/UrlService.js';
import Url from '../models/Url.js';

class UrlController {
    /**
     * GET /api/urls - Save URL via query params
     */
    static async saveUrl(req, res) {
        try {
            const { url, name_server } = req.query;

            if (!url) {
                return res.status(400).json({
                    error: 'URL parameter is required',
                    example: 'GET /api/urls?url=https://example.com&name_server=backend-1'
                });
            }

            if (!UrlService.isValidUrl(url)) {
                return res.status(400).json({
                    error: 'Invalid URL format',
                    provided: url
                });
            }

            const result = await UrlService.addUrl(url, name_server || null);
            const totalUrls = await UrlService.getCount();

            if (result) {
                res.json({
                    message: 'URL saved successfully',
                    data: result,
                    totalUrls
                });
            } else {
                res.status(500).json({
                    error: 'Failed to save URL',
                    url
                });
            }
        } catch (error) {
            console.error('Error in GET /api/urls:', error);
            res.status(500).json({
                error: 'Internal server error',
                message: error.message
            });
        }
    }

    /**
     * POST /api/urls - Create URL
     */
    static async createUrl(req, res) {
        try {
            const { url, name_server } = req.body;

            if (!url) {
                return res.status(400).json({
                    error: 'URL is required',
                    example: { url: 'https://example.com', name_server: 'backend-1' }
                });
            }

            if (!UrlService.isValidUrl(url)) {
                return res.status(400).json({
                    error: 'Invalid URL format',
                    provided: url
                });
            }

            const result = await UrlService.addUrl(url, name_server || null);
            const totalUrls = await UrlService.getCount();

            if (result) {
                res.status(201).json({
                    message: 'URL created successfully',
                    data: result,
                    totalUrls
                });
            } else {
                res.status(500).json({ error: 'Failed to create URL' });
            }
        } catch (error) {
            console.error('Error in POST /api/urls:', error);
            res.status(500).json({
                error: 'Internal server error',
                message: error.message
            });
        }
    }

    /**
     * PUT/PATCH /api/urls/:id - Update URL
     */
    static async updateUrl(req, res) {
        try {
            const { id } = req.params;
            const { url, name_server, is_active } = req.body;

            if (url && !UrlService.isValidUrl(url)) {
                return res.status(400).json({
                    error: 'Invalid URL format',
                    provided: url
                });
            }

            const result = await Url.updateById(parseInt(id), {
                url: url || undefined,
                nameServer: name_server !== undefined ? name_server : undefined,
                isActive: is_active !== undefined ? is_active : undefined
            });

            if (result) {
                res.json({
                    message: 'URL updated successfully',
                    data: result
                });
            } else {
                res.status(404).json({
                    error: 'URL not found',
                    id
                });
            }
        } catch (error) {
            console.error('Error in PUT/PATCH /api/urls/:id:', error);
            res.status(500).json({
                error: 'Internal server error',
                message: error.message
            });
        }
    }

    /**
     * DELETE /api/urls/:id - Delete URL
     */
    static async deleteUrl(req, res) {
        try {
            const { id } = req.params;
            const success = await UrlService.deleteUrl(parseInt(id));

            if (success) {
                res.json({
                    message: 'URL deleted successfully',
                    id
                });
            } else {
                res.status(404).json({
                    error: 'URL not found',
                    id
                });
            }
        } catch (error) {
            console.error('Error in DELETE /api/urls/:id:', error);
            res.status(500).json({
                error: 'Internal server error',
                message: error.message
            });
        }
    }

    /**
     * GET /api/urls/list - List all URLs
     */
    static async listUrls(req, res) {
        try {
            const { name_server, health_check } = req.query;

            let summary = null;
            if (health_check === 'true') {
                summary = await UrlService.healthSweep(name_server || null);
            }

            const urls = await UrlService.getUrls(name_server || null);
            const count = await UrlService.getCount(name_server || null);
            const nameServers = await UrlService.getNameServers();

            res.json({
                message: health_check === 'true' ? 'List refreshed after health sweep' : 'URLs retrieved successfully',
                ...(summary && { healthCheck: summary }),
                data: urls,
                count,
                nameServers,
                filter: {
                    name_server: name_server || null
                }
            });
        } catch (error) {
            console.error('Error in GET /api/urls/list:', error);
            res.status(500).json({ error: 'Internal server error', message: error.message });
        }
    }

    /**
     * POST /api/urls/health-check - Manual health check
     */
    static async healthCheck(req, res) {
        try {
            const { name_server } = req.body || {};
            const summary = await UrlService.healthSweep(name_server || null);
            res.json({ message: 'Health check completed', ...summary });
        } catch (error) {
            console.error('Error in POST /api/urls/health-check:', error);
            res.status(500).json({ error: 'Internal server error', message: error.message });
        }
    }

    /**
     * GET /api/urls/name-servers - Get unique name servers
     */
    static async getNameServers(req, res) {
        try {
            const nameServers = await UrlService.getNameServers();
            res.json({
                message: 'Name servers retrieved successfully',
                data: nameServers,
                count: nameServers.length
            });
        } catch (error) {
            console.error('Error in GET /api/urls/name-servers:', error);
            res.status(500).json({ error: 'Internal server error', message: error.message });
        }
    }
}

export default UrlController;
