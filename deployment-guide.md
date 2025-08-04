# Q Agent OAuth Portal - Deployment Guide & Security Checklist

## Pre-Deployment Checklist

### 1. Environment Setup ✅
- [ ] **Production Environment Variables**
  - [ ] `NODE_ENV=production`
  - [ ] `ENCRYPTION_KEY` (32-byte base64 encoded)
  - [ ] All OAuth provider credentials configured
  - [ ] AWS credentials and region set
  - [ ] `FRONTEND_URL` matches production domain

- [ ] **SSL/TLS Certificate**
  - [ ] Valid SSL certificate installed
  - [ ] HTTPS enforced for all endpoints
  - [ ] Certificate auto-renewal configured

- [ ] **Domain Configuration**
  - [ ] DNS records pointing to server
  - [ ] Subdomain or path routing configured
  - [ ] CDN/Load balancer configured (if applicable)

### 2. OAuth Provider Configuration ✅
- [ ] **Google Workspace**
  - [ ] OAuth 2.0 credentials created
  - [ ] Redirect URI: `https://your-domain.com/api/oauth/callback`
  - [ ] Required scopes enabled (Gmail, Calendar, Drive)
  - [ ] Domain verification completed

- [ ] **Microsoft 365**
  - [ ] App registration in Azure AD
  - [ ] API permissions granted and admin consented
  - [ ] Redirect URI configured
  - [ ] Multi-tenant support enabled

- [ ] **Slack**
  - [ ] Slack app created
  - [ ] OAuth scopes configured
  - [ ] Redirect URLs added
  - [ ] Distribution settings configured

- [ ] **Notion**
  - [ ] Integration created
  - [ ] OAuth settings configured
  - [ ] Capabilities selected

- [ ] **GitHub**
  - [ ] OAuth app registered
  - [ ] Callback URL configured
  - [ ] Required permissions set

### 3. AWS Infrastructure ✅
- [ ] **Secrets Manager**
  - [ ] IAM role/user with appropriate permissions
  - [ ] KMS key for encryption (optional)
  - [ ] Resource tagging configured
  - [ ] Backup and recovery policy

- [ ] **Security Groups**
  - [ ] Inbound rules: HTTPS (443), HTTP (80) for redirect
  - [ ] Outbound rules: HTTPS for API calls
  - [ ] SSH access restricted to admin IPs

- [ ] **CloudWatch Logging**
  - [ ] Log group created
  - [ ] Log retention policy set
  - [ ] Alerting configured for errors

## Deployment Steps

### 1. Server Setup
```bash
# Update system packages
sudo apt update && sudo apt upgrade -y

# Install Node.js 18+
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install PM2 for process management
sudo npm install -g pm2

# Install Docker (alternative deployment)
sudo apt install docker.io docker-compose -y
sudo usermod -aG docker $USER
```

### 2. Application Deployment
```bash
# Clone repository
git clone https://github.com/your-org/qagent-oauth-portal.git
cd qagent-oauth-portal

# Install dependencies
npm ci --production

# Copy and configure environment
cp .env.example .env
nano .env  # Configure all variables

# Run security audit
npm audit --production

# Test configuration
npm run test

# Start with PM2
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

### 3. Docker Deployment (Alternative)
```bash
# Build image
docker build -t qagent-oauth:latest .

# Run with docker-compose
docker-compose up -d

# Check health
curl https://your-domain.com/health
```

### 4. Nginx Configuration
```nginx
server {
    listen 80;
    server_name your-domain.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name your-domain.com;
    
    ssl_certificate /path/to/certificate.crt;
    ssl_certificate_key /path/to/private.key;
    
    # Security headers
    add_header X-Frame-Options DENY;
    add_header X-Content-Type-Options nosniff;
    add_header X-XSS-Protection "1; mode=block";
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains";
    
    location / {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

## Security Hardening

### 1. Application Security ✅
- [ ] **Input Validation**
  - [ ] All user inputs validated and sanitized
  - [ ] SQL injection protection (if using database)
  - [ ] XSS protection enabled
  - [ ] CSRF protection implemented

- [ ] **Authentication & Authorization**
  - [ ] Rate limiting configured
  - [ ] Admin endpoints protected
  - [ ] API key authentication for admin access
  - [ ] Session security configured

- [ ] **Data Protection**
  - [ ] All sensitive data encrypted at rest
  - [ ] TLS 1.2+ for data in transit
  - [ ] Token encryption with AES-256
  - [ ] Secure key management

### 2. Infrastructure Security ✅
- [ ] **Server Hardening**
  - [ ] Firewall configured and enabled
  - [ ] SSH key-based authentication
  - [ ] Automatic security updates enabled
  - [ ] Intrusion detection system

- [ ] **Monitoring & Logging**
  - [ ] Application logs configured
  - [ ] Security event monitoring
  - [ ] Failed authentication alerts
  - [ ] Disk space and resource monitoring

- [ ] **Backup & Recovery**
  - [ ] Regular backup schedule
  - [ ] Backup encryption enabled
  - [ ] Recovery procedures tested
  - [ ] Disaster recovery plan

### 3. Compliance Requirements ✅
- [ ] **GDPR Compliance**
  - [ ] Privacy policy updated
  - [ ] Data processing agreement
  - [ ] User consent mechanisms
  - [ ] Data retention policies
  - [ ] Right to deletion implemented

- [ ] **SOC 2 Preparation**
  - [ ] Security controls documented
  - [ ] Access control procedures
  - [ ] Change management process
  - [ ] Incident response plan
  - [ ] Vendor risk assessment

## Post-Deployment Verification

### 1. Functional Testing ✅
```bash
# Health check
curl -f https://your-domain.com/health

# Test OAuth flow (manual)
# 1. Visit https://your-domain.com/integrate/test-company
# 2. Connect a service
# 3. Verify tokens stored in AWS Secrets Manager
# 4. Test token refresh
# 5. Test access revocation

# Load testing
# npm install -g artillery
# artillery quick --count 10 --num 2 https://your-domain.com/health
```

### 2. Security Testing ✅
```bash
# SSL/TLS testing
curl -I https://your-domain.com/

# Security headers check
curl -I https://your-domain.com/ | grep -E "(X-Frame-Options|X-Content-Type-Options|Strict-Transport-Security)"

# Rate limiting test
for i in {1..10}; do curl -w "%{http_code}\n" -o /dev/null -s https://your-domain.com/api/oauth/connections/test; done
```

### 3. Monitoring Setup ✅
```bash
# PM2 monitoring
pm2 monit

# Check logs
pm2 logs qagent-oauth

# AWS CloudWatch
aws logs describe-log-groups --log-group-name-prefix "/aws/lambda/qagent"
```

## Maintenance Procedures

### Daily Tasks
- [ ] Check application health status
- [ ] Review error logs for issues
- [ ] Monitor resource usage
- [ ] Verify backup completion

### Weekly Tasks
- [ ] Review security logs for anomalies
- [ ] Check SSL certificate expiration
- [ ] Update dependencies (security patches)
- [ ] Test disaster recovery procedures

### Monthly Tasks
- [ ] Full security audit
- [ ] Performance optimization review
- [ ] Update documentation
- [ ] Compliance review

### Quarterly Tasks
- [ ] Penetration testing
- [ ] SOC 2 audit preparation
- [ ] Business continuity testing
- [ ] Third-party security assessment

## Troubleshooting Guide

### Common Issues

**1. OAuth Redirect Mismatch**
```bash
# Check redirect URI configuration
grep -r "redirect_uri" /var/log/qagent/
# Verify provider settings match exactly
```

**2. Token Storage Errors**
```bash
# Check AWS credentials
aws sts get-caller-identity
# Verify Secrets Manager permissions
aws secretsmanager list-secrets --max-items 1
```

**3. High Memory Usage**
```bash
# Check for memory leaks
pm2 monit
# Restart if necessary
pm2 restart qagent-oauth
```

**4. SSL Certificate Issues**
```bash
# Check certificate validity
openssl x509 -in /path/to/cert.crt -text -noout
# Verify certificate chain
openssl verify -CAfile /path/to/ca-bundle.crt /path/to/cert.crt
```

### Emergency Procedures

**Service Outage**
1. Check health endpoint: `curl https://your-domain.com/health`
2. Review error logs: `pm2 logs qagent-oauth --lines 100`
3. Restart service: `pm2 restart qagent-oauth`
4. Notify stakeholders
5. Document incident

**Security Incident**
1. Isolate affected systems
2. Preserve logs and evidence
3. Revoke compromised tokens
4. Notify affected clients
5. Conduct post-incident review

**Data Breach Response**
1. Contain the breach
2. Assess the scope
3. Notify authorities (72-hour GDPR requirement)
4. Notify affected individuals
5. Implement remediation measures

## Contact Information

**Technical Support:**
- Primary: Marc Harinck (marc@qagent.ai)
- Secondary: DevOps Team (devops@qagent.ai)

**Security Issues:**
- Email: security@qagent.ai
- PGP Key: [Include public key]

**Emergency Contact:**
- 24/7 Hotline: +XX-XXX-XXX-XXXX
- Slack: #qagent-incidents

---

## Deployment Approval

**Deployed by:** ________________  
**Date:** ________________  
**Version:** ________________  
**Environment:** ________________  

**Security Review:** ☐ Completed  
**Performance Testing:** ☐ Completed  
**Documentation Updated:** ☐ Completed  

**Approvals:**
- Technical Lead: ________________
- Security Officer: ________________  
- Project Manager: ________________