# Gatherwell - The Agent Trio Event Planner

## Problem statement

Organizing a college fest, workshop or birthday party means making a schedule, splitting a limited budget and tracking many tasks. Planning by hand takes time and can result in overspending, clashing timings or forgotten items. The Agent Trio Event Planner coordinates three roles to create a practical, checked schedule, budget split and checklist.

## Solution overview

Gatherwell takes an event type, date, budget and guest count. Mastermind breaks the brief into steps, Workhorse creates the run sheet, budget and checklist, and Devil's Advocate reviews risks and can ask for up to two repairs. Code checks AM/PM chronology and the exact budget total. If the Anthropic API is not configured or available, a template planner keeps the app usable.

## Features

- Responsive event brief form with event name and optional venue.
- Live streamed activity log for Mastermind, Workhorse and Devil's Advocate.
- Chronological event-day timeline.
- Exact budget breakdown with a protected 10% contingency line.
- Checkable task list and text download.
- Offline template fallback.

## Tech stack

- Vite 4
- React 19
- Node.js serverless function (`api/agent.js`)
- Anthropic Messages API
- Plain CSS

## How to run

```sh
npm install
npm run dev
```

Open `http://127.0.0.1:5173/`.

Production build and smoke test:

```sh
npm run build
npm run test
```

## Environment variables

Create `.env` from `.env.example` and set `ANTHROPIC_API_KEY` to use the hosted model locally. The key is read only by the server function and is never bundled into front-end code. Without it, the offline planner is used. Do not commit `.env`.

## Live demo

- Requested link placeholder: `https://your-app-name.embarko.app`
- Current deployment: https://gatherwell-promptwars.embarko.app

## Screenshots

Placeholder: add a screenshot of the event brief, generated schedule, budget split and checklist here.

## Master Prompt Used

```text
You are an autonomous senior full-stack engineer. Build, run and document a complete working web app for the problem statement below. Act directly on my computer: create files, run commands, fix errors. Do not ask me questions unless you are completely blocked.

PROBLEM STATEMENT
Problem Statement: The Agent Trio (AI Event Planner)
Organising an event, whether it's a college fest, workshop or birthday party, means deciding the schedule, splitting a limited budget and keeping track of many small tasks. Doing this by hand takes time, and problems like overspending, clashing timings or forgotten items often show up too late. A single AI can draft a plan quickly, but it may not catch its own mistakes.
Your challenge is to build and deploy an AI Event Planner web app where the user enters the event type, date, budget and number of guests, and three AI agents work as a team to create a schedule, budget split and checklist:
- Mastermind: breaks the task into steps and assigns them
- Workhorse: completes each step
- Devil's Advocate: checks for mistakes and risks, and sends work back to be fixed
The goal is a plan that is practical, checked and ready to use.

RULES
- Use a simple, popular stack: Vite + React for the front end, and one serverless function (api/agent.js, Vercel style) that calls the LLM API. Read the key from the ANTHROPIC_API_KEY environment variable. Never put the key in front-end code.
- If the API call fails or no key is set, fall back to an offline template planner so the app still works.
- The agent flow is: Mastermind plans steps -> Workhorse completes each step (schedule, budget split, checklist) -> Devil's Advocate reviews -> send problems back to Workhorse, max 2 rounds -> show the final approved plan.
- Validate in code, not only with AI: budget lines must add up exactly to the entered budget, include a contingency line, and schedule times must be in chronological AM/PM order.
- Show a live agent log so the user can see each agent working.
- Keep the project under 10 MB, with a single git branch (main) and a .gitignore covering node_modules and .env files.
- The UI must be clean, modern and responsive (mobile and desktop), with loading, error and empty states, and no console errors.
- Build the MVP first, with at most 5 core features: (1) input form, (2) three-agent pipeline with live log, (3) schedule timeline, (4) budget split with bars, (5) checklist with tick boxes and download. Add optional extras only if the MVP is complete and tested.

STEPS (do them in order and actually execute them)
1. PLAN: restate the problem in 3 lines (user, pain point, goal). List the MVP features and the folder structure.
2. CREATE the project in a new folder named after the project, inside my current working directory.
3. BUILD all files in full. No placeholders and no "rest of code here".
4. INSTALL dependencies and START the local dev server. Confirm the server is running and that the page loads. If anything fails, read the error, fix it and retry until it works.
5. TEST the main user flow yourself (build passes with no errors, the core features work) and fix any bugs. Test with: Birthday party, 30 guests, Rs 20,000.
6. WRITE implementation.md in the project root, containing:
   - Problem statement
   - Approach and key design decisions
   - Tech stack and why
   - Folder structure
   - Feature-by-feature implementation notes
   - Data flow / state management
   - Edge cases handled
   - How to run locally
   - How to deploy (GitHub, then Vercel, step by step)
   - Assumptions and possible future improvements
7. WRITE README.md in the project root, containing: title, problem statement, solution overview, features, tech stack, how to run, environment variables, live demo link placeholder, screenshots placeholder, and a section titled "Master Prompt Used" that contains THIS ENTIRE PROMPT, word for word, including the problem statement I pasted, inside a code block.
8. INITIALIZE git on branch main and make one clean commit. Do not push.

FINAL OUTPUT (print exactly this at the end)
-
- 
```
