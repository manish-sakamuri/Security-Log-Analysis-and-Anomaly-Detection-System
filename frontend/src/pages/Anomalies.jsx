import { useState, useEffect, useCallback } from 'react';
import { anomaliesAPI } from '../services/api';
import { AlertTriangle, Shield, Activity, RefreshCw, Info } from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';

const Anomalies = () => {
  const [anomalies, setAnomalies] = useState([]);
  const [stats, setStats] = useState(null);
  const [rules, setRules] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);

      // Fetch anomalies
      const anomaliesResponse = await anomaliesAPI.getAll({ limit: 100 });
      setAnomalies(anomaliesResponse.data.anomalies);

      // Fetch statistics
      const statsResponse = await anomaliesAPI.getStats();
      setStats(statsResponse.data.stats);

      // Fetch rules
      const rulesResponse = await anomaliesAPI.getRules();
      setRules(rulesResponse.data.rules);
    } catch (error) {
      console.error('Error fetching anomalies:', error);
      toast.error('Failed to load anomaly data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const getSeverityColor = (status) => {
    const colors = {
      CRITICAL: 'text-red-600 bg-red-100 border-red-300',
      WARNING: 'text-yellow-600 bg-yellow-100 border-yellow-300',
      FAILED: 'text-orange-600 bg-orange-100 border-orange-300',
    };
    return colors[status] || 'text-blue-600 bg-blue-100 border-blue-300';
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
          <h1 className="text-3xl font-bold gradient-text mb-2">Anomaly Detection</h1>
          <p className="text-dark-400">Real-time security anomaly monitoring</p>
        </div>
        <button
          onClick={fetchData}
          className="btn-primary flex items-center space-x-2"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Statistics Cards */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="card bg-gradient-to-br from-red-500 to-red-600 text-white">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-red-100 text-sm font-semibold mb-1">Total Anomalies</p>
                <h3 className="text-4xl font-bold">{stats.totalAnomalies}</h3>
              </div>
              <AlertTriangle className="w-12 h-12 text-red-200" />
            </div>
          </div>

          <div className="card bg-gradient-to-br from-yellow-500 to-yellow-600 text-white">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-yellow-100 text-sm font-semibold mb-1">Last 24 Hours</p>
                <h3 className="text-4xl font-bold">{stats.recentAnomalies}</h3>
              </div>
              <Activity className="w-12 h-12 text-yellow-200" />
            </div>
          </div>

          <div className="card bg-gradient-to-br from-blue-500 to-blue-600 text-white">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-blue-100 text-sm font-semibold mb-1">Anomaly Types</p>
                <h3 className="text-4xl font-bold">{stats.anomalyTypes?.length || 0}</h3>
              </div>
              <Shield className="w-12 h-12 text-blue-200" />
            </div>
          </div>
        </div>
      )}

      {/* Detection Rules */}
      {rules && (
        <div className="card">
          <h3 className="text-xl font-bold mb-4 flex items-center">
            <Info className="w-6 h-6 mr-2 text-primary-600" />
            Active Detection Rules
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-dark-200 p-4 rounded-lg">
              <h4 className="font-semibold mb-2">Failed Login Detection</h4>
              <p className="text-sm text-dark-400">
                Triggers after <strong>{rules.maxFailedLogins}</strong> failed attempts within{' '}
                <strong>{rules.failedLoginWindow}</strong>
              </p>
            </div>

            <div className="bg-dark-200 p-4 rounded-lg">
              <h4 className="font-semibold mb-2">OTP Failure Detection</h4>
              <p className="text-sm text-dark-400">
                Triggers after <strong>{rules.maxOtpFailures}</strong> OTP failures within{' '}
                <strong>{rules.otpFailureWindow}</strong>
              </p>
            </div>

            <div className="bg-dark-200 p-4 rounded-lg">
              <h4 className="font-semibold mb-2">Unusual Access Hours</h4>
              <p className="text-sm text-dark-400">
                Detects access between <strong>{rules.unusualHourStart}</strong> and{' '}
                <strong>{rules.unusualHourEnd}</strong>
              </p>
            </div>

            <div className="bg-dark-200 p-4 rounded-lg">
              <h4 className="font-semibold mb-2">Rapid Access Attempts</h4>
              <p className="text-sm text-dark-400">
                Triggers after <strong>{rules.maxAccessAttempts}</strong> attempts within{' '}
                <strong>{rules.accessAttemptWindow}</strong>
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Anomalies List */}
      <div className="card">
        <h3 className="text-xl font-bold mb-4">Detected Anomalies</h3>
        {anomalies.length === 0 ? (
          <div className="text-center py-12">
            <Shield className="w-16 h-16 mx-auto mb-4 text-green-500" />
            <h4 className="text-xl font-bold mb-2">No Anomalies Detected</h4>
            <p className="text-dark-400">System is operating normally</p>
          </div>
        ) : (
          <div className="space-y-4">
            {anomalies.map((anomaly) => (
              <div
                key={anomaly._id}
                className={`border-2 rounded-lg p-4 ${getSeverityColor(anomaly.status)}`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-3 mb-2">
                      <AlertTriangle className="w-5 h-5" />
                      <h4 className="font-bold text-lg">{anomaly.action}</h4>
                      <span className="badge badge-danger text-xs">ANOMALY</span>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm mt-3">
                      <div>
                        <span className="font-semibold">User:</span> {anomaly.username}
                      </div>
                      <div>
                        <span className="font-semibold">Status:</span> {anomaly.status}
                      </div>
                      <div>
                        <span className="font-semibold">IP:</span> {anomaly.ipAddress || 'N/A'}
                      </div>
                      <div>
                        <span className="font-semibold">Time:</span>{' '}
                        {anomaly.timestamp ? format(new Date(anomaly.timestamp), 'MMM dd, HH:mm') : 'N/A'}
                      </div>
                    </div>
                    {anomaly.anomalyReason && (
                      <div className="mt-3 p-2 bg-white/50 rounded">
                        <span className="font-semibold text-xs">Reason:</span>{' '}
                        <span className="text-sm">{anomaly.anomalyReason}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Security Information */}
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
        <h4 className="font-bold text-yellow-900 mb-2">⚠️ Anomaly Detection Information</h4>
        <ul className="text-sm text-yellow-800 space-y-1">
          <li>• Rule-based anomaly detection runs in real-time on all security events</li>
          <li>• Detected anomalies are automatically flagged and logged for investigation</li>
          <li>• Multiple failed attempts may result in automatic account lockout</li>
          <li>• Admins can configure detection rules and thresholds</li>
          <li>• All anomalies are encrypted and digitally signed like regular logs</li>
        </ul>
      </div>
    </div>
  );
};

export default Anomalies;