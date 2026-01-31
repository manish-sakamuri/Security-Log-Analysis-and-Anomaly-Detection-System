const SecurityLog = require('../models/SecurityLog');
const { encrypt, decrypt, generateHash, generateDigitalSignature, verifyDigitalSignature, encodeBase64 } = require('../utils/encryption');

/**
 * Create a new security log entry with encryption, hashing, and digital signature
 */
const createSecurityLog = async (logData) => {
  try {
    const {
      userId,
      username,
      action,
      resourceAccessed = null,
      ipAddress = 'Unknown',
      userAgent = 'Unknown',
      status,
      additionalInfo = {}
    } = logData;

    // Create log object with all details
    const logDetails = {
      userId,
      username,
      action,
      resourceAccessed,
      ipAddress,
      userAgent,
      status,
      timestamp: new Date().toISOString(),
      ...additionalInfo
    };

    // Convert log details to JSON string
    const logString = JSON.stringify(logDetails);

    // Step 1: Encrypt the log data
    const { iv, encryptedData } = encrypt(logString);
    const encryptedLog = `${iv}:${encryptedData}`;

    // Step 2: Generate hash of original data for integrity
    const dataHash = generateHash(logString);

    // Step 3: Generate digital signature
    const digitalSignature = generateDigitalSignature(dataHash);

    // Step 4: Encode encrypted data to Base64 for safe storage/transmission
    const encodedEncryptedLog = encodeBase64(encryptedLog);

    // Create security log document
    const securityLog = new SecurityLog({
      userId,
      username,
      action,
      resourceAccessed,
      ipAddress,
      userAgent,
      status,
      encryptedData: encodedEncryptedLog,
      hash: dataHash,
      digitalSignature,
      timestamp: new Date()
    });

    await securityLog.save();
    return securityLog;
  } catch (error) {
    console.error('Error creating security log:', error);
    throw error;
  }
};

/**
 * Retrieve and decrypt security logs
 */
const getDecryptedLogs = async (query = {}, limit = 100) => {
  try {
    const logs = await SecurityLog.find(query)
      .sort({ timestamp: -1 })
      .limit(limit)
      .populate('userId', 'username role');

    const decryptedLogs = logs.map(log => {
      try {
        // Decode Base64 encoded data
        const decodedData = Buffer.from(log.encryptedData, 'base64').toString('utf8');
        
        // Split IV and encrypted data
        const [iv, encryptedData] = decodedData.split(':');
        
        // Decrypt the data
        const decryptedString = decrypt(encryptedData, iv);
        const decryptedData = JSON.parse(decryptedString);

        // Verify digital signature
        const isValid = verifyDigitalSignature(log.hash, log.digitalSignature);

        return {
          _id: log._id,
          ...decryptedData,
          hash: log.hash,
          digitalSignature: log.digitalSignature,
          signatureValid: isValid,
          isAnomaly: log.isAnomaly,
          anomalyReason: log.anomalyReason,
          createdAt: log.createdAt
        };
      } catch (error) {
        console.error('Error decrypting log:', error);
        return {
          _id: log._id,
          error: 'Failed to decrypt log',
          timestamp: log.timestamp
        };
      }
    });

    return decryptedLogs;
  } catch (error) {
    console.error('Error retrieving logs:', error);
    throw error;
  }
};

/**
 * Verify log integrity
 */
const verifyLogIntegrity = async (logId) => {
  try {
    const log = await SecurityLog.findById(logId);
    
    if (!log) {
      throw new Error('Log not found');
    }

    // Decode and decrypt the log
    const decodedData = Buffer.from(log.encryptedData, 'base64').toString('utf8');
    const [iv, encryptedData] = decodedData.split(':');
    const decryptedString = decrypt(encryptedData, iv);

    // Verify hash
    const computedHash = generateHash(decryptedString);
    const hashValid = computedHash === log.hash;

    // Verify digital signature
    const signatureValid = verifyDigitalSignature(log.hash, log.digitalSignature);

    return {
      logId: log._id,
      hashValid,
      signatureValid,
      integrityVerified: hashValid && signatureValid
    };
  } catch (error) {
    console.error('Error verifying log integrity:', error);
    throw error;
  }
};

/**
 * Mark log as anomaly
 */
const markAsAnomaly = async (logId, reason) => {
  try {
    const log = await SecurityLog.findByIdAndUpdate(
      logId,
      { 
        isAnomaly: true,
        anomalyReason: reason
      },
      { new: true }
    );
    return log;
  } catch (error) {
    console.error('Error marking log as anomaly:', error);
    throw error;
  }
};

/**
 * Get log statistics
 */
const getLogStatistics = async (userId = null) => {
  try {
    const query = userId ? { userId } : {};
    
    const totalLogs = await SecurityLog.countDocuments(query);
    const anomalies = await SecurityLog.countDocuments({ ...query, isAnomaly: true });
    const criticalLogs = await SecurityLog.countDocuments({ ...query, status: 'CRITICAL' });
    const failedLogins = await SecurityLog.countDocuments({ 
      ...query, 
      action: 'LOGIN_FAILED' 
    });

    return {
      totalLogs,
      anomalies,
      criticalLogs,
      failedLogins
    };
  } catch (error) {
    console.error('Error getting log statistics:', error);
    throw error;
  }
};

module.exports = {
  createSecurityLog,
  getDecryptedLogs,
  verifyLogIntegrity,
  markAsAnomaly,
  getLogStatistics
};