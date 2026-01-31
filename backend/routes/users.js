const express = require('express');
const router = express.Router();
const User = require('../models/User');
const { authenticate } = require('../middleware/auth');
const { checkPermission, checkUserAccess } = require('../middleware/authorization');
const { resources, actions } = require('../config/accessControl');
const { createSecurityLog } = require('../services/securityLogService');

/**
 * @route   GET /api/users
 * @desc    Get all users
 * @access  Private (Admin, Security Analyst)
 */
router.get(
  '/',
  authenticate,
  checkPermission(resources.USERS, actions.READ),
  async (req, res) => {
    try {
      const users = await User.find()
        .select('-password -mfaSecret')
        .sort({ createdAt: -1 });

      res.json({
        success: true,
        count: users.length,
        users
      });
    } catch (error) {
      console.error('Error fetching users:', error);
      res.status(500).json({
        success: false,
        message: 'Server error while fetching users'
      });
    }
  }
);

/**
 * @route   GET /api/users/:id
 * @desc    Get user by ID
 * @access  Private
 */
router.get(
  '/:id',
  authenticate,
  checkUserAccess,
  async (req, res) => {
    try {
      const user = await User.findById(req.params.id)
        .select('-password -mfaSecret');

      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      res.json({
        success: true,
        user
      });
    } catch (error) {
      console.error('Error fetching user:', error);
      res.status(500).json({
        success: false,
        message: 'Server error while fetching user'
      });
    }
  }
);

/**
 * @route   PUT /api/users/:id
 * @desc    Update user
 * @access  Private (Admin or own profile)
 */
router.put(
  '/:id',
  authenticate,
  checkUserAccess,
  async (req, res) => {
    try {
      const { username, role, accountLocked } = req.body;
      const userId = req.params.id;

      const user = await User.findById(userId);

      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      // Only admin can change role and lock status
      if (req.user.role === 'Admin') {
        if (role) user.role = role;
        if (accountLocked !== undefined) {
          user.accountLocked = accountLocked;
          if (!accountLocked) {
            user.failedLoginAttempts = 0;
          }
        }
      }

      // Users can update their own username
      if (username && username !== user.username) {
        const existingUser = await User.findOne({ username });
        if (existingUser) {
          return res.status(400).json({
            success: false,
            message: 'Username already exists'
          });
        }
        user.username = username;
      }

      await user.save();

      // Create security log
      await createSecurityLog({
        userId: req.user._id,
        username: req.user.username,
        action: 'USER_UPDATED',
        resourceAccessed: `User: ${user.username}`,
        ipAddress: req.ip || req.connection.remoteAddress,
        userAgent: req.headers['user-agent'],
        status: 'SUCCESS'
      });

      res.json({
        success: true,
        message: 'User updated successfully',
        user: {
          id: user._id,
          username: user.username,
          role: user.role,
          accountLocked: user.accountLocked
        }
      });
    } catch (error) {
      console.error('Error updating user:', error);
      res.status(500).json({
        success: false,
        message: 'Server error while updating user'
      });
    }
  }
);

/**
 * @route   DELETE /api/users/:id
 * @desc    Delete user
 * @access  Private (Admin only)
 */
router.delete(
  '/:id',
  authenticate,
  checkPermission(resources.USERS, actions.DELETE),
  async (req, res) => {
    try {
      const user = await User.findById(req.params.id);

      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      // Prevent deleting own account
      if (user._id.toString() === req.user._id.toString()) {
        return res.status(400).json({
          success: false,
          message: 'Cannot delete your own account'
        });
      }

      await User.findByIdAndDelete(req.params.id);

      // Create security log
      await createSecurityLog({
        userId: req.user._id,
        username: req.user.username,
        action: 'USER_UPDATED',
        resourceAccessed: `Deleted User: ${user.username}`,
        ipAddress: req.ip || req.connection.remoteAddress,
        userAgent: req.headers['user-agent'],
        status: 'SUCCESS'
      });

      res.json({
        success: true,
        message: 'User deleted successfully'
      });
    } catch (error) {
      console.error('Error deleting user:', error);
      res.status(500).json({
        success: false,
        message: 'Server error while deleting user'
      });
    }
  }
);

/**
 * @route   POST /api/users/:id/unlock
 * @desc    Unlock user account
 * @access  Private (Admin only)
 */
router.post(
  '/:id/unlock',
  authenticate,
  checkPermission(resources.USERS, actions.MANAGE),
  async (req, res) => {
    try {
      const user = await User.findById(req.params.id);

      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      await user.resetFailedAttempts();

      // Create security log
      await createSecurityLog({
        userId: req.user._id,
        username: req.user.username,
        action: 'ACCOUNT_UNLOCKED',
        resourceAccessed: `Unlocked User: ${user.username}`,
        ipAddress: req.ip || req.connection.remoteAddress,
        userAgent: req.headers['user-agent'],
        status: 'SUCCESS'
      });

      res.json({
        success: true,
        message: 'User account unlocked successfully'
      });
    } catch (error) {
      console.error('Error unlocking user:', error);
      res.status(500).json({
        success: false,
        message: 'Server error while unlocking user'
      });
    }
  }
);

module.exports = router;