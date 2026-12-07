// Adds a test profile with a sample household to the app running on this computer.
// Start the app, then run `npm run seed`. Existing accounts and households are not changed.
import { currentDate, pairBalance } from '../public/split.js';

const PASSWORD = 'split-test-123';
const TEST_EMAIL = 'test@split.test';
const base = `http://localhost:${process.env.PORT || 3000}/api`;

const today = currentDate();
const daysAgo = (days) =>
  new Date(Date.parse(today) - days * 86400000).toISOString().slice(0, 10);

try {
  if (await seed())
    console.log(`Test household added. Sign in as ${TEST_EMAIL} / ${PASSWORD}`);
  else
    console.log(
      `The test profile already exists. Sign in as ${TEST_EMAIL} / ${PASSWORD}`,
    );
} catch (error) {
  console.error(
    error.cause?.code === 'ECONNREFUSED'
      ? 'Start the app with npm start first, then run npm run seed.'
      : 'Could not add the test data: ' + error.message,
  );
  process.exitCode = 1;
}

async function seed() {
  const me = await register('Test User', TEST_EMAIL);
  if (!me) return false;
  const jonah = await register('Jonah Weiss', 'jonah@split.test');
  const theo = await register('Theo Park', 'theo@split.test');
  const mei = await register('Mei Santos', 'mei@split.test');
  const sam = await register('Sam Okafor', 'sam@split.test');

  const { household } = await me.send('POST', '/households', {
    name: 'Test Household',
  });
  const home = '/households/' + household.id;
  const join = (person) =>
    person.send('POST', '/households/join', { code: household.code });
  await join(jonah);
  await join(theo);
  await join(sam);

  const even = { [me.id]: 1, [jonah.id]: 1, [theo.id]: 1 };
  const bills = async () => (await me.send('GET', home)).expenses;
  const approve = (person, bill) =>
    person.send('POST', `${home}/expenses/${bill.id}/review`, {
      decision: 'approved',
      revision: bill.revision,
    });
  async function addBill(payer, fields, approvers = []) {
    await payer.send('POST', home + '/expenses', {
      payer: payer.id,
      weights: even,
      notes: '',
      ...fields,
    });
    const bill = (await bills()).find((item) => item.title === fields.title);
    for (const person of approvers) await approve(person, bill);
    return bill;
  }
  async function pay(person, other, amount, method) {
    const { expenses, settlements } = await person.send('GET', home);
    return person.send('POST', home + '/settlements', {
      otherId: other.id,
      amount,
      method,
      confirmed: true,
      expectedBalance: pairBalance(
        person.id,
        other.id,
        expenses,
        settlements,
        today,
      ),
    });
  }

  // Sam settled up and left, so this bill is kept but can't be changed.
  await addBill(
    me,
    {
      title: 'Moving boxes and tape',
      amount: 3840,
      date: daysAgo(38),
      category: 'Household',
      weights: { [me.id]: 1, [sam.id]: 1 },
    },
    [sam],
  );
  await pay(sam, me, 1920, 'Zelle');
  await sam.send('DELETE', home + '/members/me');

  // Two active schedules and a stopped one, with past bills approved.
  for (const [person, title, amount, days, category, frequency] of [
    [jonah, 'Internet', 6200, 52, 'Internet', 'monthly'],
    [me, 'Electricity', 8450, 33, 'Utilities', 'monthly'],
    [theo, 'Cleaning service', 4500, 21, 'Household', 'weekly'],
  ])
    await person.send('POST', home + '/recurring', {
      title,
      amount,
      date: daysAgo(days),
      payer: person.id,
      category,
      weights: even,
      notes: '',
      frequency,
    });
  for (const bill of await bills())
    if (bill.recurringId && bill.date <= today)
      for (const person of [me, jonah, theo])
        if (bill.approvals[person.id] !== 'approved')
          await approve(person, bill);
  const { recurring } = await me.send('GET', home);
  const cleaning = recurring.find((item) => item.title === 'Cleaning service');
  await theo.send('POST', `${home}/recurring/${cleaning.id}/stop`, {
    revision: cleaning.revision,
    endDate: today,
  });

  // One upcoming bill differs from its schedule.
  const power = recurring.find((item) => item.title === 'Electricity');
  const nextPower = (await bills())
    .filter((bill) => bill.recurringId === power.id && bill.date > today)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  await me.send('PATCH', `${home}/expenses/${nextPower.id}`, {
    ...nextPower,
    amount: 11275,
    notes: 'Space heater month',
  });

  // Approved, with a receipt.
  const costco = await addBill(
    me,
    {
      title: 'Costco run',
      amount: 12648,
      date: today,
      category: 'Groceries',
      notes: 'Paper towels, rice, coffee and snacks',
    },
    [jonah, theo],
  );
  await me.send(
    'PUT',
    `${home}/expenses/${costco.id}/receipt?name=costco-receipt.pdf`,
    receiptPdf(['Costco run', 'Paper towels  24.99', 'Rice  31.50', 'Coffee  38.99', 'Snacks  31.00', 'Total  $126.48']),
    'application/pdf',
  );
  await addBill(
    theo,
    { title: 'Thai takeout', amount: 5730, date: daysAgo(9), category: 'Fun' },
    [me, jonah],
  );

  // Waiting on Theo, who has half a share.
  const groceries = await addBill(
    me,
    {
      title: 'Weekly groceries',
      amount: 7035,
      date: daysAgo(2),
      category: 'Groceries',
      weights: { ...even, [theo.id]: 0.5 },
      notes: 'Theo was away until Wednesday, so half a share.',
    },
    [jonah],
  );
  await theo.send('POST', `${home}/expenses/${groceries.id}/comments`, {
    text: 'Thanks, half works for me. Checking the receipt tonight.',
  });

  // Waiting on the test profile, one of them with a requested change.
  await addBill(theo, {
    title: 'Dish soap and sponges',
    amount: 2460,
    date: daysAgo(4),
    category: 'Household',
  });
  const lamp = await addBill(jonah, {
    title: 'Hallway lamp',
    amount: 3999,
    date: daysAgo(6),
    category: 'Household',
  });
  await theo.send('POST', `${home}/expenses/${lamp.id}/review`, {
    decision: 'changes',
    reason: 'Can we split this by room instead?',
    revision: lamp.revision,
  });

  // Jonah paid a big bill, so the test profile owes one roommate and is owed by another.
  await addBill(
    jonah,
    {
      title: 'Living room couch',
      amount: 48000,
      date: daysAgo(12),
      category: 'Household',
    },
    [me, theo],
  );
  await pay(me, jonah, 4000, 'Venmo');

  // A mistaken payment that was undone.
  const { settlements } = await pay(me, jonah, 500, 'Cash');
  const { expenses } = await me.send('GET', home);
  const mistake = settlements.at(-1);
  await me.send('POST', `${home}/settlements/${mistake.id}/reverse`, {
    confirmed: true,
    reason: 'Entered twice by mistake',
    expectedBalance: pairBalance(
      mistake.from,
      mistake.to,
      expenses,
      settlements,
      today,
    ),
  });

  // Mei just joined and isn't part of any bill yet.
  await join(mei);

  // A second household, for trying the switcher and leaving.
  await me.send('POST', '/households', { name: 'Test Cabin' });

  return true;
}

// Returns null when the account already exists.
async function register(name, email) {
  let cookie = '';
  async function send(method, path, body, type = 'application/json') {
    const response = await fetch(base + path, {
      method,
      headers: { cookie, ...(body ? { 'Content-Type': type } : {}) },
      body: body && (Buffer.isBuffer(body) ? body : JSON.stringify(body)),
    });
    const session = response.headers.get('set-cookie');
    if (session) cookie = session.split(';')[0];
    const data = response.status === 204 ? null : await response.json();
    if (!response.ok)
      throw Object.assign(new Error(data.error), { status: response.status });
    return data;
  }
  try {
    const { user } = await send('POST', '/auth/register', {
      name,
      email,
      password: PASSWORD,
    });
    return { id: user.id, send };
  } catch (error) {
    if (error.status === 409 && email === TEST_EMAIL) return null;
    throw error;
  }
}

function receiptPdf(lines) {
  const text = lines.map((line) => `(${line}) Tj T*`).join(' ');
  const stream = `BT /F1 12 Tf 20 TL 24 168 Td ${text} ET`;
  const objects = [
    '<</Type/Catalog/Pages 2 0 R>>',
    '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 220 200]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>',
    `<</Length ${stream.length}>>stream\n${stream}\nendstream`,
    '<</Type/Font/Subtype/Type1/BaseFont/Courier>>',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((object, index) => {
    const offset = pdf.length;
    pdf += `${index + 1} 0 obj${object}endobj\n`;
    return String(offset).padStart(10, '0') + ' 00000 n \n';
  });
  const start = pdf.length;
  pdf += `xref\n0 6\n0000000000 65535 f \n${offsets.join('')}trailer<</Size 6/Root 1 0 R>>\nstartxref\n${start}\n%%EOF`;
  return Buffer.from(pdf);
}
