import { useState, useEffect } from 'react';
import { usersAPI } from '../services/api';
import { Users as UsersIcon, Lock, Unlock, Trash2, RefreshCw } from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';

const Users = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const response = await usersAPI.getAll();
      setUsers(response.data.users);
    } catch (error) {
      console.error('Error fetching users:', error);
      toast.error('Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  const handleUnlockUser = async (userId, username) => {
    if (!window.confirm(`Unlock account for ${username}?`)) {
      return;
    }

    try {
      await usersAPI.unlock(userId);
      toast.success(`Account unlocked for ${username}`);
      fetchUsers();
    } catch (error) {
      console.error('Error unlocking user:', error);
      toast.error('Failed to unlock account');
    }
  };

  const handleDeleteUser = async (userId, username) => {
    if (!window.confirm(`Delete user ${username}? This action cannot be undone.`)) {
      return;
    }

    try {
      await usersAPI.delete(userId);
      toast.success(`User ${username} deleted`);
      fetchUsers();
    } catch (error) {
      console.error('Error deleting user:', error);
      toast.error(error.response?.data?.message || 'Failed to delete user');
    }
  };

  const getRoleBadge = (role) => {
    const badges = {
      'Admin': 'badge-danger',
      'Security Analyst': 'badge-warning',
      'Normal User': 'badge-info',
    };
    return badges[role] || 'badge-info';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="spinner"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold gradient-text mb-2">User Management</h1>
          <p className="text-dark-400">Manage system users and permissions</p>
        </div>
        <button
          onClick={fetchUsers}
          className="btn-primary flex items-center space-x-2"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="card">
          <p className="text-dark-400 text-sm font-semibold mb-1">Total Users</p>
          <h3 className="text-3xl font-bold">{users.length}</h3>
        </div>
        <div className="card">
          <p className="text-dark-400 text-sm font-semibold mb-1">Admins</p>
          <h3 className="text-3xl font-bold text-red-600">
            {users.filter(u => u.role === 'Admin').length}
          </h3>
        </div>
        <div className="card">
          <p className="text-dark-400 text-sm font-semibold mb-1">Security Analysts</p>
          <h3 className="text-3xl font-bold text-yellow-600">
            {users.filter(u => u.role === 'Security Analyst').length}
          </h3>
        </div>
        <div className="card">
          <p className="text-dark-400 text-sm font-semibold mb-1">Locked Accounts</p>
          <h3 className="text-3xl font-bold text-orange-600">
            {users.filter(u => u.accountLocked).length}
          </h3>
        </div>
      </div>

      {/* Users Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar">
          <table className="table">
            <thead>
              <tr>
                <th>Username</th>
                <th>Role</th>
                <th>MFA</th>
                <th>Account Status</th>
                <th>Failed Attempts</th>
                <th>Last Login</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.length === 0 ? (
                <tr>
                  <td colSpan="8" className="text-center py-8 text-dark-400">
                    <UsersIcon className="w-12 h-12 mx-auto mb-2 opacity-50" />
                    No users found
                  </td>
                </tr>
              ) : (
                users.map((user) => (
                  <tr key={user._id} className={user.accountLocked ? 'bg-red-50' : ''}>
                    <td className="font-semibold">{user.username}</td>
                    <td>
                      <span className={`badge ${getRoleBadge(user.role)}`}>
                        {user.role}
                      </span>
                    </td>
                    <td>
                      {user.mfaEnabled ? (
                        <span className="badge badge-success">Enabled</span>
                      ) : (
                        <span className="badge badge-info">Disabled</span>
                      )}
                    </td>
                    <td>
                      {user.accountLocked ? (
                        <span className="badge badge-danger flex items-center space-x-1 w-fit">
                          <Lock className="w-3 h-3" />
                          <span>Locked</span>
                        </span>
                      ) : (
                        <span className="badge badge-success flex items-center space-x-1 w-fit">
                          <Unlock className="w-3 h-3" />
                          <span>Active</span>
                        </span>
                      )}
                    </td>
                    <td>
                      <span className={user.failedLoginAttempts > 0 ? 'text-red-600 font-bold' : ''}>
                        {user.failedLoginAttempts}
                      </span>
                    </td>
                    <td className="text-sm text-dark-400">
                      {user.lastLogin ? format(new Date(user.lastLogin), 'MMM dd, HH:mm') : 'Never'}
                    </td>
                    <td className="text-sm text-dark-400">
                      {format(new Date(user.createdAt), 'MMM dd, yyyy')}
                    </td>
                    <td>
                      <div className="flex items-center space-x-2">
                        {user.accountLocked && (
                          <button
                            onClick={() => handleUnlockUser(user._id, user.username)}
                            className="btn-success text-xs px-3 py-1 flex items-center space-x-1"
                            title="Unlock Account"
                          >
                            <Unlock className="w-3 h-3" />
                            <span>Unlock</span>
                          </button>
                        )}
                        <button
                          onClick={() => handleDeleteUser(user._id, user.username)}
                          className="btn-danger text-xs px-3 py-1 flex items-center space-x-1"
                          title="Delete User"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Info */}
      <div className="bg-primary-50 border border-primary-200 rounded-lg p-4">
        <h4 className="font-bold text-primary-900 mb-2">👥 User Management Information</h4>
        <ul className="text-sm text-primary-800 space-y-1">
          <li>• Accounts are automatically locked after 5 failed login attempts</li>
          <li>• Admins can manually unlock locked accounts</li>
          <li>• All user management actions are logged in the security logs</li>
          <li>• Role-based access control (RBAC) enforces permissions</li>
          <li>• User passwords are hashed using bcrypt with salt</li>
        </ul>
      </div>
    </div>
  );
};

export default Users;