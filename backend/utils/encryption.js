const crypto = require('crypto');

// Encryption Configuration
const ALGORITHM = process.env.ENCRYPTION_ALGORITHM || 'aes-256-cbc';
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'defaultkey12345678901234567890'; // Must be 32 characters for AES-256

// Ensure key is exactly 32 bytes for AES-256
const getEncryptionKey = () => {
  const key = Buffer.from(ENCRYPTION_KEY.padEnd(32, '0').slice(0, 32));
  return key;
};

/**
 * Encrypt data using AES-256-CBC
 * @param {string} text - Plain text to encrypt
 * @returns {object} - Object containing encrypted data and IV
 */
const encrypt = (text) => {
  try {
    // Generate random initialization vector (IV)
    const iv = crypto.randomBytes(16);
    
    // Create cipher
    const cipher = crypto.createCipheriv(ALGORITHM, getEncryptionKey(), iv);
    
    // Encrypt the data
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    // Return encrypted data with IV (needed for decryption)
    return {
      iv: iv.toString('hex'),
      encryptedData: encrypted
    };
  } catch (error) {
    throw new Error(`Encryption failed: ${error.message}`);
  }
};

/**
 * Decrypt data using AES-256-CBC
 * @param {string} encryptedData - Encrypted data in hex format
 * @param {string} ivHex - Initialization vector in hex format
 * @returns {string} - Decrypted plain text
 */
const decrypt = (encryptedData, ivHex) => {
  try {
    // Convert IV from hex to buffer
    const iv = Buffer.from(ivHex, 'hex');
    
    // Create decipher
    const decipher = crypto.createDecipheriv(ALGORITHM, getEncryptionKey(), iv);
    
    // Decrypt the data
    let decrypted = decipher.update(encryptedData, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  } catch (error) {
    throw new Error(`Decryption failed: ${error.message}`);
  }
};

/**
 * Generate SHA-256 hash of data
 * @param {string} data - Data to hash
 * @returns {string} - Hash in hex format
 */
const generateHash = (data) => {
  return crypto.createHash('sha256').update(data).digest('hex');
};

/**
 * Generate digital signature using HMAC-SHA256
 * @param {string} data - Data to sign
 * @param {string} privateKey - Private key for signing
 * @returns {string} - Digital signature in hex format
 */
const generateDigitalSignature = (data, privateKey = null) => {
  const key = privateKey || getEncryptionKey().toString('hex');
  return crypto.createHmac('sha256', key).update(data).digest('hex');
};

/**
 * Verify digital signature
 * @param {string} data - Original data
 * @param {string} signature - Signature to verify
 * @param {string} privateKey - Private key used for signing
 * @returns {boolean} - True if signature is valid
 */
const verifyDigitalSignature = (data, signature, privateKey = null) => {
  const key = privateKey || getEncryptionKey().toString('hex');
  const expectedSignature = crypto.createHmac('sha256', key).update(data).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature));
};

/**
 * Encode data to Base64
 * @param {string} data - Data to encode
 * @returns {string} - Base64 encoded string
 */
const encodeBase64 = (data) => {
  return Buffer.from(data).toString('base64');
};

/**
 * Decode data from Base64
 * @param {string} encodedData - Base64 encoded string
 * @returns {string} - Decoded string
 */
const decodeBase64 = (encodedData) => {
  return Buffer.from(encodedData, 'base64').toString('utf8');
};

/**
 * Generate random salt for password hashing
 * @param {number} length - Length of salt
 * @returns {string} - Random salt in hex format
 */
const generateSalt = (length = 16) => {
  return crypto.randomBytes(length).toString('hex');
};

module.exports = {
  encrypt,
  decrypt,
  generateHash,
  generateDigitalSignature,
  verifyDigitalSignature,
  encodeBase64,
  decodeBase64,
  generateSalt
};