# Split Happens

[Open the live app](https://split-happens.onrender.com/). The first request after a period of inactivity can take about a minute on Render's free plan.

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

## Deploy on Render

Create a Node Web Service from `main` with Node 22.9 or later in the Node 22 LTS line, `npm ci` as the build command, `npm start` as the start command, and `/` as the health check path. Enable automatic deploys on commit. Render provides `PORT` and HTTPS.

Set `NODE_ENV=production` and store `SESSION_SECRET` and `MONGODB_URI` in the service's environment variables. Use a randomly generated session secret. The Atlas URI must include the `split_happens` database name. Grant the app user `readWrite` on that database and allow the Render service's outbound CIDR ranges in Atlas.

## Change who shares a recurring bill

Under **Recurring bills**, open **Manage schedule**, then choose **Edit future bills** to change the amount, the payer, or anyone's weight. Use this to include a new roommate. Changes apply to bills after today; past bills and one-time changes stay as they are.

## Stop a recurring bill

Under **Recurring bills**, open **Manage schedule**, then choose **Stop schedule**. The confirmation shows the cutoff date in U.S. Central time. Stopping keeps today's and past bills, their approvals and comments, and recorded payments. All bills after the cutoff are canceled, including future one-time overrides. The stopped schedule remains available for reviewing history, but its future bills can no longer be edited. Create a new schedule if the bill starts again.

## Rename or leave a household

Any member can choose **Rename** on the **Household** page. The change is recorded in household activity.

To leave, choose **Leave** on the same page. You can leave once your balance with every roommate is $0.00 and no unfinished bill, upcoming bill, or active schedule includes you. Until then, the dialog lists what is left with a button to fix each item. After someone leaves:

- Their name stays on past bills and payments. Those records can no longer be edited, removed, or undone, because that would reopen a settled balance. Comments and receipts still work.
- If they created the household, the member who joined earliest becomes the creator and can replace the invite code.
- If they were the last member, the household is kept and can be rejoined with its invite code.

## Edit your profile

Choose your name at the bottom of the sidebar to change your name or password. Changing your password does not sign out your other devices.

## Undo a recorded payment

Open **Payments** to see the household's payment history. The person who recorded a payment can choose **Undo payment**, review the current and resulting balances, and enter a reason. Undoing removes the payment's effect on balances; it does not transfer or refund money. The original payment stays in history marked **Undone**, with the reason, time, and person who undid it. Household activity also records the correction. To fix an amount, undo the incorrect record and record the correct payment from **Overview**.

