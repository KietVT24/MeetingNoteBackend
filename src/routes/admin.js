// src/routes/admin.js
import { Router } from 'express';
import AdminController from '../controllers/AdminController.js';
import { authenticate, requireAdmin } from '../middlewares/auth.js';

const router = Router();

// All admin routes require authentication + admin role
router.use(authenticate, requireAdmin);

// User management
router.get('/users', AdminController.getAllUsers);

// Payment approval
router.get('/pending-payments', AdminController.getPendingPayments);
router.post('/approve-payment/:userId', AdminController.approvePayment);
router.post('/reject-payment/:userId', AdminController.rejectPayment);

// Role management
router.put('/update-role/:userId', AdminController.updateUserRole);

// Premium management (manual toggle)
router.post('/set-premium/:userId', AdminController.setUserPremium);

// Session pack management
router.get('/pending-packs', AdminController.getPendingPacks);
router.post('/approve-pack/:paymentId', AdminController.approvePackPayment);
router.post('/reject-pack/:paymentId', AdminController.rejectPackPayment);

export default router;
