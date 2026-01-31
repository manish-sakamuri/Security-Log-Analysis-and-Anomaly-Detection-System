const SecurityLog = require('../models/SecurityLog');
const User = require('../models/User');
const { createSecurityLog, markAsAnomaly } = require('./securityLogService');

/**
 * Anomaly Detection Rules
 */
const ANOMALY_RULES = {
  // Multiple failed login attempts within time window
  MAX_FAILED_LOGINS: 3,
  FAILED_LOGIN_WINDOW: 15 * 60 * 1000, // 15 minutes

  // Multiple OTP failures
  MAX_OTP_FAILURES: 3,
  OTP_FAILURE_WINDOW: 10 * 60 * 1000, // 10 minutes

  // Unusual access hours (outside 6 AM - 11 PM)
  UNUSUAL_HOUR_START: 23, // 11 PM
  UNUSUAL_HOUR_END: 6, // 6 AM

  // Rapid access attempts
  MAX_ACCESS_ATTEMPTS: 10,
  ACCESS_ATTEMPT_WINDOW: 5 * 60 * 1000, // 5 minutes

  // Geographic anomalies (simulated)
  SUSPICIOUS_IPS: ['0.0.0.0', '127.0.0.1']
};

/**
 * Detect failed login attempts anomaly
 */
const detectFailedLoginAnomaly = async (userId, username) => {
  try {
    const windowStart = new Date(Date.now() - ANOMALY_RULES.FAILED_LOGIN_WINDOW);
    
    const failedLogins = await SecurityLog.countDocuments({
      userId,
      action: 'LOGIN_FAILED',
      timestamp: { $gte: windowStart }
    });

    if (failedLogins >= ANOMALY_RULES.MAX_FAILED_LOGINS) {
      // Create anomaly log
      await createSecurityLog({
        userId,
        username,
        action: 'LOGIN_FAILED',
        status: 'CRITICAL',
        additionalInfo: {
          anomalyDetected: true,
          anomalyType: 'MULTIPLE_FAILED_LOGINS',
          failedAttempts: failedLogins
        }
      });

      // Mark recent failed login logs as anomalies
      const recentLogs = await SecurityLog.find({
        userId,
        action: 'LOGIN_FAILED',
        timestamp: { $gte: windowStart }
      });

      for (const log of recentLogs) {
        await markAsAnomaly(log._id, `Multiple failed login attempts detected (${failedLogins} attempts in 15 minutes)`);
      }

      return {
        detected: true,
        type: 'MULTIPLE_FAILED_LOGINS',
        count: failedLogins,
        message: `${failedLogins} failed login attempts detected in the last 15 minutes`
      };
    }

    return { detected: false };
  } catch (error) {
    console.error('Error detecting failed login anomaly:', error);
    return { detected: false, error: error.message };
  }
};

/**
 * Detect OTP failure anomaly
 */
const detectOTPFailureAnomaly = async (userId, username) => {
  try {
    const windowStart = new Date(Date.now() - ANOMALY_RULES.OTP_FAILURE_WINDOW);
    
    const otpFailures = await SecurityLog.countDocuments({
      userId,
      action: 'OTP_VERIFY_FAILED',
      timestamp: { $gte: windowStart }
    });

    if (otpFailures >= ANOMALY_RULES.MAX_OTP_FAILURES) {
      await createSecurityLog({
        userId,
        username,
        action: 'OTP_VERIFY_FAILED',
        status: 'CRITICAL',
        additionalInfo: {
          anomalyDetected: true,
          anomalyType: 'MULTIPLE_OTP_FAILURES',
          failedAttempts: otpFailures
        }
      });

      const recentLogs = await SecurityLog.find({
        userId,
        action: 'OTP_VERIFY_FAILED',
        timestamp: { $gte: windowStart }
      });

      for (const log of recentLogs) {
        await markAsAnomaly(log._id, `Multiple OTP verification failures (${otpFailures} attempts in 10 minutes)`);
      }

      return {
        detected: true,
        type: 'MULTIPLE_OTP_FAILURES',
        count: otpFailures,
        message: `${otpFailures} OTP verification failures detected in the last 10 minutes`
      };
    }

    return { detected: false };
  } catch (error) {
    console.error('Error detecting OTP failure anomaly:', error);
    return { detected: false, error: error.message };
  }
};

/**
 * Detect unusual access hour
 */
const detectUnusualAccessHour = async (userId, username, timestamp = new Date()) => {
  try {
    const hour = timestamp.getHours();
    
    const isUnusualHour = hour >= ANOMALY_RULES.UNUSUAL_HOUR_START || 
                          hour < ANOMALY_RULES.UNUSUAL_HOUR_END;

    if (isUnusualHour) {
      await createSecurityLog({
        userId,
        username,
        action: 'RESOURCE_ACCESS',
        status: 'WARNING',
        additionalInfo: {
          anomalyDetected: true,
          anomalyType: 'UNUSUAL_ACCESS_HOUR',
          accessHour: hour
        }
      });

      return {
        detected: true,
        type: 'UNUSUAL_ACCESS_HOUR',
        hour,
        message: `Access detected during unusual hours (${hour}:00)`
      };
    }

    return { detected: false };
  } catch (error) {
    console.error('Error detecting unusual access hour:', error);
    return { detected: false, error: error.message };
  }
};

/**
 * Detect rapid access attempts
 */
const detectRapidAccessAttempts = async (userId, username) => {
  try {
    const windowStart = new Date(Date.now() - ANOMALY_RULES.ACCESS_ATTEMPT_WINDOW);
    
    const accessCount = await SecurityLog.countDocuments({
      userId,
      action: 'RESOURCE_ACCESS',
      timestamp: { $gte: windowStart }
    });

    if (accessCount >= ANOMALY_RULES.MAX_ACCESS_ATTEMPTS) {
      await createSecurityLog({
        userId,
        username,
        action: 'RESOURCE_ACCESS',
        status: 'WARNING',
        additionalInfo: {
          anomalyDetected: true,
          anomalyType: 'RAPID_ACCESS_ATTEMPTS',
          accessCount
        }
      });

      return {
        detected: true,
        type: 'RAPID_ACCESS_ATTEMPTS',
        count: accessCount,
        message: `${accessCount} access attempts detected in 5 minutes`
      };
    }

    return { detected: false };
  } catch (error) {
    console.error('Error detecting rapid access attempts:', error);
    return { detected: false, error: error.message };
  }
};

/**
 * Detect suspicious IP
 */
const detectSuspiciousIP = async (userId, username, ipAddress) => {
  try {
    if (ANOMALY_RULES.SUSPICIOUS_IPS.includes(ipAddress)) {
      await createSecurityLog({
        userId,
        username,
        action: 'RESOURCE_ACCESS',
        status: 'CRITICAL',
        ipAddress,
        additionalInfo: {
          anomalyDetected: true,
          anomalyType: 'SUSPICIOUS_IP',
          suspiciousIP: ipAddress
        }
      });

      return {
        detected: true,
        type: 'SUSPICIOUS_IP',
        ipAddress,
        message: `Access from suspicious IP address: ${ipAddress}`
      };
    }

    return { detected: false };
  } catch (error) {
    console.error('Error detecting suspicious IP:', error);
    return { detected: false, error: error.message };
  }
};

/**
 * Run all anomaly detection rules
 */
const detectAnomalies = async (userId, username, ipAddress = null) => {
  const anomalies = [];

  // Run all detection rules
  const failedLoginAnomaly = await detectFailedLoginAnomaly(userId, username);
  if (failedLoginAnomaly.detected) anomalies.push(failedLoginAnomaly);

  const otpFailureAnomaly = await detectOTPFailureAnomaly(userId, username);
  if (otpFailureAnomaly.detected) anomalies.push(otpFailureAnomaly);

  const unusualHourAnomaly = await detectUnusualAccessHour(userId, username);
  if (unusualHourAnomaly.detected) anomalies.push(unusualHourAnomaly);

  const rapidAccessAnomaly = await detectRapidAccessAttempts(userId, username);
  if (rapidAccessAnomaly.detected) anomalies.push(rapidAccessAnomaly);

  if (ipAddress) {
    const suspiciousIPAnomaly = await detectSuspiciousIP(userId, username, ipAddress);
    if (suspiciousIPAnomaly.detected) anomalies.push(suspiciousIPAnomaly);
  }

  return anomalies;
};

/**
 * Get all anomaly logs
 */
const getAnomalyLogs = async (limit = 100) => {
  try {
    const anomalyLogs = await SecurityLog.find({ isAnomaly: true })
      .sort({ timestamp: -1 })
      .limit(limit)
      .populate('userId', 'username role');

    return anomalyLogs;
  } catch (error) {
    console.error('Error getting anomaly logs:', error);
    throw error;
  }
};

/**
 * Get anomaly statistics
 */
const getAnomalyStatistics = async () => {
  try {
    const totalAnomalies = await SecurityLog.countDocuments({ isAnomaly: true });
    
    const anomalyTypes = await SecurityLog.aggregate([
      { $match: { isAnomaly: true } },
      { $group: { _id: '$action', count: { $sum: 1 } } }
    ]);

    const recentAnomalies = await SecurityLog.countDocuments({
      isAnomaly: true,
      timestamp: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } // Last 24 hours
    });

    return {
      totalAnomalies,
      anomalyTypes,
      recentAnomalies
    };
  } catch (error) {
    console.error('Error getting anomaly statistics:', error);
    throw error;
  }
};

module.exports = {
  detectFailedLoginAnomaly,
  detectOTPFailureAnomaly,
  detectUnusualAccessHour,
  detectRapidAccessAttempts,
  detectSuspiciousIP,
  detectAnomalies,
  getAnomalyLogs,
  getAnomalyStatistics,
  ANOMALY_RULES
};