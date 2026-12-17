# ShaadiGraph · Winter Hacks 2026

A wedding planner has already printed the seating chart. A family of four confirms at the last minute. Find a table for them, keep accessible spaces available for guests who need them, and show exactly whose table changed.

## Finish line

One planner, one winter venue, table assignments only. Start with 396 confirmed guests, then add four. Use 40 tables of 10, including 12 warm tables near heaters, 20 indoor tables and 8 draughty tables near doors. Give 10 tables two accessible positions each, including four warm tables. Accessible positions count toward capacity. Use fictional names and a labelled schematic venue. The planner supplies access and temperature information.

Ship a working local version first. Budget for one builder. Leave accounts, multiple editors, AI chat, venue drawing, drag-and-drop and individual chair assignments for later.

## Tools and setup

| Purpose | Choice | What to do |
|---|---|---|
| Source control | Git and GitHub | Make the first commit after the first passing test. Create a repo and check judge access before submission. |
| Interface | React, TypeScript, Vite, SVG and CSS | Use npm and commit the lockfile. Draw tables from coordinates. Use an HTML list alongside the map for search and keyboard access. |
| Solver | Python 3.12 and Google OR-Tools CP-SAT | Use a virtual environment. Pin tested dependencies. Keep the model independent of HTTP. |
| API and AWS | AWS Lambda Powertools for Python, API Gateway event format and Lambda | Use Powertools event routing and structured logging locally and in Lambda. Log counts, timing and solver status only. |
| Local development | Python standard library HTTP adapter and Vite proxy | Forward /api to the local handler. Test the same handler with saved synthetic API events. No cloud account needed for this path. |
| Testing | pytest, browser and stopwatch | Test constraints independently and rehearse the entire flow on the demo laptop. |
| Optional deployment | AWS SAM CLI, Docker, AWS CLI, API Gateway, Lambda and Amplify Hosting | Deploy only after the local demo passes. Package native OR-Tools dependencies in a Linux image matching Lambda's architecture. |
| Submission | QuickTime Player or OBS, GitHub README | Record a 2m40s walkthrough. Check link permissions in a private window. |

Workspace check on Dec 17 found Git, Node, npm and Python 3.12. AWS CLI, SAM CLI and Docker were absent from PATH. The default Python lacked OR-Tools and pytest. No Git remote was configured.

### First setup commands from the repository root

```sh
mkdir -p backend/tests fixtures
python3 -m venv .venv
source .venv/bin/activate
python -m pip install ortools pytest 'aws-lambda-powertools[all]'
python -c 'from ortools.sat.python import cp_model; print(cp_model.CpSolver())'
python -m pip freeze > backend/requirements.txt
npm create vite@latest frontend -- --template react-ts
cd frontend
npm install
npm run dev
```

Ignore .venv, node_modules, dist, .env, caches and .aws-sam before committing. Use synthetic data for the demo. Keep guest data in browser memory and export CSV for the planner. No database is needed for the single-session demo.

## What to build

1. **Load guests.** Offer a one-click demo and a CSV template. Validate duplicate IDs, missing references, invalid flags and conflicting rules. Show the row and a fix. Use a CSV library such as Papa Parse for import and export.
2. **Generate a plan.** Show a venue map with labelled heaters, entrances, accessible tables and capacity. Show seated count, warm requests met and unresolved constraints. Search by name and select a table to inspect its guests.
3. **Handle a late RSVP.** Toggle one pending family to confirmed. Pass the current plan back to the solver. Preview the changed tables, names and move count. Accept or discard the preview. Keep the current chart intact on failure.
4. **Export.** Download table ID, guest ID and name in table order. Exclude conflict and accessibility notes. Escape spreadsheet formulas on export.

### Data contract

- Guest CSV columns are guest_id, name, family_id, confirmed, needs_access, prefers_warm, together_id, avoid_ids. Use 0/1 flags, blank optional fields and pipe-separated guest IDs for exclusions. Family is a preference. A shared nonempty together_id means mandatory co-seating.
- Table JSON fields are id, x, y, capacity, accessible_slots and zone. Use warm, indoor or draught for zone.
- POST /api/solve accepts guests, tables and previousAssignments keyed by guest ID. Return status, assignments, movedGuestIds, warmRequestsMet, familySplits, elapsedMs and issues. Distinguish optimal, feasible, infeasible, invalid input and timeout without a solution.
- Keep backend/solver.py, backend/validate.py and backend/handler.py separate. Store repeatable examples in fixtures/ and model tests in backend/tests/.

## Solver design

1. Collapse mandatory groups into units. Each ungrouped guest is one unit. Reject impossible inputs early, including an excluded pair within a unit, a unit larger than every table, or insufficient accessible positions. Count only confirmed guests.
2. Create one Boolean per eligible unit and table. Each unit gets exactly one table. Limit headcount and accessible positions independently. For each excluded pair, forbid assigning both units to the same table. Treat exclusions as symmetric.
3. Minimize existing guests moved first. Then maximize warm requests met, then minimize extra tables used per family. For N confirmed guests use cost = moves × (N+1)² + missedWarm × (N+1) + familySplits. Count splits as the sum of extra tables beyond the first per family. New guests never count as moves. Show unmet preferences clearly.
4. Seed repeat runs with the prior chart. Start with a five-second solver budget and benchmark the actual laptop. Accept a validated feasible result and label it as such. Claim minimum moves only if proven. On timeout preserve the last plan and offer retry. On infeasibility show proven causes where known and suggest reviewing rules otherwise.
5. Independently verify every returned assignment before display. Use facts for explanations, such as “Table 8 has two accessible positions and seats the family together.”

## Build schedule · IST

| Date | Deliverable | Exit test |
|---|---|---|
| Thu Dec 17 evening | Set up environment, fixtures and solver tests. Start with 12 guests and three tables. | One valid plan and one impossible case pass. Run a first 400-person benchmark before polishing UI. |
| Fri Dec 18 | Complete solver, Powertools handler, local adapter, sample loader and map. | Click Generate and inspect a valid 396-person chart in the browser. |
| Sat Dec 19 | Add RSVP preview, accept/discard, search, CSV and failure messages. Rehearse and record a backup demo. | Add four guests, verify all 400, export and show an impossible request. |
| Sun Dec 20 | Fix defects, finish README and write-up, record final video and submit by 9 PM IST. | Verify submission receipt and all links before the midnight IST cutoff. |

If behind, drop cloud hosting first, then CSV import and visual polish. Keep the working AWS open-source integration, sample data, solver, changed-table preview and video.

## Verification and demo

- Create a known feasible 400-person seating chart first, then derive compatible rules from it. Hide the solution from the solver. Save a separate 396-person starting chart with one empty seat at each of four tables. A mandatory group of four then forces at least three existing guests to move. Include a fixture where exactly three moves work. Use the saved chart for a reproducible demo and label it as a saved plan.
- Test no-change RSVP, zero-move placement, mandatory group, symmetric exclusions, wheelchair capacity, oversubscribed warm tables, impossible input, timeout, discard and export row count. Check no duplicate or missing guests.
- Run five full-size trials and report measured times and solution status in the README. Aim for a usable result within five seconds locally. If slow, restrict repair to a few candidate tables, freeze the others and expand on failure. A failed restricted search cannot prove global infeasibility.
- Show AWS in the recording. Trace a real request through the Powertools router and show the structured result log. Label local execution accurately. If deployed, show the deployed endpoint and a matching invocation. Restrict access, set a cost alert and delete temporary infrastructure afterward.
- Video timeline: 0–20s explain the late RSVP, 20–55s inspect the saved chart, 55–105s confirm the family and review changes, 105–130s show the impossible case and preserved plan, 130–160s show AWS integration and export.
- Complete AWS Builder Center student verification. Submit the repository, short write-up and video under three minutes. Include setup, architecture, screenshots, sample input, measured results, AWS usage and limitations in the README.
