// src/controllers/AuthController.js
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const formatUser = (user) => ({
  id: user.id,
  email: user.email,
  name: user.name,
  sessionCount: user.session_count ?? user.trial_count ?? 0,  // fallback compat
  isPremium: user.is_premium,
  premiumExpiresAt: user.premium_expires_at || null,
  role: user.role || 'user',
  paymentStatus: user.payment_status,
});

class AuthController {
  static async register(req, res) {
    try {
      const { email, password, name } = req.body;

      if (!email || !password || !name) {
        return res.status(400).json({ error: 'Email, password và tên là bắt buộc' });
      }

      const existingUser = await User.findByEmail(email);
      if (existingUser) {
        return res.status(400).json({ error: 'Email đã được đăng ký' });
      }

      const hashedPassword = await bcrypt.hash(password, 10);

      const user = await User.create({ email, password: hashedPassword, name });

      const token = jwt.sign(
        { userId: user.id, email: user.email },
        process.env.JWT_SECRET || 'your-secret-key',
        { expiresIn: '7d' }
      );

      res.status(201).json({
        message: 'Đăng ký thành công! Bạn có 3 lượt sử dụng miễn phí.',
        user: formatUser(user),
        token
      });
    } catch (error) {
      console.error('Register error:', error);
      res.status(500).json({ error: 'Lỗi đăng ký tài khoản' });
    }
  }

  static async login(req, res) {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(400).json({ error: 'Email và password là bắt buộc' });
      }

      const user = await User.findByEmail(email);
      if (!user) {
        return res.status(401).json({ error: 'Email hoặc mật khẩu không đúng' });
      }

      const isValidPassword = await bcrypt.compare(password, user.password);
      if (!isValidPassword) {
        return res.status(401).json({ error: 'Email hoặc mật khẩu không đúng' });
      }

      // Auto-expire premium check
      if (user.is_premium && user.premium_expires_at) {
        const expired = new Date(user.premium_expires_at) < new Date();
        if (expired) {
          await User.setPremium(user.id, 0); // revoke
          user.is_premium = false;
          user.premium_expires_at = null;
        }
      }

      const token = jwt.sign(
        { userId: user.id, email: user.email },
        process.env.JWT_SECRET || 'your-secret-key',
        { expiresIn: '7d' }
      );

      res.json({
        message: 'Đăng nhập thành công',
        user: formatUser(user),
        token
      });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ error: 'Lỗi đăng nhập' });
    }
  }

  static async getProfile(req, res) {
    try {
      const user = await User.findById(req.userId);
      if (!user) {
        return res.status(404).json({ error: 'Không tìm thấy người dùng' });
      }

      // Auto-expire premium check
      if (user.is_premium && user.premium_expires_at) {
        const expired = new Date(user.premium_expires_at) < new Date();
        if (expired) {
          await User.setPremium(user.id, 0); // revoke
          user.is_premium = false;
          user.premium_expires_at = null;
        }
      }

      res.json({ user: formatUser(user) });
    } catch (error) {
      console.error('Get profile error:', error);
      res.status(500).json({ error: 'Lỗi lấy thông tin người dùng' });
    }
  }
}

export default AuthController;
