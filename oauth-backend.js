const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const axios = require('axios');
const { SecretsManagerClient, CreateSecretCommand, GetSecretValueCommand, UpdateSecretCommand, DeleteSecretCommand } = require('@aws-sdk/client-secrets-manager');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3001;

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json());

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});
app.use('/api/', limiter);

// AWS Secrets Manager client
const secretsClient = new SecretsManagerClient({
  region: process.env.AWS_REGION || 'us-east-1'
});

// OAuth service configurations
const OAUTH_CONFIGS = {
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    tokenUrl: 'https://oauth2.googleapis.com/token',
    revokeUrl: 'https://oauth2.googleapis.com/revoke',
    userInfoUrl: 'https://www.googleapis.com/oauth2/v2/userinfo'
  },
  microsoft: {
    clientId: process.env.MICROSOFT_CLIENT_ID,
    clientSecret: process.env.MICROSOFT_CLIENT_SECRET,
    tokenUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
    revokeUrl: 'https://graph.microsoft.com/v1.0/me/revokeSignInSessions',
    userInfoUrl: 'https://graph.microsoft.com/v1.0/me'
  },
  slack: {
    clientId: process.env.SLACK_CLIENT_ID,
    clientSecret: process.env.SLACK_CLIENT_SECRET,
    tokenUrl: 'https://slack.com/api/oauth.v2.access',
    revokeUrl: 'https://slack.com/api/auth.revoke',
    userInfoUrl: 'https://slack.com/api/users.identity'
  },
  notion: {
    clientId: process.env.NOTION_CLIENT_ID,
    clientSecret: process.env.NOTION_CLIENT_SECRET,
    tokenUrl: 'https://api.notion.com/v1/oauth/token',
    revokeUrl: null, // Notion doesn't support token revocation
    userInfoUrl: 'https://api.notion.com/v1/users/me'
  },
  github: {
    clientId: process.env.GITHUB_CLIENT_ID,
    clientSecret: process.env.GITHUB_CLIENT_SECRET,
    tokenUrl: 'https://github.com/login/oauth/access_token',
    revokeUrl: 'https://api.github.com/applications/{client_id}/grant',
    userInfoUrl: 'https://api.github.com/user'
  }
};

// Encryption utilities
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || crypto.randomBytes(32);
const IV_LENGTH = 16;

function encrypt(text) {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipher('aes-256-cbc', ENCRYPTION_KEY);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return iv.toString('hex') + ':' + encrypted;
}

function decrypt(text) {
  const textParts = text.split(':');
  const iv = Buffer.from(textParts.shift(), 'hex');
  const encryptedText = textParts.join(':');
  const decipher = crypto.createDecipher('aes-256-cbc', ENCRYPTION_KEY);
  let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

// Logging utility
function logActivity(companyId, serviceId, action, metadata = {}) {
  const logEntry = {
    timestamp: new Date().toISOString(),
    companyId,
    serviceId,
    action,
    metadata,
    ip: metadata.ip || 'unknown'
  };
  
  console.log('OAUTH_ACTIVITY:', JSON.stringify(logEntry));
  
  // Store in database or logging service
  // Implementation depends on your logging infrastructure
}

// Token storage utilities
async function storeTokens(companyId, serviceId, tokens, scopes, userInfo) {
  const secretName = `qagent-oauth/${companyId}/${serviceId}`;
  
  const secretData = {
    access_token: encrypt(tokens.access_token),
    refresh_token: tokens.refresh_token ? encrypt(tokens.refresh_token) : null,
    expires_at: tokens.expires_in ? new Date(Date.now() + tokens.expires_in * 1000).toISOString() : null,
    scopes: scopes,
    user_info: userInfo,
    created_at: new Date().toISOString(),
    last_access: new Date().toISOString()
  };

  try {
    const command = new CreateSecretCommand({
      Name: secretName,
      SecretString: JSON.stringify(secretData),
      Description: `OAuth tokens for ${serviceId} service for company ${companyId}`
    });
    
    await secretsClient.send(command);
    logActivity(companyId, serviceId, 'tokens_stored');
  } catch (error) {
    if (error.name === 'ResourceExistsException') {
      // Update existing secret
      const updateCommand = new UpdateSecretCommand({
        SecretId: secretName,
        SecretString: JSON.stringify(secretData)
      });
      await secretsClient.send(updateCommand);
      logActivity(companyId, serviceId, 'tokens_updated');
    } else {
      throw error;
    }
  }
}

async function getTokens(companyId, serviceId) {
  const secretName = `qagent-oauth/${companyId}/${serviceId}`;
  
  try {
    const command = new GetSecretValueCommand({
      SecretId: secretName
    });
    
    const response = await secretsClient.send(command);
    const secretData = JSON.parse(response.SecretString);
    
    // Decrypt tokens
    secretData.access_token = decrypt(secretData.access_token);
    if (secretData.refresh_token) {
      secretData.refresh_token = decrypt(secretData.refresh_token);
    }
    
    logActivity(companyId, serviceId, 'tokens_accessed');
    return secretData;
  } catch (error) {
    if (error.name === 'ResourceNotFoundException') {
      return null;
    }
    throw error;
  }
}

async function deleteTokens(companyId, serviceId) {
  const secretName = `qagent-oauth/${companyId}/${serviceId}`;
  
  try {
    const command = new DeleteSecretCommand({
      SecretId: secretName,
      ForceDeleteWithoutRecovery: true
    });
    
    await secretsClient.send(command);
    logActivity(companyId, serviceId, 'tokens_deleted');
  } catch (error) {
    if (error.name !== 'ResourceNotFoundException') {
      throw error;
    }
  }
}

// OAuth callback handler
app.get('/api/oauth/callback', async (req, res) => {
  try {
    const { code, state, error } = req.query;
    
    if (error) {
      return res.redirect(`${process.env.FRONTEND_URL}?error=${encodeURIComponent(error)}`);
    }
    
    if (!code || !state) {
      return res.status(400).json({ error: 'Missing required parameters' });
    }
    
    const stateData = JSON.parse(state);
    const { company_id: companyId, service_id: serviceId } = stateData;
    
    if (!OAUTH_CONFIGS[serviceId]) {
      return res.status(400).json({ error: 'Invalid service' });
    }
    
    const config = OAUTH_CONFIGS[serviceId];
    
    // Exchange code for tokens
    const tokenResponse = await axios.post(config.tokenUrl, {
      grant_type: 'authorization_code',
      client_id: config.clientId,
      client_secret: config.clientSecret,
      code,
      redirect_uri: `${req.protocol}://${req.get('host')}/api/oauth/callback`
    }, {
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded'
      }
    });
    
    const tokens = tokenResponse.data;
    
    // Get user info
    let userInfo = null;
    if (config.userInfoUrl) {
      try {
        const userResponse = await axios.get(config.userInfoUrl, {
          headers: {
            'Authorization': `Bearer ${tokens.access_token}`
          }
        });
        userInfo = userResponse.data;
      } catch (error) {
        console.warn('Failed to fetch user info:', error.message);
      }
    }
    
    // Extract scopes from token response or state
    const scopes = tokens.scope || stateData.scopes || [];
    
    // Store tokens securely
    await storeTokens(companyId, serviceId, tokens, scopes, userInfo);
    
    logActivity(companyId, serviceId, 'oauth_completed', {
      ip: req.ip,
      user_agent: req.get('User-Agent')
    });
    
    // Redirect back to frontend with success
    res.redirect(`${process.env.FRONTEND_URL}/integrate/${companyId}?connected=${serviceId}`);
    
  } catch (error) {
    console.error('OAuth callback error:', error);
    logActivity(req.query.state?.company_id, req.query.state?.service_id, 'oauth_failed', {
      error: error.message,
      ip: req.ip
    });
    
    res.redirect(`${process.env.FRONTEND_URL}?error=oauth_failed`);
  }
});

// Get connected services for a company
app.get('/api/oauth/connections/:companyId', async (req, res) => {
  try {
    const { companyId } = req.params;
    const connections = [];
    
    for (const serviceId of Object.keys(OAUTH_CONFIGS)) {
      const tokens = await getTokens(companyId, serviceId);
      if (tokens) {
        connections.push({
          service_id: serviceId,
          connected_at: tokens.created_at,
          last_access: tokens.last_access,
          expires_at: tokens.expires_at,
          scopes: tokens.scopes,
          user_info: tokens.user_info
        });
      }
    }
    
    res.json({ connections });
  } catch (error) {
    console.error('Get connections error:', error);
    res.status(500).json({ error: 'Failed to fetch connections' });
  }
});

// Revoke access for a service
app.post('/api/oauth/revoke/:companyId/:serviceId', async (req, res) => {
  try {
    const { companyId, serviceId } = req.params;
    
    if (!OAUTH_CONFIGS[serviceId]) {
      return res.status(400).json({ error: 'Invalid service' });
    }
    
    const tokens = await getTokens(companyId, serviceId);
    if (!tokens) {
      return res.status(404).json({ error: 'No tokens found' });
    }
    
    const config = OAUTH_CONFIGS[serviceId];
    
    // Revoke tokens at provider if supported
    if (config.revokeUrl) {
      try {
        await axios.post(config.revokeUrl, {
          token: tokens.access_token,
          client_id: config.clientId,
          client_secret: config.clientSecret
        });
      } catch (error) {
        console.warn('Provider token revocation failed:', error.message);
      }
    }
    
    // Delete stored tokens
    await deleteTokens(companyId, serviceId);
    
    logActivity(companyId, serviceId, 'access_revoked', {
      ip: req.ip,
      user_agent: req.get('User-Agent')
    });
    
    res.json({ success: true });
  } catch (error) {
    console.error('Revoke error:', error);
    res.status(500).json({ error: 'Failed to revoke access' });
  }
});

// Refresh tokens
app.post('/api/oauth/refresh/:companyId/:serviceId', async (req, res) => {
  try {
    const { companyId, serviceId } = req.params;
    
    if (!OAUTH_CONFIGS[serviceId]) {
      return res.status(400).json({ error: 'Invalid service' });
    }
    
    const tokens = await getTokens(companyId, serviceId);
    if (!tokens || !tokens.refresh_token) {
      return res.status(404).json({ error: 'No refresh token found' });
    }
    
    const config = OAUTH_CONFIGS[serviceId];
    
    // Refresh tokens
    const tokenResponse = await axios.post(config.tokenUrl, {
      grant_type: 'refresh_token',
      refresh_token: tokens.refresh_token,
      client_id: config.clientId,
      client_secret: config.clientSecret
    });
    
    const newTokens = tokenResponse.data;
    
    // Update stored tokens
    await storeTokens(companyId, serviceId, newTokens, tokens.scopes, tokens.user_info);
    
    logActivity(companyId, serviceId, 'tokens_refreshed', {
      ip: req.ip
    });
    
    res.json({ success: true });
  } catch (error) {
    console.error('Token refresh error:', error);
    res.status(500).json({ error: 'Failed to refresh tokens' });
  }
});

// Get access logs for a company
app.get('/api/oauth/logs/:companyId', async (req, res) => {
  try {
    const { companyId } = req.params;
    
    // In a real implementation, you would fetch logs from your logging system
    // This is a mock response for demonstration
    const mockLogs = [
      {
        timestamp: '2025-08-04T10:30:00.000Z',
        action: 'oauth_completed',
        service: 'google',
        ip: '192.168.1.100',
        user_agent: 'Mozilla/5.0...'
      },
      {
        timestamp: '2025-08-03T15:45:00.000Z',
        action: 'tokens_accessed',
        service: 'slack',
        ip: '192.168.1.100'
      }
    ];
    
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="qagent-logs-${companyId}.json"`);
    res.json({
      company_id: companyId,
      generated_at: new Date().toISOString(),
      logs: mockLogs
    });
  } catch (error) {
    console.error('Logs fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch logs' });
  }
});

// Admin dashboard endpoints
app.get('/api/admin/overview', async (req, res) => {
  try {
    // Mock admin overview data
    const overview = {
      total_companies: 25,
      total_connections: 87,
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
          service: 'google',
          action: 'oauth_completed',
          timestamp: '2025-08-04T09:15:00.000Z'
        },
        {
          company_id: 'i-tech-innovations',
          service: 'slack',
          action: 'tokens_refreshed',
          timestamp: '2025-08-04T08:30:00.000Z'
        }
      ]
    };
    
    res.json(overview);
  } catch (error) {
    console.error('Admin overview error:', error);
    res.status(500).json({ error: 'Failed to fetch overview' });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0'
  });
});

// Error handling middleware
app.use((error, req, res, next) => {
  console.error('Unhandled error:', error);
  res.status(500).json({
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? error.message : undefined
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// Start server
app.listen(PORT, () => {
  console.log(`Q Agent OAuth Server running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`Frontend URL: ${process.env.FRONTEND_URL || 'http://localhost:3000'}`);
});

module.exports = app;
    