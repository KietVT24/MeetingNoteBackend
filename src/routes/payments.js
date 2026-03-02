// src/routes/payments.js
import { Router } from 'express';
import PaymentController from '../controllers/PaymentController.js';
import { authenticate } from '../middlewares/auth.js';
import express from 'express';

const router = Router();

// Protected routes
router.post('/create-payment-intent', authenticate, PaymentController.createPaymentIntent);
router.get('/history', authenticate, PaymentController.getPaymentHistory);
router.post('/mock-payment', authenticate, PaymentController.mockPayment);
router.post('/submit-payment', authenticate, PaymentController.submitPayment);

// Webhook (raw body needed for Stripe signature verification)
router.post('/webhook', express.raw({ type: 'application/json' }), PaymentController.handleWebhook);

export default router;
