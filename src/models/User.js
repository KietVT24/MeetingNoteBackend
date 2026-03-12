// src/models/User.js
import { pool } from '../config/database.js';

class User {
  static async create({ email, password, name }) {
    const query = `
      INSERT INTO users (email, password, name, session_count, is_premium, role, created_at)
      VALUES ($1, $2, $3, 3, false, 'user', CURRENT_TIMESTAMP)
      RETURNING id, email, name, session_count, is_premium, role, payment_status, premium_expires_at, created_at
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
    const query = `
      SELECT id, email, name, session_count, is_premium, role, payment_status, premium_expires_at, created_at
      FROM users WHERE id = $1
    `;
    const result = await pool.query(query, [id]);
    return result.rows[0];
  }

  static async findAll() {
    const query = `
      SELECT id, email, name, session_count, is_premium, role, payment_status, premium_expires_at, created_at
      FROM users ORDER BY created_at DESC
    `;
    const result = await pool.query(query);
    return result.rows;
  }

  static async findPendingPayments() {
    const query = `
      SELECT id, email, name, session_count, is_premium, role, payment_status, premium_expires_at, created_at, updated_at
      FROM users 
      WHERE payment_status = 'pending_approval'
      ORDER BY updated_at DESC
    `;
    const result = await pool.query(query);
    return result.rows;
  }

  static async decrementSessionCount(userId) {
    const query = `
      UPDATE users 
      SET session_count = GREATEST(session_count - 1, 0), updated_at = CURRENT_TIMESTAMP
      WHERE id = $1 AND session_count > 0
      RETURNING session_count
    `;
    const result = await pool.query(query, [userId]);
    return result.rows[0];
  }

  // Keep old name as alias for backward compat
  static async decrementTrialCount(userId) {
    return this.decrementSessionCount(userId);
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
      RETURNING id, email, name, is_premium, role, payment_status, premium_expires_at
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

  // Approve premium — sets 1-month expiry
  static async approvePayment(userId) {
    const query = `
      UPDATE users 
      SET is_premium = true,
          payment_status = 'approved',
          premium_expires_at = CURRENT_TIMESTAMP + INTERVAL '1 month',
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING id, email, name, is_premium, role, payment_status, premium_expires_at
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

  // Admin: manually set premium status (months = 0 means revoke)
  static async setPremium(userId, months) {
    if (months <= 0) {
      const query = `
        UPDATE users
        SET is_premium = false,
            premium_expires_at = NULL,
            payment_status = NULL,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
        RETURNING id, email, name, is_premium, role, payment_status, premium_expires_at
      `;
      const result = await pool.query(query, [userId]);
      return result.rows[0];
    }
    const query = `
      UPDATE users
      SET is_premium = true,
          premium_expires_at = CURRENT_TIMESTAMP + ($2 || ' months')::INTERVAL,
          payment_status = 'approved',
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING id, email, name, is_premium, role, payment_status, premium_expires_at
    `;
    const result = await pool.query(query, [userId, months]);
    return result.rows[0];
  }

  static async updateRole(userId, role) {
    const query = `
      UPDATE users 
      SET role = $2, updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING id, email, name, is_premium, role, payment_status, premium_expires_at
    `;
    const result = await pool.query(query, [userId, role]);
    return result.rows[0];
  }

  static async addSessionCount(userId, count) {
    const query = `
      UPDATE users 
      SET session_count = session_count + $2, updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING id, email, name, session_count, is_premium, role, payment_status
    `;
    const result = await pool.query(query, [userId, count]);
    return result.rows[0];
  }

  // Backward-compat alias
  static async addTrialCount(userId, count) {
    return this.addSessionCount(userId, count);
  }

  static async canUseService(userId) {
    const user = await this.findById(userId);
    if (!user) return false;
    // Check if premium is expired
    if (user.is_premium && user.premium_expires_at) {
      const expired = new Date(user.premium_expires_at) < new Date();
      if (expired) {
        // Auto-expire premium
        await pool.query(`
          UPDATE users SET is_premium = false, premium_expires_at = NULL, updated_at = CURRENT_TIMESTAMP
          WHERE id = $1
        `, [userId]);
        return user.session_count > 0;
      }
    }
    return user.is_premium || user.session_count > 0;
  }
}

export default User;
