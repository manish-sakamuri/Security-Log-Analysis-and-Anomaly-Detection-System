const express = require('express');
const router = express.Router();
const User = require('../models/User');
const { generateToken, authenticate } = require('../middleware/auth');
const { createSecurityLog } = require('../services/securityLogService');
const { detectAnomalies } = require('../services/anomalyDetectionService');
const qrcode = require('qrcode');

/**
 * @route   POST /api/auth/register
 * @desc    Register new user
 * @access  Public
 */
router.post('/register', async (req, res) => {
  try {
    const { username, password, role } = req.body;

    // Validate input
    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: 'Username and password are required'
      });
    }

    // Check password strength
    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters long'
      });
    }

    // Check if user already exists
    const existingUser = await User.findOne({ username });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'Username already exists'
      });
    }

    // Create new user
    const user = new User({
      username,
      password, // Will be hashed by pre-save middleware
      role: role || 'Normal User'
    });

    await user.save();

    // Create security log
    await createSecurityLog({
      userId: user._id,
      username: user.username,
      action: 'USER_CREATED',
      ipAddress: req.ip || req.connection.remoteAddress,
      userAgent: req.headers['user-agent'],
      status: 'SUCCESS'
    });

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      user: {
        id: user._id,
        username: user.username,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during registration'
    });
  }
});

/**
 * @route   POST /api/auth/login
 * @desc    Login user (Single-Factor Authentication)
 * @access  Public
 */
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    // Validate input
    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: 'Username and password are required'
      });
    }

    // Find user
    const user = await User.findOne({ username });
    
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Check if account is locked
    if (user.accountLocked) {
      await createSecurityLog({
        userId: user._id,
        username: user.username,
        action: 'LOGIN_FAILED',
        ipAddress: req.ip || req.connection.remoteAddress,
        userAgent: req.headers['user-agent'],
        status: 'CRITICAL',
        additionalInfo: { reason: 'Account locked' }
      });

      return res.status(403).json({
        success: false,
        message: 'Account is locked. Please contact administrator.'
      });
    }

    // Compare password
    const isMatch = await user.comparePassword(password);

    if (!isMatch) {
      // Increment failed attempts
      await user.incrementFailedAttempts();

      // Create failed login log
      await createSecurityLog({
        userId: user._id,
        username: user.username,
        action: 'LOGIN_FAILED',
        ipAddress: req.ip || req.connection.remoteAddress,
        userAgent: req.headers['user-agent'],
        status: 'FAILED'
      });

      // Detect anomalies
      await detectAnomalies(user._id, user.username, req.ip);

      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
        attemptsRemaining: Math.max(0, 5 - user.failedLoginAttempts)
      });
    }

    // Reset failed attempts on successful login
    await user.resetFailedAttempts();

    // Check if MFA is enabled
    if (user.mfaEnabled) {
      // Generate temporary token for MFA verification
      const tempToken = generateToken(user._id);
      
      return res.json({
        success: true,
        requiresMFA: true,
        tempToken,
        message: 'Please enter your OTP code'
      });
    }

    // Update last login
    user.lastLogin = new Date();
    await user.save();

    // Generate JWT token
    const token = generateToken(user._id);

    // Create successful login log
    await createSecurityLog({
      userId: user._id,
      username: user.username,
      action: 'LOGIN_SUCCESS',
      ipAddress: req.ip || req.connection.remoteAddress,
      userAgent: req.headers['user-agent'],
      status: 'SUCCESS'
    });

    res.json({
      success: true,
      token,
      user: {
        id: user._id,
        username: user.username,
        role: user.role,
        mfaEnabled: user.mfaEnabled
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during login'
    });
  }
});

/**
 * @route   POST /api/auth/verify-otp
 * @desc    Verify OTP (Multi-Factor Authentication)
 * @access  Private (requires tempToken)
 */
router.post('/verify-otp', authenticate, async (req, res) => {
  try {
    const { otp } = req.body;
    const user = req.user;

    if (!otp) {
      return res.status(400).json({
        success: false,
        message: 'OTP is required'
      });
    }

    if (!user.mfaEnabled || !user.mfaSecret) {
      return res.status(400).json({
        success: false,
        message: 'MFA is not enabled for this account'
      });
    }

    // Verify OTP
    const isValid = user.verifyOTP(otp);

    if (!isValid) {
      // Create failed OTP log
      await createSecurityLog({
        userId: user._id,
        username: user.username,
        action: 'OTP_VERIFY_FAILED',
        ipAddress: req.ip || req.connection.remoteAddress,
        userAgent: req.headers['user-agent'],
        status: 'FAILED'
      });

      // Detect anomalies
      await detectAnomalies(user._id, user.username, req.ip);

      return res.status(401).json({
        success: false,
        message: 'Invalid OTP code'
      });
    }

    // Update last login
    user.lastLogin = new Date();
    await user.save();

    // Generate final JWT token
    const token = generateToken(user._id);

    // Create successful OTP verification log
    await createSecurityLog({
      userId: user._id,
      username: user.username,
      action: 'OTP_VERIFY_SUCCESS',
      ipAddress: req.ip || req.connection.remoteAddress,
      userAgent: req.headers['user-agent'],
      status: 'SUCCESS'
    });

    res.json({
      success: true,
      token,
      user: {
        id: user._id,
        username: user.username,
        role: user.role,
        mfaEnabled: user.mfaEnabled
      }
    });
  } catch (error) {
    console.error('OTP verification error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during OTP verification'
    });
  }
});

/**
 * @route   POST /api/auth/enable-mfa
 * @desc    Enable MFA for user
 * @access  Private
 */
router.post('/enable-mfa', authenticate, async (req, res) => {
  try {
    const user = req.user;

    if (user.mfaEnabled) {
      return res.status(400).json({
        success: false,
        message: 'MFA is already enabled'
      });
    }

    // Generate MFA secret
    const secret = user.generateMFASecret();
    user.mfaSecret = secret.base32;
    
    // Generate QR code
    const qrCodeUrl = await qrcode.toDataURL(secret.otpauth_url);

    // Don't save yet - wait for verification
    await User.findByIdAndUpdate(user._id, { mfaSecret: secret.base32 });

    res.json({
      success: true,
      message: 'Scan the QR code with your authenticator app',
      qrCode: qrCodeUrl,
      secret: secret.base32
    });
  } catch (error) {
    console.error('Enable MFA error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while enabling MFA'
    });
  }
});

/**
 * @route   POST /api/auth/verify-mfa-setup
 * @desc    Verify and complete MFA setup
 * @access  Private
 */
router.post('/verify-mfa-setup', authenticate, async (req, res) => {
  try {
    const { otp } = req.body;
    const user = req.user;

    if (!otp) {
      return res.status(400).json({
        success: false,
        message: 'OTP is required'
      });
    }

    // Verify OTP
    const isValid = user.verifyOTP(otp);

    if (!isValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid OTP code. Please try again.'
      });
    }

    // Enable MFA
    user.mfaEnabled = true;
    await user.save();

    // Create security log
    await createSecurityLog({
      userId: user._id,
      username: user.username,
      action: 'MFA_ENABLED',
      ipAddress: req.ip || req.connection.remoteAddress,
      userAgent: req.headers['user-agent'],
      status: 'SUCCESS'
    });

    res.json({
      success: true,
      message: 'MFA enabled successfully'
    });
  } catch (error) {
    console.error('Verify MFA setup error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while verifying MFA setup'
    });
  }
});

/**
 * @route   POST /api/auth/disable-mfa
 * @desc    Disable MFA for user
 * @access  Private
 */
router.post('/disable-mfa', authenticate, async (req, res) => {
  try {
    const user = req.user;

    if (!user.mfaEnabled) {
      return res.status(400).json({
        success: false,
        message: 'MFA is not enabled'
      });
    }

    user.mfaEnabled = false;
    user.mfaSecret = null;
    await user.save();

    // Create security log
    await createSecurityLog({
      userId: user._id,
      username: user.username,
      action: 'MFA_DISABLED',
      ipAddress: req.ip || req.connection.remoteAddress,
      userAgent: req.headers['user-agent'],
      status: 'SUCCESS'
    });

    res.json({
      success: true,
      message: 'MFA disabled successfully'
    });
  } catch (error) {
    console.error('Disable MFA error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while disabling MFA'
    });
  }
});

/**
 * @route   GET /api/auth/me
 * @desc    Get current user
 * @access  Private
 */
router.get('/me', authenticate, async (req, res) => {
  try {
    res.json({
      success: true,
      user: {
        id: req.user._id,
        username: req.user.username,
        role: req.user.role,
        mfaEnabled: req.user.mfaEnabled,
        lastLogin: req.user.lastLogin
      }
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

module.exports = router;