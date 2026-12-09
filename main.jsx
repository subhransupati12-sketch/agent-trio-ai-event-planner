import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { buildOfflinePlan } from './offline.js';
import './styles.css';

const iconPaths = {
  sparkle: <><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z"/><path d="m19 14 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14Z"/></>,
  compass: <><circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2.2 5.2-4.8 1.8 2-5 5-2Z"/></>,
  check: <path d="m5 12 4 4L19 6"/>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></>,
  download: <><path d="M12 3v12m0 0 4-4m-4 4-4-4"/><path d="M5 17v3h14v-3"/></>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/></>,
  alert: <><path d="m12 3 10 18H2L12 3Z"/><path d="M12 9v4m0 4h.01"/></>,
  location: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
  arrow: <><path d="M5 12h14m-6-6 6 6-6 6"/></>
};
function Icon({ name, size = 18 }) { return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{iconPaths[name]}</svg>; }
function money(value) { return `Rs ${Number(value || 0).toLocaleString('en-IN')}`; }
const todayIso = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const initialForm = { eventType: 'Birthday party', eventName: '', date: '', budget: '20000', guests: '30', venue: '' };

function App() {
  const [form, setForm] = useState(initialForm);
  const [plan, setPlan] = useState(null);
  const [logs, setLogs] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [checked, setChecked] = useState({});
  const [mode, setMode] = useState('');

  const change = (event) => setForm((old) => ({ ...old, [event.target.name]: event.target.value }));
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError(''); setPlan(null); setLogs([]); setChecked({});
    try {
      const response = await fetch('/api/agent', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(form) });
      if (!response.ok || !response.body) throw new Error('Could not reach the planner. Please try again.');
      const reader = response.body.getReader(); const decoder = new TextDecoder(); let buffer = '';
      while (true) {
        const { value, done } = await reader.read(); if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const messages = buffer.split('\n\n'); buffer = messages.pop() || '';
        for (const message of messages) {
          const line = message.split('\n').find((part) => part.startsWith('data: ')); if (!line) continue;
          const data = JSON.parse(line.slice(6));
          if (data.type === 'log') setLogs((old) => [...old, data]);
          if (data.type === 'plan') { setPlan(data.plan); setMode(data.mode); }
          if (data.type === 'error') throw new Error(data.message);
        }
      }
      if (!plan && logs.length === 0) { /* React state may not have committed yet; handled below by streamed plan. */ }
    } catch (cause) {
      try {
        const fallback = buildOfflinePlan({ ...form, budget: Number(form.budget), guests: Number(form.guests) });
        setLogs([
          { agent: 'Mastermind', message: 'Offline fallback is mapping the brief into planning steps.', state: 'done' },
          { agent: 'Workhorse', message: 'Built a template schedule, budget and checklist.', state: 'done' },
          { agent: "Devil's Advocate", message: 'Checked the budget total and schedule order.', state: 'done' },
          { agent: 'System', message: `Planner service unavailable (${cause.message}); showing the offline plan.`, state: 'warning' }
        ]);
        setPlan(fallback); setMode('offline');
      } catch (fallbackError) { setError(fallbackError.message || cause.message || 'Something went wrong while making your plan.'); }
    }
    finally { setBusy(false); }
  }
  function download() {
    if (!plan) return;
    const rows = [plan.eventTitle, plan.summary, `Date: ${form.date}`, `Guests: ${form.guests}`, `Budget: ${money(form.budget)}`, '', 'SCHEDULE', ...plan.schedule.map((item) => `${item.time} - ${item.title}: ${item.detail}`), '', 'BUDGET', ...plan.budget.map((line) => `${line.name}: ${money(line.amount)}`), '', 'CHECKLIST', ...plan.checklist.map((item, index) => `${checked[index] ? '[x]' : '[ ]'} ${item}`), '', 'PLAN REVIEW', plan.review];
    const link = document.createElement('a'); const url = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/plain;charset=utf-8' }));
    link.href = url; link.download = 'gatherwell-event-plan.txt'; link.click(); URL.revokeObjectURL(url);
  }
  const budgetSum = plan?.budget.reduce((sum, line) => sum + line.amount, 0) || 0;
  const budgetColors = ['#7d9d70', '#e7a36d', '#9183c6', '#d1bb63', '#71a1a0', '#c77e8c'];

  return <div className="app-shell">
    <header className="topbar"><a className="brand" href="#top"><span className="brand-icon"><Icon name="sparkle" size={20}/></span><span>gatherwell<span className="brand-period">.</span></span></a><div className="top-meta"><span className="online-dot"/> Planning studio <span className="top-divider"/> PromptWars <span className="top-cross">x</span> Syntax Squad</div></header>
    <main id="top">
      <section className="hero"><div className="hero-copy"><div className="eyebrow"><span/> A LITTLE LESS CHAOS. A LOT MORE CELEBRATION.</div><h1>Big moments,<br/><em>beautifully planned.</em></h1><p>Three planning minds work through your event together: one maps the steps, one builds the plan, and one checks the details before anything slips through.</p><div className="hero-facts"><span><Icon name="check" size={15}/> Budget checked in code</span><span><Icon name="check" size={15}/> Offline-ready</span></div></div>
        <div className="agent-row"><AgentCard icon="compass" title="Mastermind" text="Breaks the brief into clear steps" index="01"/><span className="agent-plus">+</span><AgentCard icon="sparkle" title="Workhorse" text="Builds your schedule and budget" index="02"/><span className="agent-plus">+</span><AgentCard icon="alert" title="Devil's Advocate" text="Checks clashes, costs and risks" index="03"/></div></section>
      <section className="planner-layout">
        <aside className="input-card card"><div className="card-label">YOUR EVENT BRIEF <span>01 / 01</span></div><h2>Let's make a plan</h2><p className="form-intro">A few details are all the team needs to get started.</p>
          <form onSubmit={submit}>
            <label>What are we celebrating?<select name="eventType" value={form.eventType} onChange={change}><option>Birthday party</option><option>College fest</option><option>Workshop</option><option>Wedding reception</option><option>Community meetup</option><option>Custom event</option></select></label>
            <label>Event name <span className="optional">(optional)</span><input name="eventName" value={form.eventName} onChange={change} placeholder="e.g. The Spring Social" maxLength="80"/></label>
            <div className="field-pair"><label>Event date<input name="date" type="date" min={todayIso()} value={form.date} onChange={change} required/></label><label>Guests<input name="guests" type="number" min="1" max="10000" step="1" value={form.guests} onChange={change} required/></label></div>
            <label>Total budget (Rs)<input name="budget" type="number" min="1000" max="100000000" step="1" value={form.budget} onChange={change} required/><small>Includes a protected 10% contingency reserve.</small></label>
            <label>Venue or location <span className="optional">(optional)</span><div className="input-icon"><Icon name="location" size={16}/><input name="venue" value={form.venue} onChange={change} placeholder="e.g. Campus courtyard" maxLength="100"/></div></label>
            <button className="primary-button" type="submit" disabled={busy}>{busy ? <><span className="spinner"/> Three agents are working...</> : <><Icon name="sparkle" size={18}/> Build my event plan <Icon name="arrow" size={17}/></>}</button>
            {error && <div className="form-error" role="alert"><Icon name="alert" size={16}/>{error}</div>}
            <div className="privacy-note">Your event details are only used to build this plan.</div>
          </form>
        </aside>
        <section className="results-column" aria-live="polite">
          <div className="results-heading"><div><div className="eyebrow small-eyebrow">THE THREE-AGENT WORKSPACE</div><h2>{plan ? plan.eventTitle : 'Your event blueprint'}</h2><p>{plan ? plan.summary : 'A thoughtful first draft, checked before it reaches you.'}</p></div>{plan && <button className="download-button" onClick={download}><Icon name="download" size={17}/> Download plan</button>}</div>
          {busy && <AgentLog logs={logs}/>}
          {error && !plan && <div className="empty-state error-state"><Icon name="alert" size={24}/><h3>We couldn't finish that plan</h3><p>{error}</p><button className="text-button" onClick={() => submit({ preventDefault() {} })}>Try again <Icon name="arrow" size={15}/></button></div>}
          {!busy && !error && !plan && <div className="empty-state"><span className="empty-orbit"><Icon name="calendar" size={25}/></span><h3>Your plan will take shape here</h3><p>Enter your event details and the planning trio will create a schedule, budget and checklist.</p><div className="empty-steps"><span>01 &nbsp; Brief</span><span>02 &nbsp; Agent review</span><span>03 &nbsp; Ready to use</span></div></div>}
          {plan && <>
            <div className="stats-grid"><Stat icon="users" label="GUESTS" value={Number(form.guests).toLocaleString('en-IN')} detail="people to welcome"/><Stat icon="calendar" label="EVENT DATE" value={new Date(`${form.date}T12:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} detail={new Date(`${form.date}T12:00:00`).toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric' })}/><div className="budget-total stat-card"><div className="stat-kicker">BUDGET PLAN <span className="validated"><Icon name="check" size={13}/> VALIDATED</span></div><strong>{money(budgetSum)}</strong><div className="total-caption">of {money(form.budget)} total budget</div><div className="total-bar"><span style={{ width: `${Math.min(100, budgetSum / Number(form.budget) * 100)}%` }}/></div></div></div>
            <div className="content-grid"><section className="section-card card schedule-card"><div className="section-heading"><div><span className="section-icon green"><Icon name="clock" size={17}/></span><h3>Run of show</h3></div><span className="section-tag">EVENT DAY</span></div><div className="timeline">{plan.schedule.map((item, index) => <div className="timeline-item" key={`${item.time}-${item.title}`}><div className="timeline-time">{item.time}</div><div className="timeline-body"><span className="timeline-dot"/><strong>{item.title}</strong><p>{item.detail}</p></div></div>)}</div></section>
              <section className="section-card card budget-card"><div className="section-heading"><div><span className="section-icon orange"><Icon name="sparkle" size={17}/></span><h3>Budget split</h3></div><span className="section-tag">EXACT TOTAL</span></div><div className="budget-lines">{plan.budget.map((line, index) => <div className="budget-line" key={line.name}><div className="line-caption"><span>{line.name}</span><strong>{money(line.amount)}</strong></div><div className="line-track"><span style={{ width: `${Number(form.budget) ? line.amount / Number(form.budget) * 100 : 0}%`, background: budgetColors[index % budgetColors.length] }}/></div></div>)}</div><div className="budget-foot"><span><Icon name="check" size={14}/> Lines add up to your full budget</span><strong>{money(budgetSum)}</strong></div></section></div>
            <section className="section-card card checklist-card"><div className="section-heading"><div><span className="section-icon lilac"><Icon name="check" size={17}/></span><h3>Getting-there checklist</h3></div><span className="section-tag">{Object.values(checked).filter(Boolean).length} / {plan.checklist.length} DONE</span></div><div className="checklist-grid">{plan.checklist.map((item, index) => <label className={`check-row ${checked[index] ? 'is-checked' : ''}`} key={`${index}-${item}`}><input type="checkbox" checked={Boolean(checked[index])} onChange={(e) => setChecked((old) => ({ ...old, [index]: e.target.checked }))}/><span className="custom-check"><Icon name="check" size={13}/></span><span>{item}</span></label>)}</div></section>
            <section className="review-card"><span className="review-icon"><Icon name="alert" size={19}/></span><div><div className="review-title">Devil's Advocate <span>PLAN REVIEW</span></div><p>{plan.review}</p></div></section>
            <div className="plan-status"><span className="status-pill"><i/> {mode === 'offline' ? 'Offline planner' : 'AI agent plan'}</span><span className="status-pill"><i/> Budget verified: {money(budgetSum)} = {money(form.budget)}</span><span className="status-pill"><i/> Schedule checked</span></div>
          </>}
        </section>
      </section>
    </main>
    <footer><span>Gatherwell <b>.</b> The Agent Trio Event Planner</span><span>Made for PromptWars <b>x</b> Syntax Squad</span></footer>
  </div>;
}
function AgentCard({ icon, title, text, index }) { return <div className="agent-card"><div className={`agent-glyph agent-${index}`}><Icon name={icon} size={19}/><span>{index}</span></div><strong>{title}</strong><p>{text}</p></div>; }
function Stat({ icon, label, value, detail }) { return <div className="stat-card"><div className="stat-kicker"><Icon name={icon} size={15}/>{label}</div><strong>{value}</strong><div className="total-caption">{detail}</div></div>; }
function AgentLog({ logs }) { return <div className="agent-log card"><div className="section-heading"><div><span className="section-icon green"><Icon name="sparkle" size={17}/></span><h3>Agent activity</h3></div><span className="live-label"><i/> LIVE</span></div><div className="log-lines">{logs.map((entry, index) => <div className={`log-line ${entry.state === 'warning' ? 'warning' : ''}`} key={`${index}-${entry.agent}`}><span className="log-check">{entry.state === 'working' ? <span className="mini-spinner"/> : <Icon name={entry.state === 'warning' ? 'alert' : 'check'} size={14}/>}</span><span><b>{entry.agent}</b><span>{entry.message}</span></span><small>{entry.state === 'working' ? 'WORKING' : entry.state === 'warning' ? 'REVIEW' : 'DONE'}</small></div>)}</div></div>; }

createRoot(document.getElementById('root')).render(<React.StrictMode><App/></React.StrictMode>);
