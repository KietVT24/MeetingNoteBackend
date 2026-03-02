// src/models/User.js
import { pool } from '../config/database.js';

class User {
  static async create({ email, password, name }) {
    const query = `
      INSERT INTO users (email, password, name, trial_count, is_premium, role, created_at)
      VALUES ($1, $2, $3, 3, false, 'user', CURRENT_TIMESTAMP)
      RETURNING id, email, name, trial_count, is_premium, role, payment_status, created_at
    `;
    const result = await pool.query(query, [email, password, name]);
    return result.rows[0];
  }

  static async findByEmail(email) {
    const query = 'SELECT * FROM users WHERE email = $1';
    const result = await pool.query(query, [email]);
    return result.rows[0];
  }

  static async findById(id) {
    const query = 'SELECT id, email, name, trial_count, is_premium, role, payment_status, created_at FROM users WHERE id = $1';
    const result = await pool.query(query, [id]);
    return result.rows[0];
  }

  static async findAll() {
    const query = 'SELECT id, email, name, trial_count, is_premium, role, payment_status, created_at FROM users ORDER BY created_at DESC';
    const result = await pool.query(query);
    return result.rows;
  }

  static async findPendingPayments() {
    const query = `
      SELECT id, email, name, trial_count, is_premium, role, payment_status, created_at, updated_at
      FROM users 
      WHERE payment_status = 'pending_approval'
      ORDER BY updated_at DESC
    `;
    const result = await pool.query(query);
    return result.rows;
  }

  static async decrementTrialCount(userId) {
    const query = `
      UPDATE users 
      SET trial_count = GREATEST(trial_count - 1, 0), updated_at = CURRENT_TIMESTAMP
      WHERE id = $1 AND trial_count > 0
      RETURNING trial_count
    `;
    const result = await pool.query(query, [userId]);
    return result.rows[0];
  }

  static async upgradeToPremium(userId, stripeCustomerId, stripeSubscriptionId) {
    const query = `
      UPDATE users 
      SET is_premium = true, 
          stripe_customer_id = $2,
          stripe_subscription_id = $3,
          payment_status = 'approved',
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING id, email, name, is_premium, role, payment_status
    `;
    const result = await pool.query(query, [userId, stripeCustomerId, stripeSubscriptionId]);
    return result.rows[0];
  }

  static async submitPayment(userId) {
    const query = `
      UPDATE users 
      SET payment_status = 'pending_approval', updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING id, email, name, is_premium, role, payment_status
    `;
    const result = await pool.query(query, [userId]);
    return result.rows[0];
  }

  static async approvePayment(userId) {
    const query = `
      UPDATE users 
      SET is_premium = true, payment_status = 'approved', updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING id, email, name, is_premium, role, payment_status
    `;
    const result = await pool.query(query, [userId]);
    return result.rows[0];
  }

  static async rejectPayment(userId) {
    const query = `
      UPDATE users 
      SET payment_status = 'rejected', updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING id, email, name, is_premium, role, payment_status
    `;
    const result = await pool.query(query, [userId]);
    return result.rows[0];
  }

  static async canUseService(userId) {
    const user = await this.findById(userId);
    if (!user) return false;
    return user.is_premium || user.trial_count > 0;
  }
}

export default User;
