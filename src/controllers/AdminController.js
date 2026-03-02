// src/controllers/AdminController.js
import User from '../models/User.js';
import Payment from '../models/Payment.js';

class AdminController {
  // Get all users
  static async getAllUsers(req, res) {
    try {
      const users = await User.findAll();
      res.json({ users });
    } catch (error) {
      console.error('Get all users error:', error);
      res.status(500).json({ error: 'Lỗi lấy danh sách người dùng' });
    }
  }

  // Get users with pending payments
  static async getPendingPayments(req, res) {
    try {
      const users = await User.findPendingPayments();
      res.json({ users });
    } catch (error) {
      console.error('Get pending payments error:', error);
      res.status(500).json({ error: 'Lỗi lấy danh sách chờ duyệt' });
    }
  }

  // Approve payment - upgrade user to premium
  static async approvePayment(req, res) {
    try {
      const { userId } = req.params;
      
      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({ error: 'Không tìm thấy người dùng' });
      }

      if (user.payment_status !== 'pending_approval') {
        return res.status(400).json({ error: 'Người dùng không có yêu cầu thanh toán đang chờ' });
      }

      // Approve and upgrade to premium
      const updatedUser = await User.approvePayment(userId);

      // Update payment record status
      const payments = await Payment.findByUserId(userId);
      const pendingPayment = payments.find(p => p.status === 'pending_approval');
      if (pendingPayment) {
        await Payment.updateStatus(pendingPayment.stripe_payment_intent_id, 'succeeded');
      }

      console.log(`✅ Admin approved payment for user ${userId} (${user.email})`);

      res.json({
        message: `Đã duyệt thanh toán cho ${user.email}. Tài khoản đã được nâng cấp Premium.`,
        user: updatedUser
      });
    } catch (error) {
      console.error('Approve payment error:', error);
      res.status(500).json({ error: 'Lỗi duyệt thanh toán' });
    }
  }

  // Reject payment
  static async rejectPayment(req, res) {
    try {
      const { userId } = req.params;
      
      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({ error: 'Không tìm thấy người dùng' });
      }

      if (user.payment_status !== 'pending_approval') {
        return res.status(400).json({ error: 'Người dùng không có yêu cầu thanh toán đang chờ' });
      }

      // Reject payment
      const updatedUser = await User.rejectPayment(userId);

      // Update payment record status
      const payments = await Payment.findByUserId(userId);
      const pendingPayment = payments.find(p => p.status === 'pending_approval');
      if (pendingPayment) {
        await Payment.updateStatus(pendingPayment.stripe_payment_intent_id, 'rejected');
      }

      console.log(`❌ Admin rejected payment for user ${userId} (${user.email})`);

      res.json({
        message: `Đã từ chối thanh toán cho ${user.email}.`,
        user: updatedUser
      });
    } catch (error) {
      console.error('Reject payment error:', error);
      res.status(500).json({ error: 'Lỗi từ chối thanh toán' });
    }
  }
}

export default AdminController;
