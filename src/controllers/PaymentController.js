// src/controllers/PaymentController.js
import Stripe from 'stripe';
import User from '../models/User.js';
import Payment from '../models/Payment.js';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || 'sk_test_mock');

const PRICE_PER_SESSION = 5000; // VND per session

class PaymentController {
  // Create payment intent for premium upgrade
  static async createPaymentIntent(req, res) {
    try {
      const { amount = 49000 } = req.body;
      const userId = req.userId;

      const paymentIntent = await stripe.paymentIntents.create({
        amount: amount,
        currency: 'vnd',
        metadata: { userId: userId.toString() }
      });

      await Payment.create({
        userId,
        amount,
        currency: 'vnd',
        stripePaymentIntentId: paymentIntent.id,
        status: 'pending',
        packageType: 'premium',
      });

      res.json({
        clientSecret: paymentIntent.client_secret,
        paymentIntentId: paymentIntent.id
      });
    } catch (error) {
      console.error('Create payment intent error:', error);
      res.status(500).json({ error: 'Lỗi tạo thanh toán' });
    }
  }

  // Webhook to handle Stripe events
  static async handleWebhook(req, res) {
    const sig = req.headers['stripe-signature'];
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    let event;

    try {
      event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
    } catch (err) {
      console.error('Webhook signature verification failed:', err.message);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    switch (event.type) {
      case 'payment_intent.succeeded':
        const paymentIntent = event.data.object;
        await PaymentController.handlePaymentSuccess(paymentIntent);
        break;
      case 'payment_intent.payment_failed':
        const failedPayment = event.data.object;
        await Payment.updateStatus(failedPayment.id, 'failed');
        break;
      default:
        console.log(`Unhandled event type ${event.type}`);
    }

    res.json({ received: true });
  }

  static async handlePaymentSuccess(paymentIntent) {
    try {
      const userId = parseInt(paymentIntent.metadata.userId);
      await Payment.updateStatus(paymentIntent.id, 'succeeded');
      await User.upgradeToPremium(userId, paymentIntent.customer, paymentIntent.id);
      console.log(`✅ User ${userId} upgraded to premium`);
    } catch (error) {
      console.error('Handle payment success error:', error);
    }
  }

  // Get payment history
  static async getPaymentHistory(req, res) {
    try {
      const userId = req.userId;
      const payments = await Payment.findByUserId(userId);
      res.json({ payments });
    } catch (error) {
      console.error('Get payment history error:', error);
      res.status(500).json({ error: 'Lỗi lấy lịch sử thanh toán' });
    }
  }

  // Mock payment for testing (bypass Stripe)
  static async mockPayment(req, res) {
    try {
      const userId = req.userId;

      const payment = await Payment.create({
        userId,
        amount: 49000,
        currency: 'vnd',
        stripePaymentIntentId: `mock_${Date.now()}`,
        status: 'succeeded',
        packageType: 'premium',
      });

      await User.setPremium(userId, 1);

      res.json({
        message: 'Mock payment thành công! Tài khoản đã được nâng cấp lên Premium 1 tháng.',
        payment
      });
    } catch (error) {
      console.error('Mock payment error:', error);
      res.status(500).json({ error: 'Lỗi mock payment' });
    }
  }

  // Submit payment — packageType: 'premium' | 'custom_pack'
  static async submitPayment(req, res) {
    try {
      const userId = req.userId;
      const { packageType = 'custom_pack', sessions } = req.body;

      // ── Premium ──────────────────────────────────────────────────────────
      if (packageType === 'premium') {
        const user = await User.findById(userId);

        if (user.payment_status === 'pending_approval') {
          return res.status(400).json({
            error: 'Bạn đã gửi yêu cầu nâng cấp Premium rồi. Vui lòng chờ admin xác nhận.',
            paymentStatus: 'pending_approval'
          });
        }
        if (user.is_premium) {
          return res.status(400).json({
            error: 'Bạn đã là thành viên Premium.',
            paymentStatus: 'approved'
          });
        }

        const payment = await Payment.create({
          userId,
          amount: 49000,
          currency: 'vnd',
          stripePaymentIntentId: `transfer_premium_${Date.now()}`,
          status: 'pending_approval',
          packageType: 'premium',
          sessionsRequested: null,
        });

        await User.submitPayment(userId);

        return res.json({
          message: 'Yêu cầu nâng cấp Premium đã được gửi! Vui lòng chờ admin xác nhận.',
          payment,
          paymentStatus: 'pending_approval'
        });
      }

      // ── Custom Session Pack ───────────────────────────────────────────────
      const sessionCount = parseInt(sessions);
      if (!sessionCount || sessionCount < 1 || sessionCount > 500) {
        return res.status(400).json({ error: 'Số lượt phải từ 1 đến 500' });
      }

      const amount = sessionCount * PRICE_PER_SESSION;

      const payment = await Payment.create({
        userId,
        amount,
        currency: 'vnd',
        stripePaymentIntentId: `pack_custom_${Date.now()}`,
        status: 'pending_pack',
        packageType: 'custom_pack',
        sessionsRequested: sessionCount,
      });

      return res.json({
        message: `Yêu cầu mua ${sessionCount} lượt (${amount.toLocaleString('vi-VN')} VND) đã được gửi! Vui lòng chờ admin xác nhận.`,
        payment,
        paymentStatus: 'pending_pack'
      });

    } catch (error) {
      console.error('Submit payment error:', error);
      res.status(500).json({ error: 'Lỗi gửi yêu cầu thanh toán' });
    }
  }
}

export default PaymentController;
