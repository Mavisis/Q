import React, { useState, useEffect } from 'react';
import { Shield, CheckCircle, AlertCircle, ExternalLink, Eye, EyeOff, Trash2, Download, RefreshCw } from 'lucide-react';

const OAuthPortal = () => {
  const [companyId, setCompanyId] = useState('');
  const [connectedServices, setConnectedServices] = useState([]);
  const [showScopes, setShowScopes] = useState({});
  const [loading, setLoading] = useState({});

  // Get company ID from URL path (simulate)
  useEffect(() => {
    const path = window.location.pathname;
    const match = path.match(/\/integrate\/(.+)/);
    if (match) {
      setCompanyId(match[1]);
    } else {
      setCompanyId('demo-company');
    }
    
    // Load existing connections
    loadConnectedServices();
  }, []);

  const services = [
    {
      id: 'google',
      name: 'Google Workspace',
      icon: '🔵',
      color: 'bg-blue-500',
      scopes: [
        'Gmail read/write access',
        'Google Calendar management',
        'Google Drive file access',
        'Contacts read access'
      ],
      description: 'Connect Gmail, Calendar, and Drive for comprehensive productivity integration'
    },
    {
      id: 'microsoft',
      name: 'Microsoft 365',
      icon: '🟠',
      color: 'bg-orange-500',
      scopes: [
        'Outlook email access',
        'Calendar read/write',
        'OneDrive file access',
        'Teams chat access'
      ],
      description: 'Integrate with Outlook, Teams, and OneDrive for seamless collaboration'
    },
    {
      id: 'slack',
      name: 'Slack',
      icon: '💬',
      color: 'bg-purple-500',
      scopes: [
        'Send and receive messages',
        'Read channel information',
        'Access user profiles',
        'Bot interactions'
      ],
      description: 'Enable Q Agent to participate in Slack conversations and notifications'
    },
    {
      id: 'notion',
      name: 'Notion',
      icon: '📝',
      color: 'bg-gray-700',
      scopes: [
        'Read and write pages',
        'Access databases',
        'Create and update content',
        'Search workspace'
      ],
      description: 'Sync with Notion databases and pages for knowledge management'
    },
    {
      id: 'github',
      name: 'GitHub',
      icon: '🐙',
      color: 'bg-gray-800',
      scopes: [
        'Repository access',
        'Issue and PR management',
        'Code review participation',
        'Workflow automation'
      ],
      description: 'Integrate with development workflows and project management'
    }
  ];

  const loadConnectedServices = async () => {
    // Simulate API call
    const mockConnected = [
      { id: 'google', connectedAt: '2025-01-15', lastAccess: '2025-08-04' },
      { id: 'slack', connectedAt: '2025-02-01', lastAccess: '2025-08-03' }
    ];
    setConnectedServices(mockConnected);
  };

  const handleConnect = async (serviceId) => {
    setLoading(prev => ({ ...prev, [serviceId]: true }));
    
    try {
      // Generate PKCE challenge
      const codeVerifier = generateCodeVerifier();
      const codeChallenge = await generateCodeChallenge(codeVerifier);
      
      // Store PKCE verifier
      sessionStorage.setItem('pkce_verifier', codeVerifier);
      sessionStorage.setItem('service_id', serviceId);
      sessionStorage.setItem('company_id', companyId);
      
      // Construct OAuth URL
      const service = services.find(s => s.id === serviceId);
      const authUrl = buildAuthUrl(serviceId, codeChallenge);
      
      // Redirect to OAuth provider
      window.location.href = authUrl;
      
    } catch (error) {
      console.error('OAuth initiation failed:', error);
      setLoading(prev => ({ ...prev, [serviceId]: false }));
    }
  };

  const handleDisconnect = async (serviceId) => {
    if (!confirm('Are you sure you want to disconnect this service? This will revoke all permissions.')) {
      return;
    }
    
    setLoading(prev => ({ ...prev, [serviceId]: true }));
    
    try {
      const response = await fetch(`/api/oauth/revoke/${companyId}/${serviceId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      
      if (response.ok) {
        setConnectedServices(prev => prev.filter(s => s.id !== serviceId));
      }
    } catch (error) {
      console.error('Disconnect failed:', error);
    } finally {
      setLoading(prev => ({ ...prev, [serviceId]: false }));
    }
  };

  const downloadAccessLog = async () => {
    try {
      const response = await fetch(`/api/oauth/logs/${companyId}`);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `qagent-access-log-${companyId}.json`;
      a.click();
    } catch (error) {
      console.error('Log download failed:', error);
    }
  };

  const generateCodeVerifier = () => {
    const array = new Uint8Array(32);
    crypto.getRandomValues(array);
    return btoa(String.fromCharCode(...array))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=/g, '');
  };

  const generateCodeChallenge = async (verifier) => {
    const encoder = new TextEncoder();
    const data = encoder.encode(verifier);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return btoa(String.fromCharCode(...new Uint8Array(digest)))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=/g, '');
  };

  const buildAuthUrl = (serviceId, codeChallenge) => {
    const baseUrls = {
      google: 'https://accounts.google.com/o/oauth2/v2/auth',
      microsoft: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
      slack: 'https://slack.com/oauth/v2/authorize',
      notion: 'https://api.notion.com/v1/oauth/authorize',
      github: 'https://github.com/login/oauth/authorize'
    };

    const params = new URLSearchParams({
      response_type: 'code',
      client_id: `${serviceId}_client_id`, // Replace with actual client IDs
      redirect_uri: `${window.location.origin}/api/oauth/callback`,
      scope: getServiceScopes(serviceId),
      state: JSON.stringify({ company_id: companyId, service_id: serviceId }),
      code_challenge: codeChallenge,
      code_challenge_method: 'S256'
    });

    return `${baseUrls[serviceId]}?${params.toString()}`;
  };

  const getServiceScopes = (serviceId) => {
    const scopes = {
      google: 'https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/calendar https://www.googleapis.com/auth/drive.readonly',
      microsoft: 'https://graph.microsoft.com/mail.read https://graph.microsoft.com/calendars.readwrite',
      slack: 'channels:read chat:write users:read',
      notion: 'read_content write_content',
      github: 'repo user:email'
    };
    return scopes[serviceId] || '';
  };

  const isConnected = (serviceId) => {
    return connectedServices.some(s => s.id === serviceId);
  };

  const toggleScopes = (serviceId) => {
    setShowScopes(prev => ({
      ...prev,
      [serviceId]: !prev[serviceId]
    }));
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="flex items-center justify-center mb-4">
              <Shield className="w-10 h-10 text-blue-600 mr-3" />
              <h1 className="text-3xl font-bold text-gray-900">Q Agent Integration Portal</h1>
            </div>
            <p className="text-gray-600 text-lg">
              Connect your services to enable Q Agent automation for <span className="font-semibold text-blue-600">{companyId}</span>
            </p>
          </div>

          {/* Security Badge */}
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-8">
            <div className="flex items-center">
              <CheckCircle className="w-5 h-5 text-green-600 mr-2" />
              <span className="text-green-800 font-medium">Secure OAuth 2.0 with PKCE</span>
              <span className="text-green-600 ml-2">• GDPR Compliant • AES-256 Encryption</span>
            </div>
          </div>

          {/* Connected Services Summary */}
          {connectedServices.length > 0 && (
            <div className="bg-white rounded-lg shadow-md p-6 mb-8">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-semibold text-gray-900">Connected Services</h2>
                <button
                  onClick={downloadAccessLog}
                  className="flex items-center px-3 py-2 text-sm bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Download Log
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {connectedServices.map(service => {
                  const serviceInfo = services.find(s => s.id === service.id);
                  return (
                    <div key={service.id} className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
                      <div className="flex items-center">
                        <span className="text-2xl mr-3">{serviceInfo?.icon}</span>
                        <div>
                          <p className="font-medium text-gray-900">{serviceInfo?.name}</p>
                          <p className="text-sm text-gray-600">Connected {service.connectedAt}</p>
                        </div>
                      </div>
                      <CheckCircle className="w-5 h-5 text-green-600" />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Available Services */}
          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-6">Available Integrations</h2>
            <div className="space-y-6">
              {services.map(service => {
                const connected = isConnected(service.id);
                const isLoading = loading[service.id];
                const scopesVisible = showScopes[service.id];

                return (
                  <div key={service.id} className="border border-gray-200 rounded-lg p-6 hover:shadow-md transition-shadow">
                    <div className="flex items-start justify-between">
                      <div className="flex items-start space-x-4 flex-1">
                        <div className={`w-12 h-12 ${service.color} rounded-lg flex items-center justify-center text-white text-xl`}>
                          {service.icon}
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center mb-2">
                            <h3 className="text-lg font-semibold text-gray-900 mr-2">{service.name}</h3>
                            {connected && <CheckCircle className="w-5 h-5 text-green-600" />}
                          </div>
                          <p className="text-gray-600 mb-3">{service.description}</p>
                          
                          {/* Scopes Toggle */}
                          <button
                            onClick={() => toggleScopes(service.id)}
                            className="flex items-center text-sm text-blue-600 hover:text-blue-800 mb-3"
                          >
                            {scopesVisible ? <EyeOff className="w-4 h-4 mr-1" /> : <Eye className="w-4 h-4 mr-1" />}
                            {scopesVisible ? 'Hide' : 'Show'} permissions
                          </button>

                          {/* Scopes List */}
                          {scopesVisible && (
                            <div className="bg-gray-50 rounded-lg p-3 mb-3">
                              <p className="text-sm font-medium text-gray-700 mb-2">Requested permissions:</p>
                              <ul className="text-sm text-gray-600 space-y-1">
                                {service.scopes.map((scope, index) => (
                                  <li key={index} className="flex items-center">
                                    <span className="w-2 h-2 bg-blue-500 rounded-full mr-2"></span>
                                    {scope}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex space-x-2 ml-4">
                        {connected ? (
                          <button
                            onClick={() => handleDisconnect(service.id)}
                            disabled={isLoading}
                            className="flex items-center px-4 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white rounded-lg transition-colors"
                          >
                            {isLoading ? (
                              <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                            ) : (
                              <Trash2 className="w-4 h-4 mr-2" />
                            )}
                            Disconnect
                          </button>
                        ) : (
                          <button
                            onClick={() => handleConnect(service.id)}
                            disabled={isLoading}
                            className="flex items-center px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg transition-colors"
                          >
                            {isLoading ? (
                              <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                            ) : (
                              <ExternalLink className="w-4 h-4 mr-2" />
                            )}
                            Connect
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Footer */}
          <div className="text-center mt-8 text-gray-500 text-sm">
            <p>Your data is encrypted and stored securely. You can revoke access at any time.</p>
            <p className="mt-2">
              <a href="#" className="text-blue-600 hover:underline">Privacy Policy</a> • 
              <a href="#" className="text-blue-600 hover:underline ml-2">Terms of Service</a> • 
              <a href="#" className="text-blue-600 hover:underline ml-2">Support</a>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OAuthPortal;