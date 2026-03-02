// src/controllers/AuthController.js
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

class AuthController {
  static async register(req, res) {
    try {
      const { email, password, name } = req.body;

      // Validate input
      if (!email || !password || !name) {
        return res.status(400).json({ 
          error: 'Email, password và tên là bắt buộc' 
        });
      }

      // Check if user exists
      const existingUser = await User.findByEmail(email);
      if (existingUser) {
        return res.status(400).json({ 
          error: 'Email đã được đăng ký' 
        });
      }

      // Hash password
      const hashedPassword = await bcrypt.hash(password, 10);

      // Create user
      const user = await User.create({
        email,
        password: hashedPassword,
        name
      });

      // Generate JWT token
      const token = jwt.sign(
        { userId: user.id, email: user.email },
        process.env.JWT_SECRET || 'your-secret-key',
        { expiresIn: '7d' }
      );

      res.status(201).json({
        message: 'Đăng ký thành công! Bạn có 3 lần tạo bot miễn phí.',
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          trialCount: user.trial_count,
          isPremium: user.is_premium,
          role: user.role || 'user',
          paymentStatus: user.payment_status
        },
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

      // Validate input
      if (!email || !password) {
        return res.status(400).json({ 
          error: 'Email và password là bắt buộc' 
        });
      }

      // Find user
      const user = await User.findByEmail(email);
      if (!user) {
        return res.status(401).json({ 
          error: 'Email hoặc mật khẩu không đúng' 
        });
      }

      // Check password
      const isValidPassword = await bcrypt.compare(password, user.password);
      if (!isValidPassword) {
        return res.status(401).json({ 
          error: 'Email hoặc mật khẩu không đúng' 
        });
      }

      // Generate JWT token
      const token = jwt.sign(
        { userId: user.id, email: user.email },
        process.env.JWT_SECRET || 'your-secret-key',
        { expiresIn: '7d' }
      );

      res.json({
        message: 'Đăng nhập thành công',
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          trialCount: user.trial_count,
          isPremium: user.is_premium,
          role: user.role || 'user',
          paymentStatus: user.payment_status
        },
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

      res.json({
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          trialCount: user.trial_count,
          isPremium: user.is_premium,
          role: user.role || 'user',
          paymentStatus: user.payment_status,
          createdAt: user.created_at
        }
      });
    } catch (error) {
      console.error('Get profile error:', error);
      res.status(500).json({ error: 'Lỗi lấy thông tin người dùng' });
    }
  }
}

export default AuthController;
