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

  // Approve payment - upgrade user to premium (1 month)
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

      // Approve and upgrade to premium for 1 month
      const updatedUser = await User.approvePayment(userId);

      // Update payment record status
      const payments = await Payment.findByUserId(userId);
      const pendingPayment = payments.find(p => p.status === 'pending_approval');
      if (pendingPayment) {
        await Payment.updateStatus(pendingPayment.stripe_payment_intent_id, 'succeeded');
      }

      const expiresAt = updatedUser.premium_expires_at
        ? new Date(updatedUser.premium_expires_at).toLocaleDateString('vi-VN')
        : null;

      console.log(`✅ Admin approved premium for user ${userId} (${user.email}), expires ${expiresAt}`);

      res.json({
        message: `Đã duyệt Premium cho ${user.email}. Hết hạn: ${expiresAt}.`,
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

      const updatedUser = await User.rejectPayment(userId);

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

  // Admin: manually set / revoke premium for any user
  static async setUserPremium(req, res) {
    try {
      const { userId } = req.params;
      const { isPremium, months = 1 } = req.body;

      if (typeof isPremium !== 'boolean') {
        return res.status(400).json({ error: 'isPremium phải là true hoặc false' });
      }

      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({ error: 'Không tìm thấy người dùng' });
      }

      const updatedUser = await User.setPremium(userId, isPremium ? months : 0);

      const action = isPremium ? `cấp Premium (${months} tháng)` : 'thu hồi Premium';
      console.log(`👑 Admin ${req.user.email} ${action} cho user ${userId} (${user.email})`);

      res.json({
        message: isPremium
          ? `Đã cấp Premium ${months} tháng cho ${user.email}.`
          : `Đã thu hồi Premium của ${user.email}.`,
        user: updatedUser
      });
    } catch (error) {
      console.error('Set user premium error:', error);
      res.status(500).json({ error: 'Lỗi cập nhật Premium' });
    }
  }

  // Update user role (admin <-> user)
  static async updateUserRole(req, res) {
    try {
      const { userId } = req.params;
      const { role } = req.body;

      const VALID_ROLES = ['admin', 'user'];
      if (!role || !VALID_ROLES.includes(role)) {
        return res.status(400).json({ error: `Role không hợp lệ. Chỉ chấp nhận: ${VALID_ROLES.join(', ')}` });
      }

      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({ error: 'Không tìm thấy người dùng' });
      }

      if (req.user.id === parseInt(userId)) {
        return res.status(400).json({ error: 'Không thể thay đổi role của chính mình' });
      }

      if (user.role === role) {
        return res.status(400).json({ error: `Người dùng đã có role "${role}"` });
      }

      const updatedUser = await User.updateRole(userId, role);

      console.log(`🔄 Admin ${req.user.email} changed role of user ${userId} (${user.email}) from "${user.role}" to "${role}"`);

      res.json({
        message: `Đã thay đổi role của ${user.email} từ "${user.role}" thành "${role}".`,
        user: updatedUser
      });
    } catch (error) {
      console.error('Update user role error:', error);
      res.status(500).json({ error: 'Lỗi cập nhật role' });
    }
  }

  // ── Session Pack Management ───────────────────────────────────────────────

  static async getPendingPacks(req, res) {
    try {
      const payments = await Payment.findPendingPacks();
      res.json({ payments });
    } catch (error) {
      console.error('Get pending packs error:', error);
      res.status(500).json({ error: 'Lỗi lấy danh sách gói lượt chờ duyệt' });
    }
  }

  static async approvePackPayment(req, res) {
    try {
      const { paymentId } = req.params;

      const payment = await Payment.findById(paymentId);
      if (!payment) {
        return res.status(404).json({ error: 'Không tìm thấy yêu cầu thanh toán' });
      }
      if (payment.status !== 'pending_pack') {
        return res.status(400).json({ error: 'Yêu cầu này không ở trạng thái chờ duyệt' });
      }

      // Lấy số lượt từ sessions_requested (custom pack)
      const sessions = payment.sessions_requested;
      if (!sessions || sessions <= 0) {
        return res.status(400).json({ error: 'Số lượt không hợp lệ' });
      }

      // Credit sessions to user
      const updatedUser = await User.addSessionCount(payment.user_id, sessions);

      // Mark payment as succeeded
      await Payment.updateStatus(payment.stripe_payment_intent_id, 'succeeded');

      console.log(`✅ Admin approved custom pack for user ${payment.user_id} (+${sessions} sessions)`);

      res.json({
        message: `Đã duyệt và cộng ${sessions} lượt cho tài khoản.`,
        user: updatedUser,
      });
    } catch (error) {
      console.error('Approve pack payment error:', error);
      res.status(500).json({ error: 'Lỗi duyệt gói lượt' });
    }
  }

  static async rejectPackPayment(req, res) {
    try {
      const { paymentId } = req.params;

      const payment = await Payment.findById(paymentId);
      if (!payment) {
        return res.status(404).json({ error: 'Không tìm thấy yêu cầu thanh toán' });
      }
      if (payment.status !== 'pending_pack') {
        return res.status(400).json({ error: 'Yêu cầu này không ở trạng thái chờ duyệt' });
      }

      await Payment.updateStatus(payment.stripe_payment_intent_id, 'rejected');

      console.log(`❌ Admin rejected pack for user ${payment.user_id}`);

      res.json({ message: 'Đã từ chối yêu cầu mua lượt.' });
    } catch (error) {
      console.error('Reject pack payment error:', error);
      res.status(500).json({ error: 'Lỗi từ chối gói lượt' });
    }
  }
}

export default AdminController;
