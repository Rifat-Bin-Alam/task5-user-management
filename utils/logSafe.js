// Describe an error for the logs without the data that came with it. Sequelize and
// Nodemailer error objects carry SQL parameters (email, password hash, token) and
// recipient addresses, so never log them whole.
function redact(text) {
  return String(text || '')
    .replace(/[^\s<>"'`,;:()]+@[^\s<>"'`,;:()]+/g, '[email]')
    .replace(/[a-f0-9]{32,}/gi, '[token]')
    .replace(/xkeysib-[\w-]+/g, '[api-key]');
}

function describeError(err) {
  const fields = {
    name: err.name,
    code: (err.parent && err.parent.code) || err.code,
    command: err.command,
    status: err.responseCode || err.status,
    message: redact(err.message),
  };

  return Object.entries(fields)
    .filter(([, value]) => value)
    .map(([key, value]) => `${key}=${value}`)
    .join(' ');
}

function stackFrames(err) {
  return String(err.stack || '')
    .split('\n')
    .filter((line) => /^\s+at /.test(line))
    .join('\n');
}

module.exports = { describeError, stackFrames };
