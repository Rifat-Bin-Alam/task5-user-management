const nodemailer = require('nodemailer');
const { describeError } = require('./logSafe');

const BREVO_URL = 'https://api.brevo.com/v3/smtp/email';

// Users whose last confirmation email failed. Kept in memory only, to warn them
// on the users page; it is empty again after a restart.
const failedUserIds = new Set();

// BREVO_API_KEY sends over HTTPS, which works where outbound SMTP is blocked.
// Without it, SMTP is used.
function getTransport() {
  if (process.env.BREVO_API_KEY) return 'brevo';

  const { SMTP_HOST, SMTP_USER, SMTP_PASS } = process.env;
  return SMTP_HOST && SMTP_USER && SMTP_PASS ? 'smtp' : null;
}

function getSender() {
  const from = (process.env.EMAIL_FROM || process.env.SMTP_USER || '').trim();
  const match = from.match(/^(.*?)\s*<([^>]+)>$/);
  if (!match) return { email: from };

  const name = match[1].replace(/^"|"$/g, '');
  return name ? { name, email: match[2] } : { email: match[2] };
}

function escapeHtml(value) {
  return String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
}

async function sendWithSmtp(message) {
  const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS } = process.env;

  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT) || 587,
    secure: SMTP_SECURE === 'true',
    auth: { user: SMTP_USER, pass: SMTP_PASS },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 20000,
  });

  const info = await transporter.sendMail({
    from: process.env.EMAIL_FROM || SMTP_USER,
    to: message.to,
    subject: message.subject,
    text: message.text,
    html: message.html,
  });

  return info.messageId;
}

async function sendWithBrevo(message) {
  const response = await fetch(BREVO_URL, {
    method: 'POST',
    headers: {
      'api-key': process.env.BREVO_API_KEY,
      'content-type': 'application/json',
      accept: 'application/json',
    },
    body: JSON.stringify({
      sender: getSender(),
      to: [{ email: message.to }],
      subject: message.subject,
      textContent: message.text,
      htmlContent: message.html,
    }),
    signal: AbortSignal.timeout(15000),
  });

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(body.message || response.statusText);
    err.name = 'BrevoApiError';
    err.code = body.code;
    err.status = response.status;
    throw err;
  }

  return body.messageId;
}

function failureHint(err, transport) {
  if (transport === 'smtp') {
    if (['ETIMEDOUT', 'ESOCKET', 'ECONNECTION', 'ENETUNREACH'].includes(err.code)) {
      return 'Could not reach the SMTP server. Railway blocks outbound SMTP below the Pro plan; set BREVO_API_KEY to send over HTTPS instead.';
    }
    if (err.code === 'EAUTH') {
      return 'SMTP login was rejected. Gmail needs an App Password in SMTP_PASS.';
    }
  } else if (err.status === 401) {
    return 'Brevo rejected the request. Check BREVO_API_KEY and the authorised IPs setting in Brevo.';
  } else if (err.status === 400) {
    return 'Brevo rejected the message. EMAIL_FROM must be a verified sender in Brevo.';
  }
  return null;
}

// Send without blocking the caller. Failures are logged and remembered; the
// returned promise resolves to true only when the provider accepted the message.
async function sendConfirmationEmail(userId, toEmail, userName, confirmUrl) {
  const transport = getTransport();
  failedUserIds.delete(userId);

  try {
    if (!transport) {
      throw new Error('Email is not configured: set BREVO_API_KEY, or SMTP_HOST, SMTP_USER and SMTP_PASS.');
    }

    const message = {
      to: toEmail,
      subject: 'Confirm your email address',
      text: `Hello ${userName},\n\nPlease confirm your account by opening this link:\n${confirmUrl}\n`,
      html: `
      <p>Hello ${escapeHtml(userName)},</p>
      <p>Please confirm your account by clicking the link below:</p>
      <p><a href="${escapeHtml(confirmUrl)}">Confirm Email Address</a></p>
      <p>If the button doesn't work, copy and paste this URL into your browser:</p>
      <p>${escapeHtml(confirmUrl)}</p>
    `,
    };

    const send = transport === 'brevo' ? sendWithBrevo : sendWithSmtp;
    const messageId = await send(message);
    console.log(`Confirmation email accepted: userId=${userId} transport=${transport} messageId=${messageId}`);
    return true;
  } catch (err) {
    failedUserIds.add(userId);
    console.error(
      `Confirmation email FAILED: userId=${userId} transport=${transport || 'none'} ${describeError(err)}`
    );
    const hint = failureHint(err, transport);
    if (hint) console.error(`Hint: ${hint}`);
    return false;
  }
}

function hasEmailFailed(userId) {
  return failedUserIds.has(userId);
}

module.exports = { sendConfirmationEmail, hasEmailFailed, getTransport };
