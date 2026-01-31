const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const { checkPermission } = require('../middleware/authorization');
const { resources, actions } = require('../config/accessControl');
const {
  createSecurityLog,
  getDecryptedLogs,
  verifyLogIntegrity,
  getLogStatistics
} = require('../services/securityLogService');

/**
 * @route   GET /api/logs
 * @desc    Get security logs (with decryption)
 * @access  Private (Admin, Security Analyst)
 */
router.get(
  '/',
  authenticate,
  checkPermission(resources.LOGS, actions.READ),
  async (req, res) => {
    try {
      const { limit = 100, userId, action, status, isAnomaly } = req.query;
      
      // Build query
      const query = {};
      
      // Normal users can only see their own logs
      if (req.user.role === 'Normal User') {
        query.userId = req.user._id;
      } else if (userId) {
        query.userId = userId;
      }
      
      if (action) query.action = action;
      if (status) query.status = status;
      if (isAnomaly !== undefined) query.isAnomaly = isAnomaly === 'true';

      const logs = await getDecryptedLogs(query, parseInt(limit));

      res.json({
        success: true,
        count: logs.length,
        logs
      });
    } catch (error) {
      console.error('Error fetching logs:', error);
      res.status(500).json({
        success: false,
        message: 'Server error while fetching logs'
      });
    }
  }
);

/**
 * @route   GET /api/logs/stats
 * @desc    Get log statistics
 * @access  Private (Admin, Security Analyst)
 */
router.get(
  '/stats',
  authenticate,
  checkPermission(resources.LOGS, actions.READ),
  async (req, res) => {
    try {
      let userId = null;
      
      // Normal users can only see their own stats
      if (req.user.role === 'Normal User') {
        userId = req.user._id;
      } else if (req.query.userId) {
        userId = req.query.userId;
      }

      const stats = await getLogStatistics(userId);

      res.json({
        success: true,
        stats
      });
    } catch (error) {
      console.error('Error fetching log stats:', error);
      res.status(500).json({
        success: false,
        message: 'Server error while fetching statistics'
      });
    }
  }
);

/**
 * @route   GET /api/logs/verify/:logId
 * @desc    Verify log integrity
 * @access  Private (Admin, Security Analyst)
 */
router.get(
  '/verify/:logId',
  authenticate,
  checkPermission(resources.LOGS, actions.READ),
  async (req, res) => {
    try {
      const { logId } = req.params;
      
      const verification = await verifyLogIntegrity(logId);

      res.json({
        success: true,
        verification
      });
    } catch (error) {
      console.error('Error verifying log:', error);
      res.status(500).json({
        success: false,
        message: 'Server error while verifying log integrity'
      });
    }
  }
);

/**
 * @route   POST /api/logs/test
 * @desc    Create a test log entry
 * @access  Private (Admin only)
 */
router.post(
  '/test',
  authenticate,
  checkPermission(resources.LOGS, actions.CREATE),
  async (req, res) => {
    try {
      const { action, status, resourceAccessed } = req.body;

      const log = await createSecurityLog({
        userId: req.user._id,
        username: req.user.username,
        action: action || 'RESOURCE_ACCESS',
        resourceAccessed: resourceAccessed || 'Test Resource',
        ipAddress: req.ip || req.connection.remoteAddress,
        userAgent: req.headers['user-agent'],
        status: status || 'SUCCESS'
      });

      res.json({
        success: true,
        message: 'Test log created successfully',
        logId: log._id
      });
    } catch (error) {
      console.error('Error creating test log:', error);
      res.status(500).json({
        success: false,
        message: 'Server error while creating test log'
      });
    }
  }
);

module.exports = router;