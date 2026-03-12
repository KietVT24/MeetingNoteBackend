// src/middlewares/auth.js
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

// Verify JWT token
export const authenticate = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');

    if (!token) {
      return res.status(401).json({ error: 'Token không được cung cấp' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
    
    // Get full user object
    const user = await User.findById(decoded.userId);
    if (!user) {
      return res.status(401).json({ error: 'Người dùng không tồn tại' });
    }

    // Set user object in request
    req.user = {
      id: user.id,
      email: user.email,
      name: user.name,
      isPremium: user.is_premium,
      sessionCount: user.session_count ?? user.trial_count ?? 0,
      role: user.role || 'user',
      paymentStatus: user.payment_status
    };
    
    // Keep backward compatibility
    req.userId = user.id;
    req.userEmail = user.email;

    next();
  } catch (error) {
    console.error('Authentication error:', error);
    res.status(401).json({ error: 'Token không hợp lệ hoặc đã hết hạn' });
  }
};

// Require admin role
export const requireAdmin = async (req, res, next) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Bạn không có quyền truy cập trang này' });
    }
    next();
  } catch (error) {
    console.error('Admin check error:', error);
    res.status(500).json({ error: 'Lỗi kiểm tra quyền admin' });
  }
};

// Check if user can use the service (has trial or premium)
export const checkUsageLimit = async (req, res, next) => {
  try {
    const userId = req.userId;
    
    // If no userId (not authenticated), skip usage check
    if (!userId) {
      return next();
    }

    // Check if user exists
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ 
        error: 'Người dùng không tồn tại'
      });
    }

    // Check if user can use service
    const sessionCount = user.session_count ?? user.trial_count ?? 0;
    const canUse = user.is_premium || sessionCount > 0;

    if (!canUse) {
      return res.status(403).json({ 
        error: 'Bạn đã hết lượt dùng. Vui lòng mua thêm lượt hoặc nâng cấp Premium.',
        upgradeRequired: true,
        sessionCount,
        isPremium: user.is_premium
      });
    }

    // Decrement session count if not premium
    if (!user.is_premium) {
      const updated = await User.decrementSessionCount(userId);
      req.usageTracked = true;
      req.remainingSessions = updated?.session_count ?? 0;
      console.log(`✅ Usage tracked for user ${userId}, remaining: ${req.remainingSessions}`);
    }

    next();
  } catch (error) {
    console.error('Check usage limit error:', error);
    res.status(500).json({ 
      error: 'Lỗi kiểm tra giới hạn sử dụng',
      details: error.message 
    });
  }
};

// Optional authentication (doesn't fail if no token)
export const optionalAuth = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');

    if (token) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
      
      // Get full user object
      const user = await User.findById(decoded.userId);
      if (user) {
        req.user = {
          id: user.id,
          email: user.email,
          name: user.name,
          isPremium: user.is_premium,
          sessionCount: user.session_count ?? user.trial_count ?? 0,
          role: user.role || 'user',
          paymentStatus: user.payment_status
        };
        req.userId = user.id;
        req.userEmail = user.email;
      }
    }

    next();
  } catch (error) {
    // Continue without authentication
    next();
  }
};
