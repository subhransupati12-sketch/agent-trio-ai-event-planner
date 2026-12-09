# Implementation Notes

## Problem statement

Event organizers need a practical schedule, a budget split and a checklist for events such as college fests, workshops and birthday parties. Manual planning can lead to overspending, timing clashes and forgotten preparation tasks. This app uses a Mastermind, Workhorse and Devil's Advocate workflow to produce a checked event plan.

## Approach and key design decisions

- Keep the MVP focused on the event brief, agent activity, timeline, budget and checklist.
- Stream server progress as Server-Sent Events so the user can follow each agent as it works.
- Keep the Anthropic key on the server. The browser only calls `/api/agent`.
- Use a deterministic offline planner when the key is absent, an API call fails or the static host has no function route.
- Enforce the final budget total, contingency line and chronological AM/PM times in JavaScript. A model response alone is not considered validation.
- Use ASCII labels and `Rs` currency formatting in UI copy to avoid encoding-dependent emoji and currency glyphs.

## Tech stack and why

- **Vite 4 + React 19**: a common, small front-end stack with a fast local dev server and production bundling. Vite 4 is pinned because later native Windows build dependencies were blocked by this machine's application-control policy.
- **Node.js Vercel-style function** at `api/agent.js`: keeps model credentials server-side and streams the agent workflow.
- **Anthropic Messages API**: Mastermind creates tasks, Workhorse drafts a plan, and Devil's Advocate reviews and can request up to two repairs. The configured model is `claude-haiku-4-5-20251001`.
- **Plain CSS**: responsive layout without a component framework or extra runtime package.

## Folder structure

```text
agent-trio-event-planner/
|-- api/
|   `-- agent.js           # streamed serverless agent pipeline and validation
|-- src/
|   |-- main.jsx           # React form and planner interface
|   |-- offline.js         # deterministic fallback and its invariants
|   `-- styles.css         # responsive UI styles
|-- tests/
|   `-- smoke.mjs          # dev-server page and planner flow smoke test
|-- .env.example
|-- .gitignore
|-- index.html
|-- implementation.md
|-- package.json
|-- package-lock.json
|-- README.md
|-- vercel.json
`-- vite.config.js         # Vite and local serverless-function middleware
```

## Feature-by-feature implementation notes

1. **Input form**: Event type, event name, date, budget, guest count and optional venue. Browser constraints and server validation reject missing or out-of-range values.
2. **Three-agent pipeline and live log**: The API emits progress events as Mastermind assigns steps, Workhorse writes a plan, and Devil's Advocate reviews it. A review can send issues back to Workhorse for at most two repair rounds. If the API route is unavailable, the browser shows offline-mode activity and builds a template plan.
3. **Schedule timeline**: Each entry has an AM/PM time, title and detail. Code parses 12-hour times and rejects invalid or non-chronological schedules.
4. **Budget split with bars**: The full input budget is represented by the cost lines plus a 10% contingency reserve. Server validation checks the exact sum and reserve; the finalizer normalizes amounts and enforces the exact total.
5. **Checklist and download**: Checklist items are individually checkable. Download exports the schedule, cost lines, checked items and review notes as a text file.

## Data flow / state management

1. React stores form values, activity log entries, the current plan, checklist ticks, loading/error state and whether the plan is offline or AI-generated.
2. Submitting posts the event brief to `/api/agent` and reads `text/event-stream` chunks.
3. The server validates the brief, then either streams the three-agent pipeline or creates the offline plan.
4. Devil's Advocate reviews the draft. Rejected drafts return to Workhorse no more than twice. Repeated failures switch to the deterministic template.
5. Server code validates and normalizes the final schedule and budget before it emits the plan event.
6. If `/api/agent` cannot be reached at all, `src/offline.js` creates the template in the browser and applies the same budget and schedule invariants.

## Edge cases handled

- Missing or invalid event type, date, budget or guest count.
- Missing Anthropic key, provider errors, malformed AI JSON and unavailable API route.
- Invalid AM/PM strings and schedule entries that are out of chronological order.
- Missing contingency, mismatched proposed budget and rounding differences in generated cost lines.
- Review loops capped at two repairs, with an offline plan after repeated failures.
- Empty checklist output from the model.
- Long event/venue names are bounded in the form.
- Small mobile viewports, loading state, request errors and initial empty state.

## How to run locally

Requirements: Node.js 18 or newer and npm.

```sh
npm install
npm run dev
```

Open `http://127.0.0.1:5173/`. The app works offline without a model key. To try Anthropic locally, copy `.env.example` to `.env` and set `ANTHROPIC_API_KEY` there. Never commit `.env`.

Run the production build and smoke check:

```sh
npm run build
npm run test
```

The smoke test expects the local dev server on port 5173.

## How to deploy (GitHub, then Vercel)

1. Create an empty GitHub repository. In this project folder run `git init -b main` if needed, then `git add .` and `git commit -m "Build Agent Trio event planner"`.
2. Add the GitHub repository as `origin`, then push the `main` branch when ready. The first local commit for this task is intentionally not pushed.
3. In Vercel, import the GitHub repository and keep the Vite defaults: build command `npm run build`, output directory `dist`, framework Vite.
4. In Vercel project settings, add `ANTHROPIC_API_KEY` as a server-side environment variable. Do not use a `VITE_` prefix.
5. Redeploy. The `api/agent.js` Vercel function serves `/api/agent`; without the key, it uses the offline plan.
6. Visit the deployment and test the birthday example. Keep the offline fallback available in case the provider is unavailable.

The Embarko preview is deployed at https://gatherwell-promptwars.embarko.app. If a host serves only static assets, the browser-side offline planner still works; the Anthropic path requires that host to run the included function route.

## Assumptions and possible future improvements

- The 10% contingency reserve is protected from the operating budget.
- The generated schedule is a suggested single-day run sheet; venue opening hours and supplier quotes must be confirmed by the organizer.
- AI calls are text-only; there is no database or account system. Plans remain in the current browser session unless downloaded.
- Future work could persist plans, allow manual editing of activities and costs, localize currency, add multi-day schedules, and add integration tests for review-loop repair behavior.

## Verification performed

- `npm run dev`: Vite started at `http://127.0.0.1:5173/`.
- `npm run test`: passed with a Birthday party, 30 guests and Rs 20,000; the test verifies page load, all three roles in the streamed log, exact budget, contingency, chronological AM/PM times and checklist.
- `npm run build`: passed and produced the production bundle.
