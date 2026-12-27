const LOCAL_HOST = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])$/i;

function normalize(value) {
  if (!value) return null;
  const withScheme = /^https?:\/\//i.test(value) ? value : `https://${value}`;

  try {
    const url = new URL(withScheme);
    // Public hosts are always linked over HTTPS
    if (!LOCAL_HOST.test(url.hostname)) url.protocol = 'https:';
    return url;
  } catch {
    return null;
  }
}

// Base URL for links sent by email. APP_URL wins, except that a localhost value
// copied from .env is ignored on Railway, which provides RAILWAY_PUBLIC_DOMAIN.
function getAppUrl(req) {
  const configured = normalize((process.env.APP_URL || '').trim());
  const railway = normalize(process.env.RAILWAY_PUBLIC_DOMAIN);

  let url = configured;
  if (railway && (!url || LOCAL_HOST.test(url.hostname))) url = railway;

  if (url) return `${url.origin}${url.pathname}`.replace(/\/+$/, '');
  return `${req.protocol}://${req.get('host')}`;
}

module.exports = { getAppUrl };
