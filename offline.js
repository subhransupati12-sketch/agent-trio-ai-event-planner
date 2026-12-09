const commonSchedule = [
  ['9:00 AM', 'Crew call and venue setup', 'Walk the space, place signs and test the sound.'],
  ['10:00 AM', 'Guest arrivals', 'Set up check-in, welcome music and a visible help point.'],
  ['10:30 AM', 'Opening moment', 'Welcome guests and explain the day and facilities.'],
  ['11:00 AM', 'Main program, part one', 'Follow the cue sheet and keep a short reset break.'],
  ['12:30 PM', 'Food and mingling', 'Stagger serving to keep queues comfortable.'],
  ['1:30 PM', 'Main program, part two', 'Resume on time with a five-minute warning.'],
  ['3:00 PM', 'Closing and group moment', 'Thank contributors, share next steps and take a photo.'],
  ['3:30 PM', 'Pack-down and venue check', 'Count hired items, clear waste and sign off with the venue.']
];

function toPlanSchedule(type) {
  const lower = type.toLowerCase();
  if (lower.includes('birthday')) return [
    ['4:00 PM', 'Setup and sound check', 'Decorate, test the playlist and confirm cake storage.'],
    ['5:00 PM', 'Guest arrivals', 'Welcome guests and offer a simple arrival activity.'],
    ['5:45 PM', 'Welcome and group photo', 'Share a short welcome and gather everyone together.'],
    ['6:00 PM', 'Food and mingling', 'Serve in waves to keep queues moving.'],
    ['7:00 PM', 'Cake and celebration', 'Bring out the cake; assign someone candles and a lighter.'],
    ['7:30 PM', 'Games and goodbyes', 'Close with short games, thank-yous and a tidy exit.']
  ];
  if (lower.includes('workshop')) return [
    ['9:00 AM', 'Doors open and coffee', 'Set up registration, name tags and refreshments.'],
    ['9:30 AM', 'Welcome and goals', 'Cover housekeeping, accessibility and the session plan.'],
    ['10:00 AM', 'First workshop session', 'Keep the topic focused and leave room for questions.'],
    ['11:15 AM', 'Refreshment break', 'Reset the room and prepare the next activity.'],
    ['11:35 AM', 'Hands-on group activity', 'Share clear prompts and name a timekeeper.'],
    ['1:00 PM', 'Showcase and close', 'Share takeaways, thank the team and outline next steps.']
  ];
  return commonSchedule;
}

function parsedMinutes(value) {
  const match = String(value).match(/^(\d{1,2}):(\d{2}) (AM|PM)$/);
  if (!match) return null;
  const hour = Number(match[1]); const minute = Number(match[2]);
  if (hour < 1 || hour > 12 || minute > 59) return null;
  return ((hour % 12) + (match[3] === 'PM' ? 12 : 0)) * 60 + minute;
}

export function buildOfflinePlan(input) {
  const reserve = Math.round(input.budget * 0.1);
  const operating = input.budget - reserve;
  const categories = [
    ['Venue and setup', 24], ['Food and drinks', 30], ['Audio and visuals', 13],
    ['Activities and decor', 13], ['People and logistics', 10]
  ];
  const weight = categories.reduce((sum, [, value]) => sum + value, 0);
  let left = operating;
  const budget = categories.map(([name, share], index) => {
    const amount = index === categories.length - 1 ? left : Math.round(operating * share / weight);
    left -= amount;
    return { name, amount };
  });
  budget.push({ name: 'Contingency reserve', amount: reserve });
  const total = budget.reduce((sum, item) => sum + item.amount, 0);
  budget[budget.length - 1].amount += input.budget - total;
  const schedule = toPlanSchedule(input.eventType).map(([time, title, detail]) => ({ time, title, detail }));
  let lastTime = -1;
  for (const item of schedule) {
    const time = parsedMinutes(item.time);
    if (time === null || time <= lastTime) throw new Error('The offline schedule failed its time-order check.');
    lastTime = time;
  }
  if (budget.reduce((sum, item) => sum + item.amount, 0) !== input.budget) throw new Error('The offline budget failed its total check.');
  return {
    eventTitle: input.eventName || `${input.eventType} plan`,
    summary: `A practical first draft for ${input.guests} guests${input.venue ? ` at ${input.venue}` : ''}.`,
    schedule,
    budget,
    checklist: [
      'Confirm venue booking, access hours and a weather backup',
      'Get supplier quotes and note payment due dates',
      'Collect dietary, allergy and accessibility requirements',
      'Assign named owners for setup, check-in and cleanup',
      'Prepare signs, guest list and a printed run sheet',
      'Test microphone, speakers, projector and power',
      'Pack first aid, tape, chargers and spare supplies',
      'Confirm cleanup plan and hired-item return'
    ],
    review: 'Offline plan ready. Confirm supplier quotes, dietary needs, accessibility and venue access before booking.'
  };
}
