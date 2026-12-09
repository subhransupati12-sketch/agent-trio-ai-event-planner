const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:5173';
const page = await fetch(base);
if (!page.ok) throw new Error(`Page did not load: HTTP ${page.status}`);
const html = await page.text();
if (!html.includes('Gatherwell') || !html.includes('/src/main.jsx')) throw new Error('App entry HTML is missing expected content.');

const response = await fetch(`${base}/api/agent`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ eventType: 'Birthday party', eventName: '30th Birthday', date: '2027-01-15', budget: 20000, guests: 30, venue: 'Community Hall' })
});
if (!response.ok) throw new Error(`Planner endpoint failed: HTTP ${response.status}`);
const text = await response.text();
const events = text.split('\n\n').filter(Boolean).map((part) => JSON.parse(part.slice(part.indexOf('data: ') + 6)));
const logs = events.filter((event) => event.type === 'log');
const result = events.find((event) => event.type === 'plan');
if (!result) throw new Error('Planner did not return a plan.');
for (const role of ['Mastermind', 'Workhorse', "Devil's Advocate"]) {
  if (!logs.some((entry) => entry.agent === role)) throw new Error(`Missing live log for ${role}.`);
}
const plan = result.plan;
const total = plan.budget.reduce((sum, line) => sum + line.amount, 0);
if (total !== 20000) throw new Error(`Budget lines total ${total}, expected 20000.`);
if (!plan.budget.some((line) => /contingency/i.test(line.name))) throw new Error('Contingency line is missing.');
const minutes = (value) => {
  const match = value.match(/^(\d{1,2}):(\d{2}) (AM|PM)$/);
  if (!match) throw new Error(`Invalid time format: ${value}`);
  return ((Number(match[1]) % 12) + (match[3] === 'PM' ? 12 : 0)) * 60 + Number(match[2]);
};
for (let index = 1; index < plan.schedule.length; index += 1) {
  if (minutes(plan.schedule[index].time) <= minutes(plan.schedule[index - 1].time)) throw new Error('Schedule is not in chronological order.');
}
if (plan.checklist.length < 5) throw new Error('Checklist has too few items.');
console.log(`PASS: page loads; ${result.mode} birthday plan for 30 guests; Rs ${total} exact budget; contingency, chronological schedule, checklist and all agent logs verified.`);
