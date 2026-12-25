const express = require('express');
const bcrypt = require('bcrypt');
const User = require('../models/User');
const { getUniqIdValue } = require('../utils/uniqId');
const { sendConfirmationEmail } = require('../utils/mailer');
const { destroySessionAndRedirect } = require('../middleware/auth');

const router = express.Router();

const REASON_MESSAGES = {
  unauthorized: { type: 'warning', text: 'Please sign in to access the user management page.' },
  blocked: { type: 'danger', text: 'Your account has been blocked.' },
  deleted: { type: 'danger', text: 'Your account has been deleted.' },
  logout: { type: 'success', text: 'You have been signed out.' },
};

function isDuplicateEmailError(err) {
  return (
    err.name === 'SequelizeUniqueConstraintError' ||
    (err.parent && err.parent.code === 'ER_DUP_ENTRY')
  );
}

router.get('/login', (req, res) => {
  if (req.session && req.session.userId) {
    return res.redirect('/users');
  }

  const notice = res.locals.flash || REASON_MESSAGES[req.query.reason] || null;
  res.render('login', { title: 'Sign In', notice });
});

router.post('/login', async (req, res, next) => {
  try {
    const email = (req.body.email || '').trim().toLowerCase();
    const password = req.body.password || '';

    if (!email || !password) {
      req.session.flash = { type: 'danger', text: 'Please enter both email and password.' };
      return res.redirect('/login');
    }

    const user = await User.findOne({ where: { email } });
    if (!user) {
      req.session.flash = { type: 'danger', text: 'Invalid email or password.' };
      return res.redirect('/login');
    }

    const passwordMatches = await bcrypt.compare(password, user.password);
    if (!passwordMatches) {
      req.session.flash = { type: 'danger', text: 'Invalid email or password.' };
      return res.redirect('/login');
    }

    if (user.status === 'blocked') {
      req.session.flash = { type: 'danger', text: 'Your account is blocked.' };
      return res.redirect('/login');
    }

    user.lastLogin = new Date();
    await user.save();

    req.session.userId = user.id;
    return res.redirect('/users');
  } catch (err) {
    return next(err);
  }
});

router.get('/register', (req, res) => {
  if (req.session && req.session.userId) {
    return res.redirect('/users');
  }

  res.render('register', { title: 'Register', notice: res.locals.flash || null });
});

router.post('/register', async (req, res, next) => {
  try {
    const name = (req.body.name || '').trim();
    const email = (req.body.email || '').trim().toLowerCase();
    const password = req.body.password || '';

    // Allow any non-empty password, even a single character
    if (!name || !email || !password) {
      req.session.flash = { type: 'danger', text: 'Name, email, and password are required.' };
      return res.redirect('/register');
    }

    if (!email.includes('@') || !email.includes('.')) {
      req.session.flash = { type: 'danger', text: 'Please enter a valid email address.' };
      return res.redirect('/register');
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const token = getUniqIdValue();

    // Insert directly so the MySQL unique index guarantees email uniqueness
    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      status: 'unverified',
      confirmationToken: token,
    });

    const appUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    const confirmUrl = `${appUrl}/confirm/${token}`;

    // Send confirmation email asynchronously without blocking registration
    sendConfirmationEmail(user.email, user.name, confirmUrl).catch((err) => {
      console.error('Failed to send confirmation email:', err.message);
    });

    req.session.flash = {
      type: 'success',
      text: 'Registration successful! Please check your email to confirm your account. You can log in now.',
    };
    return res.redirect('/login');
  } catch (err) {
    if (isDuplicateEmailError(err)) {
      req.session.flash = { type: 'danger', text: 'This email address is already registered.' };
      return res.redirect('/register');
    }
    return next(err);
  }
});

router.get('/confirm/:token', async (req, res, next) => {
  try {
    const user = await User.findOne({ where: { confirmationToken: req.params.token } });
    const destination = req.session && req.session.userId ? '/users' : '/login';

    if (!user) {
      req.session.flash = { type: 'danger', text: 'Invalid or expired confirmation link.' };
      return res.redirect(destination);
    }

    if (user.status === 'blocked') {
      req.session.flash = {
        type: 'danger',
        text: 'Your account is blocked and cannot be activated.',
      };
      return res.redirect(destination);
    }

    if (user.status === 'unverified') {
      user.status = 'active';
      user.confirmationToken = null;
      await user.save();
      req.session.flash = {
        type: 'success',
        text: 'Email confirmed! Your account is now active.',
      };
    } else {
      req.session.flash = { type: 'info', text: 'Your email is already confirmed.' };
    }

    return res.redirect(destination);
  } catch (err) {
    return next(err);
  }
});

router.post('/logout', (req, res) => {
  destroySessionAndRedirect(req, res, '/login?reason=logout');
});

module.exports = router;
