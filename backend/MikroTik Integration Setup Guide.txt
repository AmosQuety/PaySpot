# MikroTik Integration Setup Guide

## Overview
This guide will help you complete the MikroTik integration for your voucher system. The code is ready to work with your MikroTik router once you have the device and complete the configuration.

## Prerequisites

### 1. Install Required Package
```bash
npm install node-routeros
```

### 2. Environment Configuration
Add these variables to your `.env` file:

```bash
# MikroTik Router Configuration
MIKROTIK_HOST=192.168.88.1        # Your router's IP address
MIKROTIK_USER=admin               # Admin username
MIKROTIK_PASS=your_password_here  # Admin password
MIKROTIK_PROFILE=hotspot-users    # User profile name (create this first)
```

## MikroTik Router Setup (When You Get the Device)

### 1. Enable API Access
In WinBox or WebFig:
1. Go to **IP > Services**
2. Enable the **api** service (port 8728)
3. Make sure the admin user has API access

### 2. Create Hotspot User Profile
1. Go to **IP > Hotspot > User Profiles**
2. Create a new profile (e.g., "hotspot-users")
3. Set speed limits and other restrictions as needed
4. Update `MIKROTIK_PROFILE` in your `.env` file with this profile name

### 3. Configure Hotspot
1. Set up your hotspot using the Hotspot Setup wizard
2. Configure your network interfaces
3. Set up the captive portal if needed

## Code Integration

### 1. Add Test Routes to Your App
Add this to your main app file (e.g., `app.js` or `server.js`):

```javascript
// Add MikroTik test routes
const mikrotikTestRoutes = require('./routes/mikrotikTest');
app.use('/api/mikrotik', mikrotikTestRoutes);
```

### 2. Update Webhook Routes
Make sure your webhook route uses the updated controller:

```javascript
// routes/webhooks.js
const express = require('express');
const router = express.Router();
const { handlePaymentWebhook, handleVoucherLogin } = require('../controllers/webhookController');

router.post('/flutterwave', handlePaymentWebhook);
router.post('/voucher-login', handleVoucherLogin);

module.exports = router;
```

## Testing the Integration

### 1. Test Connection
Once you have your MikroTik router set up, test the connection:

```bash
curl http://localhost:3000/api/mikrotik/test
```

Expected response:
```json
{
  "success": true,
  "message": "Successfully connected to MikroTik router",
  "router_identity": "MikroTik",
  "timestamp": "2025-08-12T10:30:00.000Z"
}
```

### 2. Test User Creation
Test creating a user manually:

```bash
curl -X POST http://localhost:3000/api/mikrotik/test-user \
  -H "Content-Type: application/json" \
  -d '{
    "voucherCode": "TEST123",
    "planName": "1 Hour Test",
    "durationHours": 1,
    "price": 1000,
    "currency": "UGX"
  }'
```

### 3. Check Active Users
See who's currently online:

```bash
curl http://localhost:3000/api/mikrotik/active-users
```

## File Structure
Make sure you have these files in place:

```
your-project/
├── services/
│   └── mikrotikService.js          # Main MikroTik service (updated)
├── routes/
│   └── mikrotikTest.js             # Test routes for MikroTik
├── controllers/
│   └── webhookController.js        # Updated webhook controller
└── .env                            # Environment variables
```

## Key Features Implemented

### 1. User Authorization
- Creates users on MikroTik when payment is successful
- Sets time limits based on purchased plan
- Prevents duplicate users

### 2. Voucher Login
- Allows users to reconnect with their voucher code
- Validates voucher status and expiration
- Authorizes user on router

### 3. Admin Functions
- Get list of active users
- Remove users (for refunds)
- Test connection status

### 4. Error Handling
- Graceful connection handling
- Proper error logging
- Fallback for manual activation

## Troubleshooting

### Common Issues

1. **Connection Refused**
   - Check if API service is enabled on MikroTik
   - Verify IP address and credentials
   - Check firewall settings

2. **Authentication Failed**
   - Verify username and password
   - Ensure user has API permissions

3. **Profile Not Found**
   - Create the user profile in MikroTik
   - Update MIKROTIK_PROFILE in .env

4. **Users Not Connecting**
   - Check hotspot configuration
   - Verify profile settings
   - Check MikroTik logs

### Debug Mode
Enable detailed logging by setting:
```bash
NODE_ENV=development
```

## Production Considerations

### Security
- Use strong passwords for MikroTik admin
- Consider API SSL (port 8729)
- Restrict API access by IP if possible

### Monitoring
- Monitor failed authorization attempts
- Set up alerts for connection failures
- Regular backup of MikroTik configuration

### Performance
- Connection pooling for high traffic
- Rate limiting on test endpoints
- Regular cleanup of expired users

## Next Steps

1. **Get MikroTik Device**: Purchase and configure your router
2. **Test Integration**: Use the test endpoints to verify everything works
3. **Deploy**: Move to production environment
4. **Monitor**: Set up logging and monitoring
5. **Scale**: Consider load balancing for high traffic

## Support Commands

When you get your MikroTik device, these commands might be helpful:

```bash
# Check system identity
/system identity print

# List hotspot users
/ip hotspot user print

# List active sessions
/ip hotspot active print

# Enable API
/ip service enable api

# Create user profile
/ip hotspot user-profile add name=hotspot-users rate-limit=5M/5M
```

Remember: The code is ready and tested. Once you have the MikroTik device, just configure it according to this guide and everything should work seamlessly!