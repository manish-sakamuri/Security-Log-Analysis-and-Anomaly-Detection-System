import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { logsAPI, anomaliesAPI } from '../services/api';
import { Activity, AlertTriangle, Shield, FileText, TrendingUp } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import toast from 'react-hot-toast';

const Dashboard = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState({
    totalLogs: 0,
    anomalies: 0,
    criticalLogs: 0,
    failedLogins: 0,
  });
  const [anomalyStats, setAnomalyStats] = useState({
    totalAnomalies: 0,
    recentAnomalies: 0,
    anomalyTypes: [],
  });
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);

      // Fetch log statistics
      const logsResponse = await logsAPI.getStats();
      setStats(logsResponse.data.stats);

      // Fetch anomaly statistics (only for Admin and Security Analyst)
      if (user?.role !== 'Normal User') {
        const anomalyResponse = await anomaliesAPI.getStats();
        setAnomalyStats(anomalyResponse.data.stats);
      }
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
      toast.error('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  }, [user?.role]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const COLORS = ['#0ea5e9', '#06b6d4', '#14b8a6', '#10b981', '#f59e0b'];

  const statCards = [
    {
      title: 'Total Logs',
      value: stats.totalLogs,
      icon: FileText,
      color: 'bg-blue-500',
      gradient: 'from-blue-500 to-blue-600',
    },
    {
      title: 'Anomalies',
      value: stats.anomalies,
      icon: AlertTriangle,
      color: 'bg-yellow-500',
      gradient: 'from-yellow-500 to-yellow-600',
    },
    {
      title: 'Critical Events',
      value: stats.criticalLogs,
      icon: Shield,
      color: 'bg-red-500',
      gradient: 'from-red-500 to-red-600',
    },
    {
      title: 'Failed Logins',
      value: stats.failedLogins,
      icon: Activity,
      color: 'bg-purple-500',
      gradient: 'from-purple-500 to-purple-600',
    },
  ];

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
          <h1 className="text-3xl font-bold gradient-text mb-2">Dashboard</h1>
          <p className="text-dark-400">Welcome back, {user.username}! ({user.role})</p>
        </div>
        <div className="flex items-center space-x-2 bg-dark-200 px-4 py-2 rounded-lg">
          <Shield className="w-5 h-5 text-primary-600" />
          <span className="font-semibold">Security Level: {user.role === 'Admin' ? 'High' : user.role === 'Security Analyst' ? 'Medium' : 'Standard'}</span>
        </div>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat, index) => (
          <div
            key={index}
            className="card group hover:scale-105 cursor-pointer"
            style={{ animationDelay: `${index * 0.1}s` }}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-dark-400 text-sm font-semibold mb-1">{stat.title}</p>
                <h3 className="text-3xl font-bold">{stat.value}</h3>
              </div>
              <div className={`w-14 h-14 bg-gradient-to-br ${stat.gradient} rounded-xl flex items-center justify-center shadow-lg group-hover:shadow-xl transition-all`}>
                <stat.icon className="w-7 h-7 text-white" />
              </div>
            </div>
            <div className="mt-4 flex items-center text-sm text-green-600">
              <TrendingUp className="w-4 h-4 mr-1" />
              <span>Real-time monitoring</span>
            </div>
          </div>
        ))}
      </div>

      {/* Charts Section (only for Admin and Security Analyst) */}
      {user.role !== 'Normal User' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Anomaly Types Chart */}
          {anomalyStats.anomalyTypes && anomalyStats.anomalyTypes.length > 0 && (
            <div className="card">
              <h3 className="text-xl font-bold mb-4">Anomaly Distribution</h3>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={anomalyStats.anomalyTypes}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={(entry) => `${entry._id}: ${entry.count}`}
                    outerRadius={100}
                    fill="#8884d8"
                    dataKey="count"
                  >
                    {anomalyStats.anomalyTypes.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Activity Overview */}
          <div className="card">
            <h3 className="text-xl font-bold mb-4">Security Overview</h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={[
                { name: 'Total Logs', value: stats.totalLogs },
                { name: 'Anomalies', value: stats.anomalies },
                { name: 'Critical', value: stats.criticalLogs },
                { name: 'Failed Logins', value: stats.failedLogins },
              ]}>
                <CartesianGrid strokeDasharray="3 3" stroke="#3f3f46" />
                <XAxis dataKey="name" stroke="#a1a1aa" />
                <YAxis stroke="#a1a1aa" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#27272a',
                    border: '1px solid #3f3f46',
                    borderRadius: '8px',
                  }}
                />
                <Bar dataKey="value" fill="#0ea5e9" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Security Features */}
      <div className="card">
        <h3 className="text-xl font-bold mb-4 flex items-center">
          <Shield className="w-6 h-6 mr-2 text-primary-600" />
          Active Security Features
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            { name: 'AES-256 Encryption', status: 'Active', color: 'green' },
            { name: 'Digital Signatures', status: 'Active', color: 'green' },
            { name: 'SHA-256 Hashing', status: 'Active', color: 'green' },
            { name: 'RBAC Enforcement', status: 'Active', color: 'green' },
            { name: 'Anomaly Detection', status: 'Active', color: 'green' },
            { name: 'MFA Support', status: user.mfaEnabled ? 'Enabled' : 'Disabled', color: user.mfaEnabled ? 'green' : 'yellow' },
          ].map((feature, index) => (
            <div
              key={index}
              className="flex items-center justify-between bg-dark-200 p-3 rounded-lg"
            >
              <span className="font-semibold">{feature.name}</span>
              <span className={`badge badge-${feature.color === 'green' ? 'success' : 'warning'}`}>
                {feature.status}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Activity Note */}
      <div className="bg-primary-50 border border-primary-200 rounded-lg p-4">
        <p className="text-sm text-primary-800">
          <strong>Note:</strong> All security logs are encrypted using AES-256, hashed with SHA-256, 
          and digitally signed for integrity verification. Anomaly detection runs in real-time.
        </p>
      </div>
    </div>
  );
};

export default Dashboard;