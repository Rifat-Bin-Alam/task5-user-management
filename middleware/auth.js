const User = require('../models/User');

function destroySessionAndRedirect(req, res, redirectUrl) {
  req.session.destroy(() => {
    res.clearCookie('connect.sid');
    res.redirect(redirectUrl);
  });
}

// Check on every protected request that the user still exists and is not blocked
async function requireAuth(req, res, next) {
  if (!req.session || !req.session.userId) {
    return res.redirect('/login?reason=unauthorized');
  }

  try {
    const user = await User.findByPk(req.session.userId);

    if (!user) {
      return destroySessionAndRedirect(req, res, '/login?reason=deleted');
    }

    if (user.status === 'blocked') {
      return destroySessionAndRedirect(req, res, '/login?reason=blocked');
    }

    req.currentUser = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = { requireAuth, destroySessionAndRedirect };
