const { isAuthorized, canAccessResource } = require('../config/accessControl');

/**
 * Middleware to check resource access permission
 */
const checkPermission = (resource, action) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'User not authenticated'
      });
    }

    const userRole = req.user.role;
    const userId = req.user._id.toString();
    
    // Get resource owner ID from request params or body
    const resourceOwnerId = req.params.userId || req.body.userId || userId;

    // Check if user has permission
    const hasPermission = canAccessResource(
      userRole,
      resource,
      action,
      userId,
      resourceOwnerId
    );

    if (!hasPermission) {
      return res.status(403).json({
        success: false,
        message: `Access denied. You do not have permission to ${action} ${resource}`
      });
    }

    next();
  };
};

/**
 * Middleware to check if user can access specific user data
 */
const checkUserAccess = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'User not authenticated'
    });
  }

  const requestedUserId = req.params.userId || req.params.id;
  const currentUserId = req.user._id.toString();
  const userRole = req.user.role;

  // Admin can access any user data
  if (userRole === 'Admin') {
    return next();
  }

  // Security Analyst can view user data but not modify
  if (userRole === 'Security Analyst' && req.method === 'GET') {
    return next();
  }

  // Users can only access their own data
  if (requestedUserId && requestedUserId !== currentUserId) {
    return res.status(403).json({
      success: false,
      message: 'Access denied. You can only access your own data.'
    });
  }

  next();
};

/**
 * Middleware to log access attempts
 */
const logAccess = (resource) => {
  return async (req, res, next) => {
    try {
      const { createSecurityLog } = require('../services/securityLogService');
      
      if (req.user) {
        await createSecurityLog({
          userId: req.user._id,
          username: req.user.username,
          action: 'RESOURCE_ACCESS',
          resourceAccessed: resource,
          ipAddress: req.ip || req.connection.remoteAddress,
          userAgent: req.headers['user-agent'],
          status: 'SUCCESS'
        });
      }
    } catch (error) {
      console.error('Error logging access:', error);
    }
    
    next();
  };
};

module.exports = {
  checkPermission,
  checkUserAccess,
  logAccess
};