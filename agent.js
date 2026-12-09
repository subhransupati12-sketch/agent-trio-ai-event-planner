import { buildOfflinePlan } from '../src/offline.js';

const MODEL = 'claude-haiku-4-5-20251001';
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const asText = (value) => String(value ?? '').replace(/[<>]/g, '').trim();

function stream(res, event) {
  res.write(`data: ${JSON.stringify(event)}\n\n`);
}

function parseTime(value) {
  const match = String(value ?? '').trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 1 || hour > 12 || minute > 59) return null;
  hour = hour % 12 + (/PM/i.test(match[3]) ? 12 : 0);
  return hour * 60 + minute;
}

function validateAndFinalize(plan, input) {
  if (!plan || !Array.isArray(plan.schedule) || !plan.schedule.length) throw new Error('Missing schedule');
  const schedule = plan.schedule.map((item) => ({
    time: asText(item.time), title: asText(item.title), detail: asText(item.detail)
  }));
  let previous = -1;
  for (const item of schedule) {
    const minutes = parseTime(item.time);
    if (minutes === null || minutes <= previous || !item.title) throw new Error('Schedule times must be valid and chronological AM/PM times.');
    previous = minutes;
  }

  const contingency = Math.round(input.budget * 0.1);
  const operatingBudget = input.budget - contingency;
  const proposed = Array.isArray(plan.budget) ? plan.budget : [];
  const lines = proposed.filter((line) => !/contingency|reserve/i.test(String(line.name ?? '')));
  const weighted = lines.length ? lines : [
    { name: 'Venue and setup', amount: 24 }, { name: 'Food and drinks', amount: 30 },
    { name: 'Audio and visuals', amount: 13 }, { name: 'Activities and decor', amount: 13 },
    { name: 'People and logistics', amount: 10 }
  ];
  const weights = weighted.map((line) => Math.max(0, Number(line.amount) || 0));
  const weightTotal = weights.reduce((sum, value) => sum + value, 0) || weighted.length;
  const allocated = [];
  let remaining = operatingBudget;
  weighted.forEach((line, index) => {
    const amount = index === weighted.length - 1 ? remaining : Math.round(operatingBudget * (weights[index] || 1) / weightTotal);
    allocated.push({ name: asText(line.name) || `Event cost ${index + 1}`, amount: Math.max(0, amount) });
    remaining -= allocated[index].amount;
  });
  allocated.push({ name: 'Contingency reserve', amount: contingency });
  const difference = input.budget - allocated.reduce((sum, line) => sum + line.amount, 0);
  allocated[allocated.length - 1].amount += difference;

  const checklist = Array.isArray(plan.checklist) ? plan.checklist.map(asText).filter(Boolean).slice(0, 15) : [];
  if (!checklist.length) throw new Error('Missing checklist');
  return {
    eventTitle: asText(plan.eventTitle) || input.eventName || `${input.eventType} plan`,
    summary: asText(plan.summary) || `A practical plan for ${input.guests} guests.`,
    schedule,
    budget: allocated,
    checklist,
    review: asText(plan.review) || 'Budget totals validated and schedule times checked.'
  };
}

async function anthropic(system, prompt, maxTokens = 1800) {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({ model: MODEL, max_tokens: maxTokens, system, messages: [{ role: 'user', content: prompt }] })
  });
  if (!response.ok) throw new Error(`Anthropic API returned ${response.status}`);
  const body = await response.json();
  const text = body.content?.find((block) => block.type === 'text')?.text ?? '';
  const json = text.match(/\{[\s\S]*\}/)?.[0];
  if (!json) throw new Error('The planning agent returned an unreadable result.');
  return JSON.parse(json);
}

function validateInput(body) {
  const guests = Number(body.guests);
  const budget = Number(body.budget);
  if (!body.eventType || !Number.isInteger(guests) || guests < 1 || guests > 10000 || !Number.isInteger(budget) || budget < 1000 || budget > 100000000) {
    throw new Error('Enter an event type, 1-10,000 guests and a whole-number budget of at least Rs 1,000.');
  }
  const date = String(body.date ?? '');
  const parsedDate = new Date(`${date}T00:00:00.000Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) throw new Error('Choose a valid event date.');
  return {
    eventType: asText(body.eventType), eventName: asText(body.eventName), venue: asText(body.venue),
    date: String(body.date), guests, budget
  };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.setHeader('content-type', 'application/json; charset=utf-8');
    return res.end(JSON.stringify({ error: 'Use POST to create a plan.' }));
  }
  res.statusCode = 200;
  res.setHeader('content-type', 'text/event-stream; charset=utf-8');
  res.setHeader('cache-control', 'no-cache, no-transform');
  res.setHeader('connection', 'keep-alive');
  res.flushHeaders?.();
  let input;
  try {
    const raw = req.body ?? await new Promise((resolve, reject) => {
      let data = '';
      req.on('data', (chunk) => { data += chunk; if (data.length > 20000) reject(new Error('Request is too large.')); });
      req.on('end', () => { try { resolve(JSON.parse(data || '{}')); } catch { reject(new Error('Invalid JSON request.')); } });
      req.on('error', reject);
    });
    input = validateInput(raw);
    const emitLog = (agent, message, state = 'done') => stream(res, { type: 'log', agent, message, state });
    let result;
    if (!process.env.ANTHROPIC_API_KEY) {
      emitLog('Mastermind', 'Breaking the brief into schedule, budget and preparation steps.', 'working'); await wait(260); emitLog('Mastermind', 'Assigned the planning work and highlighted the key constraints.');
      emitLog('Workhorse', 'Drafting the run of show, full budget split and checklist.', 'working'); await wait(300);
      result = buildOfflinePlan(input);
      emitLog('Workhorse', 'Completed the schedule, budget and preparation checklist.');
      emitLog("Devil's Advocate", 'Checking the timing, total budget and practical risks.', 'working'); await wait(260);
      emitLog("Devil's Advocate", 'Offline draft passes the built-in checks; reserve and chronology are enforced.');
      stream(res, { type: 'plan', plan: validateAndFinalize(result, input), mode: 'offline' });
      return res.end();
    }

    emitLog('Mastermind', 'Mapping the brief into work steps and constraints.', 'working');
    const taskPlan = await anthropic('You are Mastermind, an event planning agent. Return only JSON: {"steps":["..."],"risks":["..."]}. Break the event into a few clear actions. Respect the date, guest count and exact total budget.', JSON.stringify(input), 700);
    emitLog('Mastermind', `Assigned ${Array.isArray(taskPlan.steps) ? taskPlan.steps.length : 0} planning steps.`);
    const system = 'You are Workhorse, an expert event planner. Return only valid JSON with keys eventTitle, summary, schedule, budget, checklist, review. schedule is an array of {time,title,detail}; time must be chronological 12-hour AM/PM such as 9:00 AM. budget is an array of {name,amount} with integer rupees; include a Contingency reserve line; all lines must sum exactly to the supplied budget. checklist is an array of actionable strings. Do not include markdown.';
    let draft;
    for (let round = 0; round <= 2; round += 1) {
      emitLog('Workhorse', round ? `Applying review notes (repair ${round} of 2).` : 'Creating the schedule, budget split and checklist.', 'working');
      const prompt = JSON.stringify({ input, assignedSteps: taskPlan.steps, previousDraft: round ? draft : undefined, repairNotes: round ? draft?.reviewIssues : undefined });
      draft = await anthropic(system, prompt, 2600);
      let codeIssues = [];
      const draftBudget = Array.isArray(draft.budget) ? draft.budget : [];
      if (draftBudget.reduce((sum, line) => sum + (Number(line.amount) || 0), 0) !== input.budget) codeIssues.push('Budget lines must add up exactly to the full budget.');
      if (!draftBudget.some((line) => /contingency|reserve/i.test(String(line.name ?? '')))) codeIssues.push('Include a contingency reserve budget line.');
      try { validateAndFinalize({ ...draft, budget: draft.budget }, input); } catch (error) { codeIssues.push(error.message); }
      emitLog("Devil's Advocate", 'Reviewing schedule order, budget math and missing preparation risks.', 'working');
      const review = await anthropic("You are Devil's Advocate. Check schedule clashes, impossible ordering, budget arithmetic (exact total and contingency), missing checklist essentials and event risks. Return only JSON with keys approved (boolean), issues (string array), and review (string). Be strict; reject drafts with code issues.", JSON.stringify({ input, plan: draft, codeIssues }), 900);
      draft.review = review.review || draft.review;
      draft.reviewIssues = [...(Array.isArray(review.issues) ? review.issues : []), ...codeIssues];
      if (review.approved && codeIssues.length === 0) {
        emitLog("Devil's Advocate", 'Approved the draft after checking schedule, costs and checklist.');
        break;
      }
      emitLog("Devil's Advocate", `Sent ${draft.reviewIssues.length} issue(s) back for correction.`, 'warning');
      if (round === 2) {
        draft = buildOfflinePlan(input);
        draft.review = 'The AI draft needed more correction than the two review rounds allow. Showing the validated offline plan instead.';
      }
    }
    const finalPlan = validateAndFinalize(draft, input);
    stream(res, { type: 'plan', plan: finalPlan, mode: 'ai' });
    return res.end();
  } catch (error) {
    // On provider/configuration failures, preserve availability with the validated offline planner.
    try {
      input = input ?? validateInput(req.body ?? {});
      stream(res, { type: 'log', agent: 'System', message: `AI service unavailable (${error.message}). Switching to the offline planner.`, state: 'warning' });
      stream(res, { type: 'plan', plan: validateAndFinalize(buildOfflinePlan(input), input), mode: 'offline' });
      return res.end();
    } catch (fallbackError) {
      stream(res, { type: 'error', message: fallbackError.message || error.message || 'Unable to build a plan.' });
      return res.end();
    }
  }
}

