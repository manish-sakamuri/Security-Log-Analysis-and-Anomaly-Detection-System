const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const { checkPermission } = require('../middleware/authorization');
const { resources, actions } = require('../config/accessControl');
const {
  getAnomalyLogs,
  getAnomalyStatistics,
  detectAnomalies,
  ANOMALY_RULES
} = require('../services/anomalyDetectionService');
const { getDecryptedLogs } = require('../services/securityLogService');

/**
 * @route   GET /api/anomalies
 * @desc    Get all anomaly logs
 * @access  Private (Admin, Security Analyst)
 */
router.get(
  '/',
  authenticate,
  checkPermission(resources.ANOMALIES, actions.READ),
  async (req, res) => {
    try {
      const { limit = 100 } = req.query;
      
      const anomalies = await getAnomalyLogs(parseInt(limit));

      // Decrypt anomaly logs
      const decryptedAnomalies = await getDecryptedLogs(
        { isAnomaly: true },
        parseInt(limit)
      );

      res.json({
        success: true,
        count: decryptedAnomalies.length,
        anomalies: decryptedAnomalies
      });
    } catch (error) {
      console.error('Error fetching anomalies:', error);
      res.status(500).json({
        success: false,
        message: 'Server error while fetching anomalies'
      });
    }
  }
);

/**
 * @route   GET /api/anomalies/stats
 * @desc    Get anomaly statistics
 * @access  Private (Admin, Security Analyst)
 */
router.get(
  '/stats',
  authenticate,
  checkPermission(resources.ANOMALIES, actions.READ),
  async (req, res) => {
    try {
      const stats = await getAnomalyStatistics();

      res.json({
        success: true,
        stats
      });
    } catch (error) {
      console.error('Error fetching anomaly stats:', error);
      res.status(500).json({
        success: false,
        message: 'Server error while fetching anomaly statistics'
      });
    }
  }
);

/**
 * @route   POST /api/anomalies/detect
 * @desc    Run anomaly detection for a user
 * @access  Private (Admin, Security Analyst)
 */
router.post(
  '/detect',
  authenticate,
  checkPermission(resources.ANOMALIES, actions.CREATE),
  async (req, res) => {
    try {
      const { userId, username, ipAddress } = req.body;

      if (!userId || !username) {
        return res.status(400).json({
          success: false,
          message: 'userId and username are required'
        });
      }

      const anomalies = await detectAnomalies(userId, username, ipAddress);

      res.json({
        success: true,
        detected: anomalies.length > 0,
        count: anomalies.length,
        anomalies
      });
    } catch (error) {
      console.error('Error running anomaly detection:', error);
      res.status(500).json({
        success: false,
        message: 'Server error while running anomaly detection'
      });
    }
  }
);

/**
 * @route   GET /api/anomalies/rules
 * @desc    Get anomaly detection rules
 * @access  Private (Admin, Security Analyst)
 */
router.get(
  '/rules',
  authenticate,
  checkPermission(resources.ANOMALIES, actions.READ),
  async (req, res) => {
    try {
      res.json({
        success: true,
        rules: {
          maxFailedLogins: ANOMALY_RULES.MAX_FAILED_LOGINS,
          failedLoginWindow: `${ANOMALY_RULES.FAILED_LOGIN_WINDOW / 60000} minutes`,
          maxOtpFailures: ANOMALY_RULES.MAX_OTP_FAILURES,
          otpFailureWindow: `${ANOMALY_RULES.OTP_FAILURE_WINDOW / 60000} minutes`,
          unusualHourStart: `${ANOMALY_RULES.UNUSUAL_HOUR_START}:00`,
          unusualHourEnd: `${ANOMALY_RULES.UNUSUAL_HOUR_END}:00`,
          maxAccessAttempts: ANOMALY_RULES.MAX_ACCESS_ATTEMPTS,
          accessAttemptWindow: `${ANOMALY_RULES.ACCESS_ATTEMPT_WINDOW / 60000} minutes`,
          suspiciousIPs: ANOMALY_RULES.SUSPICIOUS_IPS
        }
      });
    } catch (error) {
      console.error('Error fetching anomaly rules:', error);
      res.status(500).json({
        success: false,
        message: 'Server error while fetching anomaly rules'
      });
    }
  }
);

module.exports = router;