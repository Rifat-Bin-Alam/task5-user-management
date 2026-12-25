const nodemailer = require('nodemailer');

function getTransporter() {
  const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS } = process.env;

  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    return null;
  }

  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT) || 587,
    secure: SMTP_SECURE === 'true',
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
  });
}

async function sendConfirmationEmail(toEmail, userName, confirmUrl) {
  const transporter = getTransporter();
  if (!transporter) {
    console.warn(
      `Confirmation email was not sent to ${toEmail}: SMTP settings are not configured in .env.`
    );
    return false;
  }

  const from = process.env.EMAIL_FROM || process.env.SMTP_USER;

  await transporter.sendMail({
    from,
    to: toEmail,
    subject: 'Confirm your email address',
    text: `Hello ${userName},\n\nPlease confirm your account by opening this link:\n${confirmUrl}\n`,
    html: `
      <p>Hello ${userName},</p>
      <p>Please confirm your account by clicking the link below:</p>
      <p><a href="${confirmUrl}">Confirm Email Address</a></p>
      <p>If the button doesn't work, copy and paste this URL into your browser:</p>
      <p>${confirmUrl}</p>
    `,
  });

  return true;
}

module.exports = { sendConfirmationEmail };
