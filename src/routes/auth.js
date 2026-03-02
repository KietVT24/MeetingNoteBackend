// src/routes/auth.js
import { Router } from 'express';
import AuthController from '../controllers/AuthController.js';
import { authenticate } from '../middlewares/auth.js';

const router = Router();

// Public routes
router.post('/register', AuthController.register);
router.post('/login', AuthController.login);

// Protected routes
router.get('/profile', authenticate, AuthController.getProfile);

export default router;
