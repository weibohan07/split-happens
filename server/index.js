import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import MongoStore from 'connect-mongo';
import express from 'express';
import session from 'express-session';
import { MongoClient } from 'mongodb';
import { householdRoutes } from './households.js';

const NAME_RULE = 'Enter a name up to 50 characters.';
const PASSWORD_RULE =
  'Use a password of at least 8 characters and at most 72 UTF-8 bytes.';

const { MONGODB_URI, SESSION_SECRET, PORT = '3000', NODE_ENV } = process.env;
const isProduction = NODE_ENV === 'production';
if (!MONGODB_URI || !SESSION_SECRET) {
  console.error(
    'Set MONGODB_URI and SESSION_SECRET in .env or in your environment.',
  );
  process.exit(1);
}

const client = new MongoClient(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
try {
  await client.connect();
  const db = client.db();
  const users = db.collection('users');
  const households = db.collection('households');
  await Promise.all([
    users.createIndex({ email: 1 }, { unique: true }),
    households.createIndex({ code: 1 }, { unique: true }),
    households.createIndex({ members: 1 }),
  ]);

  const app = express();
  if (isProduction) app.set('trust proxy', 1);
  app.disable('x-powered-by');
  const api = express.Router();
  app.use('/api', api);
  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (['POST', 'PATCH'].includes(req.method) && !req.is('application/json')) {
      return res.status(415).json({ error: 'Send request data as JSON.' });
    }
    next();
  });
  api.use(express.json({ limit: '32kb' }));
  api.use((req, res, next) => {
    if (
      ['POST', 'PATCH'].includes(req.method) &&
      (!req.body || Array.isArray(req.body))
    ) {
      return res
        .status(400)
        .json({ error: 'Send a JSON object with the request fields.' });
    }
    next();
  });
  api.use(
    session({
      name: 'split.sid',
      secret: SESSION_SECRET,
      resave: false,
      saveUninitialized: false,
      store: MongoStore.create({ client, dbName: db.databaseName }),
      cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: isProduction ? true : 'auto',
        maxAge: 7 * 24 * 60 * 60 * 1000,
      },
    }),
  );

  api.post('/auth/register', async (req, res) => {
    const { password } = req.body;
    const email = normalizeEmail(req.body.email);
    const name = normalizeName(req.body.name);
    if (!name) return res.status(400).json({ error: NAME_RULE });
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Enter a valid email address.' });
    }
    if (!validPassword(password))
      return res.status(400).json({ error: PASSWORD_RULE });
    const user = {
      _id: randomUUID(),
      name,
      email,
      initials: initialsOf(name),
      passwordHash: await bcrypt.hash(password, 12),
    };
    try {
      await users.insertOne(user);
    } catch (error) {
      if (error.code !== 11000) throw error;
      return res
        .status(409)
        .json({
          error: 'An account already uses this email. Sign in instead.',
        });
    }
    await signIn(req, user._id);
    res.status(201).json({ user: userProfile(user), households: [] });
  });

  api.post('/auth/login', async (req, res) => {
    const { password } = req.body;
    const email = normalizeEmail(req.body.email);
    const user = email.length <= 254 ? await users.findOne({ email }) : null;
    if (
      !user ||
      typeof password !== 'string' ||
      bcrypt.truncates(password) ||
      !(await bcrypt.compare(password, user.passwordHash))
    ) {
      return res
        .status(401)
        .json({ error: 'The email or password is incorrect.' });
    }
    await signIn(req, user._id);
    res.json(await accountView(user));
  });

  api.post('/auth/logout', (req, res, next) => {
    req.session.destroy((error) => {
      if (error) return next(error);
      res.clearCookie('split.sid');
      res.sendStatus(204);
    });
  });

  api.use(async (req, res, next) => {
    const id = req.session.userId;
    const user = id
      ? await users.findOne({ _id: id }, { projection: { passwordHash: 0 } })
      : null;
    if (!user) return res.status(401).json({ error: 'Sign in to continue.' });
    req.user = userProfile(user);
    next();
  });

  api.get('/me', async (req, res) => res.json(await accountView(req.user)));
  api.patch('/me', async (req, res) => {
    const name = normalizeName(req.body.name);
    if (!name) return res.status(400).json({ error: NAME_RULE });
    const changes = { name, initials: initialsOf(name) };
    await users.updateOne({ _id: req.user.id }, { $set: changes });
    // Roommates refresh a household only when its version changes.
    await households.updateMany(
      { $or: [{ members: req.user.id }, { formerMembers: req.user.id }] },
      { $inc: { version: 1 } },
    );
    res.json({ user: { ...req.user, ...changes } });
  });
  api.post('/me/password', async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    const { passwordHash } = await users.findOne({ _id: req.user.id });
    if (
      typeof currentPassword !== 'string' ||
      bcrypt.truncates(currentPassword) ||
      !(await bcrypt.compare(currentPassword, passwordHash))
    )
      return res
        .status(400)
        .json({ error: 'Your current password is incorrect.' });
    if (!validPassword(newPassword))
      return res.status(400).json({ error: PASSWORD_RULE });
    await users.updateOne(
      { _id: req.user.id },
      { $set: { passwordHash: await bcrypt.hash(newPassword, 12) } },
    );
    await signIn(req, req.user.id);
    res.sendStatus(204);
  });
  api.use(
    '/households',
    householdRoutes(households, users, userProfile, db.collection('receipts')),
  );
  api.use((_req, res) =>
    res.status(404).json({ error: 'This page could not be found.' }),
  );

  app.use(
    express.static(fileURLToPath(new URL('../public/', import.meta.url))),
  );
  app.use((error, _req, res, _next) => {
    const status = error.status || 500;
    if (status >= 500) console.error(error);
    const message =
      status >= 500
        ? 'Something went wrong. Please try again.'
        : error.type === 'entity.parse.failed'
          ? 'The request contains invalid JSON.'
          : error.message;
    res.status(status).json({ error: message });
  });

  app.listen(Number(PORT), () =>
    console.log('Split Happens is running at http://localhost:' + PORT),
  );

  async function accountView(user) {
    const groups = await households
      .find(
        { members: user._id || user.id },
        {
          projection: { name: 1, members: 1 },
        },
      )
      .toArray();
    return {
      user: userProfile(user),
      households: groups.map(({ _id, name, members }) => ({
        id: _id,
        name,
        members,
      })),
    };
  }
} catch (error) {
  console.error('Could not start Split Happens:', error.message);
  await client.close();
  process.exit(1);
}

function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function normalizeName(value) {
  const name = typeof value === 'string' ? value.trim() : '';
  return name.length <= 50 ? name : '';
}

function initialsOf(name) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join('')
    .toUpperCase();
}

function validPassword(password) {
  return (
    typeof password === 'string' &&
    password.length >= 8 &&
    !bcrypt.truncates(password)
  );
}

function userProfile({ _id, id, name, email, initials }) {
  return { id: _id || id, name, email, initials };
}

async function signIn(req, id) {
  await new Promise((resolve, reject) =>
    req.session.regenerate((error) => (error ? reject(error) : resolve())),
  );
  req.session.userId = id;
  await new Promise((resolve, reject) =>
    req.session.save((error) => (error ? reject(error) : resolve())),
  );
}
