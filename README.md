# Split Happens

Split Happens helps roommates share expenses, confirm their own shares, manage recurring bills, and record payments they made outside the app. Express serves the original HTML, CSS, and vanilla JavaScript interface and the JSON API. MongoDB stores accounts, sessions, and household records.

## Run locally

Use Node.js 22.9 or later and a running MongoDB instance. A local MongoDB server or Atlas connection both work.

```sh
npm ci
cp .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Set `MONGODB_URI` in `.env` to your connection string, including the database name. Paste the generated value as `SESSION_SECRET` and keep it local. Change `PORT` if you need a different port.

```sh
npm start
```

Open http://localhost:3000. Create an account and a household, then share its invite code so roommates can join with their own accounts.

The app starts with an empty database. Bills use U.S. Central time for their dates. A household view shows past occurrences and the next three upcoming bills per schedule, expanding as time passes. Changes from roommates appear when the household view refreshes. The app records payments made elsewhere. Shared-state undo and the prototype’s evaluation tools were omitted.
