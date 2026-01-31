import { useState, useEffect, useCallback } from 'react';
import { logsAPI } from '../services/api';
import { FileText, CheckCircle, XCircle, AlertTriangle, Shield, RefreshCw, Search } from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';

const Logs = () => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    action: '',
    status: '',
    isAnomaly: '',
    limit: 50,
  });
  const [verifyingLog, setVerifyingLog] = useState(null);

  const fetchLogs = useCallback(async () => {
    try {
      setLoading(true);
      const response = await logsAPI.getAll(filters);
      setLogs(response.data.logs);
    } catch (error) {
      console.error('Error fetching logs:', error);
      toast.error('Failed to load logs');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const verifyLogIntegrity = async (logId) => {
    try {
      setVerifyingLog(logId);
      const response = await logsAPI.verify(logId);
      const { verification } = response.data;
      
      if (verification.integrityVerified) {
        toast.success('✅ Log integrity verified successfully!');
      } else {
        toast.error('❌ Log integrity verification failed!');
      }
    } catch (error) {
      console.error('Error verifying log:', error);
      toast.error('Failed to verify log integrity');
    } finally {
      setVerifyingLog(null);
    }
  };

  const getStatusBadge = (status) => {
    const badges = {
      SUCCESS: 'badge-success',
      FAILED: 'badge-danger',
      WARNING: 'badge-warning',
      CRITICAL: 'badge-danger',
    };
    return badges[status] || 'badge-info';
  };

  const getActionIcon = (action) => {
    if (action.includes('LOGIN')) return '🔐';
    if (action.includes('OTP')) return '🔑';
    if (action.includes('RESOURCE')) return '📁';
    if (action.includes('USER')) return '👤';
    if (action.includes('MFA')) return '📱';
    return '📝';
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
          <h1 className="text-3xl font-bold gradient-text mb-2">Security Logs</h1>
          <p className="text-dark-400">View and analyze encrypted security logs</p>
        </div>
        <button
          onClick={fetchLogs}
          className="btn-primary flex items-center space-x-2"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Filters */}
      <div className="card">
        <h3 className="text-lg font-bold mb-4 flex items-center">
          <Search className="w-5 h-5 mr-2 text-primary-600" />
          Filter Logs
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-semibold mb-2">Action</label>
            <select
              value={filters.action}
              onChange={(e) => setFilters({ ...filters, action: e.target.value })}
              className="input"
            >
              <option value="">All Actions</option>
              <option value="LOGIN_SUCCESS">Login Success</option>
              <option value="LOGIN_FAILED">Login Failed</option>
              <option value="OTP_VERIFY_SUCCESS">OTP Success</option>
              <option value="OTP_VERIFY_FAILED">OTP Failed</option>
              <option value="RESOURCE_ACCESS">Resource Access</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold mb-2">Status</label>
            <select
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              className="input"
            >
              <option value="">All Status</option>
              <option value="SUCCESS">Success</option>
              <option value="FAILED">Failed</option>
              <option value="WARNING">Warning</option>
              <option value="CRITICAL">Critical</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold mb-2">Anomaly</label>
            <select
              value={filters.isAnomaly}
              onChange={(e) => setFilters({ ...filters, isAnomaly: e.target.value })}
              className="input"
            >
              <option value="">All Logs</option>
              <option value="true">Anomalies Only</option>
              <option value="false">Normal Logs</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold mb-2">Limit</label>
            <select
              value={filters.limit}
              onChange={(e) => setFilters({ ...filters, limit: parseInt(e.target.value) })}
              className="input"
            >
              <option value="25">25 logs</option>
              <option value="50">50 logs</option>
              <option value="100">100 logs</option>
              <option value="200">200 logs</option>
            </select>
          </div>
        </div>
      </div>

      {/* Logs Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar">
          <table className="table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>User</th>
                <th>Action</th>
                <th>Status</th>
                <th>Resource</th>
                <th>Anomaly</th>
                <th>Signature</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {logs.length === 0 ? (
                <tr>
                  <td colSpan="8" className="text-center py-8 text-dark-400">
                    <FileText className="w-12 h-12 mx-auto mb-2 opacity-50" />
                    No logs found
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log._id} className={log.isAnomaly ? 'bg-red-50' : ''}>
                    <td className="text-sm">
                      {log.timestamp ? format(new Date(log.timestamp), 'yyyy-MM-dd HH:mm:ss') : 'N/A'}
                    </td>
                    <td className="font-semibold">{log.username}</td>
                    <td>
                      <div className="flex items-center space-x-2">
                        <span>{getActionIcon(log.action)}</span>
                        <span className="text-sm">{log.action}</span>
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${getStatusBadge(log.status)}`}>
                        {log.status}
                      </span>
                    </td>
                    <td className="text-sm text-dark-400">
                      {log.resourceAccessed || '-'}
                    </td>
                    <td>
                      {log.isAnomaly ? (
                        <div className="flex items-center space-x-1 text-red-600">
                          <AlertTriangle className="w-4 h-4" />
                          <span className="text-xs font-semibold">Yes</span>
                        </div>
                      ) : (
                        <span className="text-xs text-dark-400">No</span>
                      )}
                    </td>
                    <td>
                      {log.signatureValid ? (
                        <CheckCircle className="w-5 h-5 text-green-600" title="Valid Signature" />
                      ) : (
                        <XCircle className="w-5 h-5 text-red-600" title="Invalid Signature" />
                      )}
                    </td>
                    <td>
                      <button
                        onClick={() => verifyLogIntegrity(log._id)}
                        disabled={verifyingLog === log._id}
                        className="btn-secondary text-xs px-3 py-1 flex items-center space-x-1"
                        title="Verify Log Integrity"
                      >
                        {verifyingLog === log._id ? (
                          <div className="spinner" style={{ width: '16px', height: '16px', borderWidth: '2px' }}></div>
                        ) : (
                          <>
                            <Shield className="w-3 h-3" />
                            <span>Verify</span>
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Info Box */}
      <div className="bg-primary-50 border border-primary-200 rounded-lg p-4">
        <h4 className="font-bold text-primary-900 mb-2">🔒 Log Security Information</h4>
        <ul className="text-sm text-primary-800 space-y-1">
          <li>• All logs are encrypted using AES-256-CBC encryption</li>
          <li>• Each log has a SHA-256 hash for integrity verification</li>
          <li>• Digital signatures (HMAC-SHA256) ensure authenticity and non-repudiation</li>
          <li>• Encrypted data is Base64 encoded for safe storage and transmission</li>
          <li>• Click &quot;Verify&quot; to check log integrity and signature validity</li>
        </ul>
      </div>
    </div>
  );
};

export default Logs;