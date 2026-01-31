const mongoose = require('mongoose');

const securityLogSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  username: {
    type: String,
    required: true
  },
  action: {
    type: String,
    required: true,
    enum: [
      'LOGIN_SUCCESS',
      'LOGIN_FAILED',
      'LOGOUT',
      'OTP_VERIFY_SUCCESS',
      'OTP_VERIFY_FAILED',
      'RESOURCE_ACCESS',
      'RESOURCE_ACCESS_DENIED',
      'USER_CREATED',
      'USER_UPDATED',
      'MFA_ENABLED',
      'MFA_DISABLED',
      'PASSWORD_CHANGED',
      'ACCOUNT_LOCKED',
      'ACCOUNT_UNLOCKED'
    ]
  },
  resourceAccessed: {
    type: String,
    default: null
  },
  ipAddress: {
    type: String,
    default: 'Unknown'
  },
  userAgent: {
    type: String,
    default: 'Unknown'
  },
  status: {
    type: String,
    required: true,
    enum: ['SUCCESS', 'FAILED', 'WARNING', 'CRITICAL']
  },
  encryptedData: {
    type: String,
    required: true
  },
  hash: {
    type: String,
    required: true
  },
  digitalSignature: {
    type: String,
    required: true
  },
  isAnomaly: {
    type: Boolean,
    default: false
  },
  anomalyReason: {
    type: String,
    default: null
  },
  timestamp: {
    type: Date,
    default: Date.now,
    required: true
  }
}, {
  timestamps: true
});

// Index for faster queries
securityLogSchema.index({ userId: 1, timestamp: -1 });
securityLogSchema.index({ action: 1, timestamp: -1 });
securityLogSchema.index({ isAnomaly: 1, timestamp: -1 });
securityLogSchema.index({ status: 1, timestamp: -1 });

module.exports = mongoose.model('SecurityLog', securityLogSchema);