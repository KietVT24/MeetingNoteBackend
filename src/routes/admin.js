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

export default router;
