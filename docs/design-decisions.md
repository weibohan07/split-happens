# Design Decisions

## 1. Household-Based Organization

We organized expenses around households rather than individual friendships. Our target users are roommates who regularly share expenses with the same group of people. Each household has its own members, expenses, recurring bills, and payment history. Invite codes make it easy to bring roommates into a shared space without requiring users to add each person individually.

## 2. Weighted Expense Splitting

Instead of limiting users to equal splits or requiring them to calculate exact percentages, we use relative weights. For example, a roommate who consumes roughly half as much as another can have a weight of 0.5 instead of 1. A weight of 0 excludes someone from the expense entirely.

The interface calculates everyone's share in real time and provides a visual breakdown. This allows users to express how an expense should be divided without doing the math themselves.

## 3. Flexible Recurring Bills

Recurring expenses are not always the same amount every month. We separated recurring schedules from individual bill occurrences so that users can adjust a single bill without affecting future bills.

Users can also change the default amount, payer, and weights for future bills or stop a recurring schedule entirely. This distinction gives users control over both temporary exceptions and long-term changes while preserving previous records.

## 4. Approval Before Balance Updates

Expenses only count toward household balances once all required roommates have approved their shares and the bill date has arrived. Roommates can review expenses, attach receipts, leave comments, and request changes before approving.

Although this adds an extra step compared to immediately recording debt, we believe it helps prevent disagreements and makes shared expenses more transparent.

## 5. Simple and Transparent Settlements

We consolidate expenses between each pair of roommates into a single net balance. This reduces unnecessary payments while keeping it clear who owes whom.

Rather than integrating an actual payment service, we allow users to record payments made through Venmo, Zelle, cash, or other methods. Payment records can also be undone without removing their history. This keeps the application focused on expense management while allowing users to continue using their preferred payment methods.

## 6. Minimal and Consistent Interface

We designed the interface around a small set of clearly labeled pages: Overview, Expenses, Recurring Bills, Payments, Activity, and Household.

Frequently needed information, such as balances and pending approvals, is displayed prominently on the Overview page. More complex actions are handled through focused dialogs, with optional information hidden until needed.

We use consistent colors, typography, status indicators, and responsive layouts throughout the application. Important actions include confirmation messages or previews of their consequences to help prevent mistakes.

Further interface improvements made during development are documented in [Heuristic Evaluation](heuristic-evaluation.md).
