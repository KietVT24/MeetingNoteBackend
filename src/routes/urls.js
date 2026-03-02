// src/routes/urls.js
import { Router } from 'express';
import UrlController from '../controllers/UrlController.js';

const router = Router();

// Save URL via query params (GET for backward compatibility)
router.get('/', UrlController.saveUrl);

// Create URL
router.post('/', UrlController.createUrl);

// List all URLs
router.get('/list', UrlController.listUrls);

// Get name servers
router.get('/name-servers', UrlController.getNameServers);

// Health check
router.post('/health-check', UrlController.healthCheck);

// Update URL
router.put('/:id', UrlController.updateUrl);
router.patch('/:id', UrlController.updateUrl);

// Delete URL
router.delete('/:id', UrlController.deleteUrl);

export default router;
