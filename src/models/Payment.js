// src/models/Payment.js
import { pool } from '../config/database.js';

class Payment {
  static async create({ userId, amount, currency, stripePaymentIntentId, status }) {
    const query = `
      INSERT INTO payments (user_id, amount, currency, stripe_payment_intent_id, status, created_at)
      VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
      RETURNING *
    `;
    const result = await pool.query(query, [userId, amount, currency, stripePaymentIntentId, status]);
    return result.rows[0];
  }

  static async updateStatus(stripePaymentIntentId, status) {
    const query = `
      UPDATE payments 
      SET status = $2, updated_at = CURRENT_TIMESTAMP
      WHERE stripe_payment_intent_id = $1
      RETURNING *
    `;
    const result = await pool.query(query, [stripePaymentIntentId, status]);
    return result.rows[0];
  }

  static async findByUserId(userId) {
    const query = 'SELECT * FROM payments WHERE user_id = $1 ORDER BY created_at DESC';
    const result = await pool.query(query, [userId]);
    return result.rows;
  }
}

export default Payment;
