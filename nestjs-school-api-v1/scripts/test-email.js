/**
 * Email Configuration Test Script
 *
 * Tests SMTP configuration by sending a test email.
 * Run with: node scripts/test-email.js
 */

const nodemailer = require('nodemailer');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

console.log('📧 Testing Email Configuration...\n');

// Check if SMTP is configured
if (!process.env.SMTP_USER || process.env.SMTP_USER === 'your-email@gmail.com') {
  console.error('❌ SMTP not configured!');
  console.error('Please update SMTP settings in .env file:');
  console.error('  - SMTP_HOST');
  console.error('  - SMTP_PORT');
  console.error('  - SMTP_USER');
  console.error('  - SMTP_PASSWORD');
  process.exit(1);
}

console.log('Configuration:');
console.log(`  Host: ${process.env.SMTP_HOST}`);
console.log(`  Port: ${process.env.SMTP_PORT}`);
console.log(`  Secure: ${process.env.SMTP_SECURE}`);
console.log(`  User: ${process.env.SMTP_USER}`);
console.log(`  From: ${process.env.EMAIL_FROM}\n`);

// Create transporter
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: process.env.SMTP_SECURE === 'true',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASSWORD,
  },
});

// Test email options
const mailOptions = {
  from: process.env.EMAIL_FROM,
  to: process.env.SMTP_USER, // Send to self for testing
  subject: '✅ Smart School System - Email Configuration Test',
  html: `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
        .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
        .success { background: #d4edda; border-left: 4px solid #28a745; padding: 15px; margin: 15px 0; border-radius: 5px; }
        .info { background: #d1ecf1; border-left: 4px solid #0c5460; padding: 15px; margin: 15px 0; border-radius: 5px; }
        code { background: #e9ecef; padding: 2px 6px; border-radius: 3px; font-family: monospace; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>✅ Email Configuration Test</h1>
        </div>
        <div class="content">
          <div class="success">
            <strong>🎉 Success!</strong> If you're reading this, your SMTP configuration is working correctly!
          </div>

          <h3>Configuration Details:</h3>
          <ul>
            <li><strong>SMTP Host:</strong> ${process.env.SMTP_HOST}</li>
            <li><strong>SMTP Port:</strong> ${process.env.SMTP_PORT}</li>
            <li><strong>SMTP User:</strong> ${process.env.SMTP_USER}</li>
            <li><strong>From Address:</strong> ${process.env.EMAIL_FROM}</li>
          </ul>

          <div class="info">
            <strong>ℹ️ Next Steps:</strong>
            <ul>
              <li>Your email verification system is ready to use</li>
              <li>Users will receive verification emails when they register</li>
              <li>2FA setup emails will be sent automatically</li>
            </ul>
          </div>

          <p>Test completed at: ${new Date().toLocaleString()}</p>

          <p style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; color: #666; font-size: 12px;">
            This is an automated test email from Smart School Management System.<br>
            Script: <code>scripts/test-email.js</code>
          </p>
        </div>
      </div>
    </body>
    </html>
  `,
  text: `
    ✅ Email Configuration Test - SUCCESS!

    If you're reading this, your SMTP configuration is working correctly!

    Configuration:
    - SMTP Host: ${process.env.SMTP_HOST}
    - SMTP Port: ${process.env.SMTP_PORT}
    - SMTP User: ${process.env.SMTP_USER}
    - From Address: ${process.env.EMAIL_FROM}

    Your email verification system is ready to use!

    Test completed at: ${new Date().toLocaleString()}
  `,
};

// Send test email
console.log('📤 Sending test email...\n');

transporter
  .sendMail(mailOptions)
  .then((info) => {
    console.log('✅ Email sent successfully!\n');
    console.log('Message Details:');
    console.log(`  Message ID: ${info.messageId}`);
    console.log(`  Response: ${info.response}`);
    console.log(`  Recipient: ${mailOptions.to}\n`);
    console.log('🎉 Email configuration is working correctly!');
    console.log('Check your inbox to confirm delivery.\n');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Failed to send email!\n');
    console.error('Error Details:');
    console.error(error);
    console.error('\nCommon Issues:');
    console.error("  1. Gmail: Make sure you're using an App Password, not your regular password");
    console.error('     Generate one at: https://myaccount.google.com/apppasswords');
    console.error('  2. Check if 2-Step Verification is enabled (required for App Passwords)');
    console.error('  3. Verify SMTP settings in .env file');
    console.error('  4. Check firewall/network settings\n');
    process.exit(1);
  });
