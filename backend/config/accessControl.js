/**
 * Access Control Matrix / Access Control List (ACL)
 * Defines role-based permissions for resources
 */

const roles = {
  ADMIN: 'Admin',
  SECURITY_ANALYST: 'Security Analyst',
  NORMAL_USER: 'Normal User'
};

// Define resources in the system
const resources = {
  USERS: 'users',
  LOGS: 'logs',
  ANOMALIES: 'anomalies',
  SYSTEM_SETTINGS: 'system_settings',
  REPORTS: 'reports',
  OWN_PROFILE: 'own_profile'
};

// Define actions
const actions = {
  CREATE: 'create',
  READ: 'read',
  UPDATE: 'update',
  DELETE: 'delete',
  MANAGE: 'manage'
};

/**
 * Access Control Matrix
 * Maps roles to their permissions on resources
 */
const accessControlMatrix = {
  [roles.ADMIN]: {
    [resources.USERS]: [actions.CREATE, actions.READ, actions.UPDATE, actions.DELETE, actions.MANAGE],
    [resources.LOGS]: [actions.CREATE, actions.READ, actions.UPDATE, actions.DELETE],
    [resources.ANOMALIES]: [actions.CREATE, actions.READ, actions.UPDATE, actions.DELETE],
    [resources.SYSTEM_SETTINGS]: [actions.READ, actions.UPDATE, actions.MANAGE],
    [resources.REPORTS]: [actions.CREATE, actions.READ, actions.UPDATE, actions.DELETE],
    [resources.OWN_PROFILE]: [actions.READ, actions.UPDATE]
  },
  [roles.SECURITY_ANALYST]: {
    [resources.USERS]: [actions.READ],
    [resources.LOGS]: [actions.CREATE, actions.READ],
    [resources.ANOMALIES]: [actions.CREATE, actions.READ, actions.UPDATE],
    [resources.SYSTEM_SETTINGS]: [actions.READ],
    [resources.REPORTS]: [actions.CREATE, actions.READ],
    [resources.OWN_PROFILE]: [actions.READ, actions.UPDATE]
  },
  [roles.NORMAL_USER]: {
    [resources.USERS]: [],
    [resources.LOGS]: [actions.READ], // Can only read own logs
    [resources.ANOMALIES]: [],
    [resources.SYSTEM_SETTINGS]: [],
    [resources.REPORTS]: [actions.READ], // Can only read limited reports
    [resources.OWN_PROFILE]: [actions.READ, actions.UPDATE]
  }
};

/**
 * Check if a role has permission to perform an action on a resource
 * @param {string} role - User's role
 * @param {string} resource - Resource being accessed
 * @param {string} action - Action being performed
 * @returns {boolean} - True if authorized
 */
const isAuthorized = (role, resource, action) => {
  if (!accessControlMatrix[role]) {
    return false;
  }
  
  if (!accessControlMatrix[role][resource]) {
    return false;
  }
  
  return accessControlMatrix[role][resource].includes(action);
};

/**
 * Get all permissions for a role
 * @param {string} role - User's role
 * @returns {object} - Object containing all permissions
 */
const getRolePermissions = (role) => {
  return accessControlMatrix[role] || {};
};

/**
 * Check if user can access specific resource based on ownership
 * @param {string} role - User's role
 * @param {string} resource - Resource being accessed
 * @param {string} action - Action being performed
 * @param {string} userId - Current user's ID
 * @param {string} resourceOwnerId - Owner of the resource
 * @returns {boolean} - True if authorized
 */
const canAccessResource = (role, resource, action, userId, resourceOwnerId) => {
  // Admin has full access
  if (role === roles.ADMIN) {
    return isAuthorized(role, resource, action);
  }
  
  // Security Analyst can access logs and anomalies
  if (role === roles.SECURITY_ANALYST && 
      (resource === resources.LOGS || resource === resources.ANOMALIES)) {
    return isAuthorized(role, resource, action);
  }
  
  // Normal users can only access their own resources
  if (role === roles.NORMAL_USER) {
    if (userId === resourceOwnerId) {
      return isAuthorized(role, resource, action);
    }
    return false;
  }
  
  return isAuthorized(role, resource, action);
};

module.exports = {
  roles,
  resources,
  actions,
  accessControlMatrix,
  isAuthorized,
  getRolePermissions,
  canAccessResource
};