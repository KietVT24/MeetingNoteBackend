// src/models/Payment.js
import { pool } from '../config/database.js';

class Payment {
  // Fix out-of-sync sequence (call once after manual DB inserts or data imports)
  static async resetSequence() {
    await pool.query(`
      SELECT setval('payments_id_seq', COALESCE((SELECT MAX(id) FROM payments), 0) + 1, false)
    `);
  }

  static async create({ userId, amount, currency, stripePaymentIntentId, status, packageType = 'custom_pack', sessionsRequested = null }) {
    const query = `
      INSERT INTO payments (user_id, amount, currency, stripe_payment_intent_id, status, package_type, sessions_requested, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP)
      RETURNING *
    `;
    const result = await pool.query(query, [userId, amount, currency, stripePaymentIntentId, status, packageType, sessionsRequested]);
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

  static async findPendingPacks() {
    const query = `
      SELECT p.*, u.name AS user_name, u.email AS user_email
      FROM payments p
      JOIN users u ON p.user_id = u.id
      WHERE p.status = 'pending_pack'
      ORDER BY p.created_at DESC
    `;
    const result = await pool.query(query);
    return result.rows;
  }

  static async findById(id) {
    const query = 'SELECT * FROM payments WHERE id = $1';
    const result = await pool.query(query, [id]);
    return result.rows[0];
  }
}

export default Payment;
