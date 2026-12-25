require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');
const sequelize = require('./config/database');
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const { getTransport } = require('./utils/mailer');
const { describeError, stackFrames } = require('./utils/logSafe');

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('trust proxy', 1);

app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.use(
  session({
    secret: process.env.SESSION_SECRET || 'dev-session-secret-change-me',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
    },
  })
);

// Move one-time flash message from session to view locals
app.use((req, res, next) => {
  res.locals.flash = req.session ? req.session.flash : null;
  if (req.session) {
    delete req.session.flash;
  }
  next();
});

app.get('/', (req, res) => {
  if (req.session && req.session.userId) {
    return res.redirect('/users');
  }
  return res.redirect('/login');
});

app.use('/', authRoutes);
app.use('/', userRoutes);

app.use((req, res) => {
  res.status(404).render('error', {
    title: 'Page Not Found',
    message: 'The page you requested could not be found.',
    backUrl: req.session && req.session.userId ? '/users' : '/login',
    backLabel: req.session && req.session.userId ? 'Back to Users' : 'Back to Sign In',
  });
});

app.use((err, req, res, _next) => {
  console.error(`Server error on ${req.method} ${req.route ? req.route.path : '(no route)'}: ${describeError(err)}`);
  console.error(stackFrames(err));

  const isDbError =
    err.name && (err.name.startsWith('Sequelize') || err.name === 'ConnectionError');
  const message = isDbError
    ? 'A database error occurred. Please check the database connection and try again.'
    : 'Something went wrong while processing your request. Please try again.';

  res.status(500).render('error', {
    title: 'Error',
    message,
    backUrl: req.session && req.session.userId ? '/users' : '/login',
    backLabel: req.session && req.session.userId ? 'Back to Users' : 'Back to Sign In',
  });
});

async function startServer() {
  try {
    await sequelize.authenticate();
    console.log('Connected to MySQL database.');
    app.listen(PORT, () => {
      console.log(`Server running at http://localhost:${PORT}`);
      console.log(`Email transport: ${getTransport() || 'NOT CONFIGURED (confirmation emails will fail)'}`);
    });
  } catch (err) {
    console.error('Failed to connect to MySQL:', err.message);
    process.exit(1);
  }
}

startServer();
