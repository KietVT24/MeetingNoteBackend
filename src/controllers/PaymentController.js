// src/controllers/PaymentController.js
import Stripe from 'stripe';
import User from '../models/User.js';
import Payment from '../models/Payment.js';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || 'sk_test_mock');

class PaymentController {
  // Create payment intent for premium upgrade
  static async createPaymentIntent(req, res) {
    try {
      const { amount = 99000 } = req.body; // Default 99,000 VND (mock)
      const userId = req.userId;

      // Create payment intent
      const paymentIntent = await stripe.paymentIntents.create({
        amount: amount, // Amount in smallest currency unit
        currency: 'vnd',
        metadata: {
          userId: userId.toString()
        }
      });

      // Save payment record
      await Payment.create({
        userId,
        amount,
        currency: 'vnd',
        stripePaymentIntentId: paymentIntent.id,
        status: 'pending'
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

    // Handle the event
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
      
      // Update payment status
      await Payment.updateStatus(paymentIntent.id, 'succeeded');

      // Upgrade user to premium
      await User.upgradeToPremium(
        userId,
        paymentIntent.customer,
        paymentIntent.id
      );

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

      // Create mock payment record
      const payment = await Payment.create({
        userId,
        amount: 99000,
        currency: 'vnd',
        stripePaymentIntentId: `mock_${Date.now()}`,
        status: 'succeeded'
      });

      // Upgrade user to premium
      await User.upgradeToPremium(userId, 'mock_customer', payment.stripe_payment_intent_id);

      res.json({
        message: 'Mock payment thành công! Tài khoản đã được nâng cấp lên Premium.',
        payment
      });
    } catch (error) {
      console.error('Mock payment error:', error);
      res.status(500).json({ error: 'Lỗi mock payment' });
    }
  }

  // Submit payment (user clicked "Tôi đã chuyển khoản xong")
  // Creates pending payment and sets user to pending_approval status
  static async submitPayment(req, res) {
    try {
      const userId = req.userId;

      // Check if user already has pending payment
      const user = await User.findById(userId);
      if (user.payment_status === 'pending_approval') {
        return res.status(400).json({ 
          error: 'Bạn đã gửi yêu cầu thanh toán rồi. Vui lòng chờ admin xác nhận.',
          paymentStatus: 'pending_approval'
        });
      }

      if (user.is_premium) {
        return res.status(400).json({ 
          error: 'Bạn đã là thành viên Premium.',
          paymentStatus: 'approved'
        });
      }

      // Create payment record with pending status
      const payment = await Payment.create({
        userId,
        amount: 49000,
        currency: 'vnd',
        stripePaymentIntentId: `transfer_${Date.now()}`,
        status: 'pending_approval'
      });

      // Set user payment status to pending
      await User.submitPayment(userId);

      res.json({
        message: 'Yêu cầu thanh toán đã được gửi! Vui lòng chờ admin xác nhận.',
        payment,
        paymentStatus: 'pending_approval'
      });
    } catch (error) {
      console.error('Submit payment error:', error);
      res.status(500).json({ error: 'Lỗi gửi yêu cầu thanh toán' });
    }
  }
}

export default PaymentController;
