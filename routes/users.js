const express = require('express');
const User = require('../models/User');
const { requireAuth, destroySessionAndRedirect } = require('../middleware/auth');

const { hasEmailFailed } = require('../utils/mailer');

const router = express.Router();

router.use(requireAuth);

function parseUserIds(body) {
  return [].concat(body.userIds || [])
    .map(Number)
    .filter((id) => Number.isInteger(id) && id > 0);
}

router.get('/users', async (req, res, next) => {
  try {
    const users = await User.findAll({
      attributes: ['id', 'name', 'email', 'status', 'lastLogin', 'createdAt'],
      order: [
        ['lastLogin', 'DESC'],
        ['createdAt', 'DESC'],
      ],
    });

    const hasUnverified = users.some((u) => u.status === 'unverified');

    res.render('users', {
      title: 'User Management',
      users,
      currentUser: req.currentUser,
      hasUnverified,
      notice:
        res.locals.flash ||
        (req.currentUser.status === 'unverified' && hasEmailFailed(req.currentUser.id)
          ? {
              type: 'warning',
              text: 'We could not send your confirmation email. Please contact the administrator.',
            }
          : null),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/users/block', async (req, res, next) => {
  try {
    const userIds = parseUserIds(req.body);
    if (userIds.length === 0) {
      req.session.flash = { type: 'warning', text: 'Please select at least one user.' };
      return res.redirect('/users');
    }

    await User.update({ status: 'blocked' }, { where: { id: userIds } });

    if (userIds.includes(req.currentUser.id)) {
      return destroySessionAndRedirect(req, res, '/login?reason=blocked');
    }

    req.session.flash = {
      type: 'success',
      text: `Blocked ${userIds.length} user(s).`,
    };
    return res.redirect('/users');
  } catch (err) {
    return next(err);
  }
});

router.post('/users/unblock', async (req, res, next) => {
  try {
    const userIds = parseUserIds(req.body);
    if (userIds.length === 0) {
      req.session.flash = { type: 'warning', text: 'Please select at least one user.' };
      return res.redirect('/users');
    }

    // Only change blocked users to active; unverified users stay unverified
    const [count] = await User.update(
      { status: 'active' },
      { where: { id: userIds, status: 'blocked' } }
    );

    req.session.flash =
      count > 0
        ? { type: 'success', text: `Unblocked ${count} user(s).` }
        : { type: 'info', text: 'No blocked users were among your selection.' };

    return res.redirect('/users');
  } catch (err) {
    return next(err);
  }
});

router.post('/users/delete', async (req, res, next) => {
  try {
    const userIds = parseUserIds(req.body);
    if (userIds.length === 0) {
      req.session.flash = { type: 'warning', text: 'Please select at least one user.' };
      return res.redirect('/users');
    }

    await User.destroy({ where: { id: userIds } });

    if (userIds.includes(req.currentUser.id)) {
      return destroySessionAndRedirect(req, res, '/login?reason=deleted');
    }

    req.session.flash = {
      type: 'success',
      text: `Permanently deleted ${userIds.length} user(s).`,
    };
    return res.redirect('/users');
  } catch (err) {
    return next(err);
  }
});

router.post('/users/delete-unverified', async (req, res, next) => {
  try {
    const deletingSelf = req.currentUser.status === 'unverified';
    const count = await User.destroy({ where: { status: 'unverified' } });

    if (deletingSelf) {
      return destroySessionAndRedirect(req, res, '/login?reason=deleted');
    }

    req.session.flash =
      count > 0
        ? { type: 'success', text: `Permanently deleted ${count} unverified user(s).` }
        : { type: 'info', text: 'There are no unverified users to delete.' };

    return res.redirect('/users');
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
