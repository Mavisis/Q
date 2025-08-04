import React, { useState, useEffect } from 'react';
import { Shield, Users, Activity, RefreshCw, AlertTriangle, CheckCircle, Eye, Download, Trash2 } from 'lucide-react';

const AdminDashboard = () => {
  const [overview, setOverview] = useState(null);
  const [companies, setCompanies] = useState([]);
  const [selectedCompany, setSelectedCompany] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState({});

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      
      // Simulate API calls
      const overviewData = {
        total_companies: 25,
        total_connections: 87,
        active_tokens: 82,
        expired_tokens: 5,
        services_breakdown: {
          google: 32,
          microsoft: 28,
          slack: 15,
          notion: 8,
          github: 4
        },
        recent_activity: [
          {
            company_id: 'create-museum',
            company_name: 'CreaTe Museum',
            service: 'google',
            action: 'oauth_completed',
            timestamp: '2025-08-04T09:15:00.000Z',
            status: 'success'
          },
          {
            company_id: 'i-tech-innovations',
            company_name: 'I-TECH',
            service: 'slack',
            action: 'tokens_refreshed',
            timestamp: '2025-08-04T08:30:00.000Z',
            status: 'success'
          },
          {
            company_id: 'demo-company',
            company_name: 'Demo Corp',
            service: 'microsoft',
            action: 'oauth_failed',
            timestamp: '2025-08-04T07:45:00.000Z',
            status: 'error'
          }
        ]
      };

      const companiesData = [
        {
          id: 'create-museum',
          name: 'CreaTe Museum',
          sector: 'Museums and cultural heritage',
          connections: [
            { service: 'google', status: 'active', connected_at: '2025-01-15', expires_at: '2025-09-15' },
            { service: 'slack', status: 'active', connected_at: '2025-02-01', expires_at: null }
          ],
          last_activity: '2025-08-04T09:15:00.000Z'
        },
        {
          id: 'i-tech-innovations',
          name: 'I-TECH',
          sector: 'Technology and innovation',
          connections: [
            { service: 'microsoft', status: 'active', connected_at: '2025-01-20', expires_at: '2025-09-20' },
            { service: 'github', status: 'active', connected_at: '2025-03-01', expires_at: null },
            { service: 'notion', status: 'expired', connected_at: '2025-01-10', expires_at: '2025-08-01' }
          ],
          last_activity: '2025-08-04T08:30:00.000Z'
        }
      ];

      setOverview(overviewData);
      setCompanies(companiesData);
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const refreshTokens = async (companyId, serviceId) => {
    const key = `${companyId}-${serviceId}`;
    setRefreshing(prev => ({ ...prev, [key]: true }));

    try {
      const response = await fetch(`/api/oauth/refresh/${companyId}/${serviceId}`, {
        method: 'POST'
      });
      
      if (response.ok) {
        await loadDashboardData();
      } else {
        throw new Error('Refresh failed');
      }
    } catch (error) {
      console.error('Token refresh failed:', error);
    } finally {
      setRefreshing(prev => ({ ...prev, [key]: false }));
    }
  };

  const revokeAccess = async (companyId, serviceId, companyName, serviceName) => {
    if (!confirm(`Revoke ${serviceName} access for ${companyName}? This action cannot be undone.`)) {
      return;
    }

    try {
      const response = await fetch(`/api/oauth/revoke/${companyId}/${serviceId}`, {
        method: 'POST'
      });
      
      if (response.ok) {
        await loadDashboardData();
      } else {
        throw new Error('Revocation failed');
      }
    } catch (error) {
      console.error('Access revocation failed:', error);
    }
  };

  const getServiceIcon = (service) => {
    const icons = {
      google: '🔵',
      microsoft: '🟠',
      slack: '💬',
      notion: '📝',
      github: '🐙'
    };
    return icons[service] || '🔗';
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'active': return 'text-green-600 bg-green-100';
      case 'expired': return 'text-red-600 bg-red-100';
      case 'error': return 'text-red-600 bg-red-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-4 text-blue-600" />
          <p className="text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center">
              <Shield className="w-8 h-8 text-blue-600 mr-3" />
              <h1 className="text-xl font-semibold text-gray-900">Q Agent OAuth Admin</h1>
            </div>
            <button
              onClick={loadDashboardData}
              className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <RefreshCw className="w-4 h-4 mr-2" />
              Refresh
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Overview Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <Users className="w-8 h-8 text-blue-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Companies</p>
                <p className="text-2xl font-bold text-gray-900">{overview?.total_companies}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <Activity className="w-8 h-8 text-green-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Connections</p>
                <p className="text-2xl font-bold text-gray-900">{overview?.total_connections}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <CheckCircle className="w-8 h-8 text-green-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Active Tokens</p>
                <p className="text-2xl font-bold text-gray-900">{overview?.active_tokens}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <AlertTriangle className="w-8 h-8 text-red-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Expired Tokens</p>
                <p className="text-2xl font-bold text-gray-900">{overview?.expired_tokens}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Services Breakdown */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Services Breakdown</h2>
            <div className="space-y-4">
              {Object.entries(overview?.services_breakdown || {}).map(([service, count]) => (
                <div key={service} className="flex items-center justify-between">
                  <div className="flex items-center">
                    <span className="text-xl mr-3">{getServiceIcon(service)}</span>
                    <span className="font-medium text-gray-900 capitalize">{service}</span>
                  </div>
                  <span className="text-gray-600">{count} connections</span>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Activity */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Recent Activity</h2>
            <div className="space-y-4">
              {overview?.recent_activity?.map((activity, index) => (
                <div key={index} className="flex items-center justify-between py-2">
                  <div className="flex items-center">
                    <span className="text-lg mr-3">{getServiceIcon(activity.service)}</span>
                    <div>
                      <p className="font-medium text-gray-900">{activity.company_name}</p>
                      <p className="text-sm text-gray-600">{activity.action.replace('_', ' ')}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(activity.status)}`}>
                      {activity.status}
                    </span>
                    <p className="text-xs text-gray-500 mt-1">{formatDate(activity.timestamp)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Companies List */}
        <div className="bg-white rounded-lg shadow mt-8">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">Company Integrations</h2>
          </div>
          
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Company
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Connections
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Last Activity
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {companies.map((company) => (
                  <tr key={company.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <div className="text-sm font-medium text-gray-900">{company.name}</div>
                        <div className="text-sm text-gray-500">{company.sector}</div>
                        <div className="text-xs text-gray-400">{company.id}</div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-wrap gap-2">
                        {company.connections.map((conn, index) => (
                          <div key={index} className="flex items-center space-x-2">
                            <span className="text-lg">{getServiceIcon(conn.service)}</span>
                            <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(conn.status)}`}>
                              {conn.status}
                            </span>
                            {conn.expires_at && (
                              <span className="text-xs text-gray-500">
                                Expires {formatDate(conn.expires_at)}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {formatDate(company.last_activity)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex space-x-2">
                        <button
                          onClick={() => setSelectedCompany(selectedCompany?.id === company.id ? null : company)}
                          className="text-blue-600 hover:text-blue-900"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <a
                          href={`/api/oauth/logs/${company.id}`}
                          className="text-green-600 hover:text-green-900"
                        >
                          <Download className="w-4 h-4" />
                        </a>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Company Details Modal/Panel */}
        {selectedCompany && (
          <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50" onClick={() => setSelectedCompany(null)}>
            <div className="relative top-20 mx-auto p-5 border w-11/12 md:w-3/4 lg:w-1/2 shadow-lg rounded-md bg-white" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold text-gray-900">{selectedCompany.name} - Service Management</h3>
                <button
                  onClick={() => setSelectedCompany(null)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  ×
                </button>
              </div>

              <div className="space-y-4">
                <div className="bg-gray-50 p-3 rounded">
                  <p><strong>Company ID:</strong> {selectedCompany.id}</p>
                  <p><strong>Sector:</strong> {selectedCompany.sector}</p>
                  <p><strong>Portal URL:</strong> <a href={`/integrate/${selectedCompany.id}`} className="text-blue-600 hover:underline" target="_blank" rel="noopener noreferrer">https://qagent.ai/integrate/{selectedCompany.id}</a></p>
                </div>

                <div>
                  <h4 className="font-semibold text-gray-900 mb-3">Connected Services</h4>
                  <div className="space-y-3">
                    {selectedCompany.connections.map((conn, index) => (
                      <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                        <div className="flex items-center space-x-3">
                          <span className="text-xl">{getServiceIcon(conn.service)}</span>
                          <div>
                            <p className="font-medium text-gray-900 capitalize">{conn.service}</p>
                            <p className="text-sm text-gray-500">Connected {formatDate(conn.connected_at)}</p>
                            {conn.expires_at && (
                              <p className="text-sm text-gray-500">Expires {formatDate(conn.expires_at)}</p>
                            )}
                          </div>
                        </div>
                        
                        <div className="flex items-center space-x-2">
                          <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(conn.status)}`}>
                            {conn.status}
                          </span>
                          
                          <div className="flex space-x-1">
                            {conn.status === 'expired' && (
                              <button
                                onClick={() => refreshTokens(selectedCompany.id, conn.service)}
                                disabled={refreshing[`${selectedCompany.id}-${conn.service}`]}
                                className="p-1 text-blue-600 hover:text-blue-800 disabled:opacity-50"
                                title="Refresh Token"
                              >
                                <RefreshCw className={`w-4 h-4 ${refreshing[`${selectedCompany.id}-${conn.service}`] ? 'animate-spin' : ''}`} />
                              </button>
                            )}
                            
                            <button
                              onClick={() => revokeAccess(selectedCompany.id, conn.service, selectedCompany.name, conn.service)}
                              className="p-1 text-red-600 hover:text-red-800"
                              title="Revoke Access"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end space-x-3 pt-4 border-t">
                  <a
                    href={`/api/oauth/logs/${selectedCompany.id}`}
                    className="flex items-center px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Download Logs
                  </a>
                  <button
                    onClick={() => setSelectedCompany(null)}
                    className="px-4 py-2 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 transition-colors"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminDashboard;
          