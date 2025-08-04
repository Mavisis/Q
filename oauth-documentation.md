# Q Agent OAuth Integration Portal

## Overview

The Q Agent OAuth Integration Portal provides a secure, GDPR-compliant solution for collecting and managing OAuth 2.0 credentials from client companies. This enables Q Agent to integrate with third-party services like Google Workspace, Microsoft 365, Slack, Notion, and GitHub.

## Architecture

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Client Web    │    │   OAuth Portal   │    │  AWS Secrets    │
│   Frontend      │───▶│   Backend API    │───▶│   Manager       │
│   (React)       │    │   (Node.js)      │    │   (Encrypted)   │
└─────────────────┘    └──────────────────┘    └─────────────────┘
         │                        │                       │
         │                        ▼                       │
         │              ┌──────────────────┐              │
         └─────────────▶│ OAuth Providers  │              │
                        │ (Google, Slack,  │              │
                        │  Microsoft, etc.) │              │
                        └──────────────────┘              │
                                  │                       │
                                  └───────────────────────┘
```

## Security Features

- **OAuth 2.0 with PKCE**: Implements Authorization Code Flow with Proof Key for Code Exchange
- **AES-256 Encryption**: All tokens encrypted at rest using AES-256
- **AWS Secrets Manager**: Secure token storage with built-in encryption and access controls
- **Rate Limiting**: API endpoints protected against abuse
- **GDPR Compliance**: Data minimization, user consent, and right to deletion
- **Security Headers**: Helmet.js for security headers and CORS protection

## Setup Instructions

### 1. Environment Setup

```bash
# Clone and install dependencies
npm install

# Copy environment template
cp .env.example .env

# Generate encryption key
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

### 2. Environment Variables

Create a `.env` file with the following variables:

```env
# Server Configuration
NODE_ENV=production
PORT=3001
FRONTEND_URL=https://qagent.ai

# AWS Configuration
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your_access_key
AWS_SECRET_ACCESS_KEY=your_secret_key

# Encryption
ENCRYPTION_KEY=your_32_byte_base64_key

# OAuth Provider Credentials
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
MICROSOFT_CLIENT_ID=your_microsoft_client_id
MICROSOFT_CLIENT_SECRET=your_microsoft_client_secret
SLACK_CLIENT_ID=your_slack_client_id
SLACK_CLIENT_SECRET=your_slack_client_secret
NOTION_CLIENT_ID=your_notion_client_id
NOTION_CLIENT_SECRET=your_notion_client_secret
GITHUB_CLIENT_ID=your_github_client_id
GITHUB_CLIENT_SECRET=your_github_client_secret
```

### 3. OAuth Provider Setup

#### Google Workspace
1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a new project or select existing
3. Enable Google Workspace APIs (Gmail, Calendar, Drive)
4. Create OAuth 2.0 credentials
5. Add redirect URI: `https://your-domain.com/api/oauth/callback`

#### Microsoft 365
1. Go to [Azure App Registrations](https://portal.azure.com/#blade/Microsoft_AAD_RegisteredApps)
2. Register new application
3. Add redirect URI and API permissions
4. Generate client secret

#### Slack
1. Go to [Slack API](https://api.slack.com/apps)
2. Create new app
3. Configure OAuth & Permissions
4. Add bot scopes and redirect URLs

#### Notion
1. Go to [Notion Developers](https://developers.notion.com)
2. Create new integration
3. Configure OAuth settings

#### GitHub
1. Go to GitHub Settings > Developer Settings > OAuth Apps
2. Register new OAuth application
3. Set callback URL

### 4. AWS Secrets Manager Setup

```bash
# Create IAM policy for Secrets Manager access
aws iam create-policy \
  --policy-name QAgentOAuthSecretsPolicy \
  --policy-document file://aws-policy.json

# Attach policy to your EC2 instance role or user
aws iam attach-role-policy \
  --role-name your-ec2-role \
  --policy-arn arn:aws:iam::account:policy/QAgentOAuthSecretsPolicy
```

### 5. Deployment

#### Docker Deployment
```bash
# Build container
docker build -t qagent-oauth .

# Run container
docker run -d \
  --name qagent-oauth \
  -p 3001:3001 \
  --env-file .env \
  qagent-oauth
```

#### PM2 Deployment
```bash
# Install PM2
npm install -g pm2

# Start application
pm2 start ecosystem.config.js

# Save PM2 configuration
pm2 save
pm2 startup
```

## API Endpoints

### OAuth Flow
- `GET /api/oauth/callback` - OAuth callback handler
- `GET /api/oauth/connections/:companyId` - Get connected services
- `POST /api/oauth/revoke/:companyId/:serviceId` - Revoke service access
- `POST /api/oauth/refresh/:companyId/:serviceId` - Refresh tokens

### Admin Dashboard
- `GET /api/admin/overview` - Admin dashboard overview
- `GET /api/oauth/logs/:companyId` - Download access logs

### Health Check
- `GET /health` - Service health status

## Client Onboarding

### Step 1: Generate Company URL
Each client company gets a unique integration URL:
```
https://qagent.ai/integrate/{company-id}
```

### Step 2: Service Connection Process
1. Client visits their unique URL
2. Clicks "Connect" for desired services
3. Redirected to OAuth provider for authorization
4. Returns to portal with connection status
5. Tokens securely stored and encrypted

### Step 3: Permission Management
- View connected services
- Review granted permissions
- Revoke access at any time
- Download access logs
- Delete stored credentials

## Security Compliance

### GDPR Compliance
- **Lawful Basis**: Legitimate interest for service provision
- **Data Minimization**: Only necessary scopes requested
- **User Rights**: Access, portability, deletion supported
- **Consent Management**: Clear permission displays
- **Data Retention**: Configurable retention policies

### SOC 2 Preparation
- **Security**: Encryption, access controls, monitoring
- **Availability**: Health checks, redundancy, monitoring
- **Processing Integrity**: Input validation, error handling
- **Confidentiality**: Data classification, access restrictions
- **Privacy**: GDPR compliance, data handling procedures

## Monitoring and Logging

### Activity Logging
```javascript
// Example log entry
{
  "timestamp": "2025-08-04T10:30:00.000Z",
  "companyId": "create-museum",
  "serviceId": "google",
  "action": "oauth_completed",
  "metadata": {
    "ip": "192.168.1.100",
    "user_agent": "Mozilla/5.0..."
  }
}
```

### Health Monitoring
- Application health endpoint
- Token expiration monitoring
- Failed authentication tracking
- Rate limit monitoring

## Token Management

### Storage Structure
```json
{
  "access_token": "encrypted_token",
  "refresh_token": "encrypted_refresh_token",
  "expires_at": "2025-09-04T10:30:00.000Z",
  "scopes": ["scope1", "scope2"],
  "user_info": {
    "email": "user@company.com",
    "name": "User Name"
  },
  "created_at": "2025-08-04T10:30:00.000Z",
  "last_access": "2025-08-04T15:45:00.000Z"
}
```

### Token Refresh
Automatic token refresh for supported providers:
- Google: 1-hour expiry, refresh tokens supported
- Microsoft: 1-hour expiry, refresh tokens supported
- Slack: No expiry by default
- Notion: No expiry by default
- GitHub: No expiry by default

## Troubleshooting

### Common Issues

**OAuth Redirect Mismatch**
- Verify redirect URIs match exactly in provider settings
- Check for trailing slashes and protocol (http vs https)

**Token Storage Errors**
- Verify AWS credentials and Secrets Manager permissions
- Check encryption key is properly configured

**CORS Issues**
- Ensure FRONTEND_URL environment variable is correct
- Verify CORS configuration in Express app

**Rate Limiting**
- Adjust rate limits for high-traffic scenarios
- Implement request queuing if needed

### Debug Mode
```bash
# Enable debug logging
NODE_ENV=development npm start

# Check logs
tail -f logs/oauth-portal.log
```

## Support and Maintenance

### Regular Tasks
- Monitor token expiration and refresh
- Review access logs for unusual activity
- Update OAuth provider configurations
- Security patches and updates

### Backup and Recovery
- AWS Secrets Manager automatic backups
- Application configuration backup
- Database backup (if using external DB for logs)

### Contact Information
- **Technical Support**: Marc Harinck
- **Security Issues**: security@qagent.ai
- **Documentation**: https://docs.qagent.ai/oauth

---

## License
Proprietary - Q Agent Platform