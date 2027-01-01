# Interactive showcase · 2.6

The public site serves site/demo as static HTML, CSS and JavaScript. It runs under a project subpath or directly from the extracted demo folder. The release also includes a single-file HTML build.

The browser keeps a draft, completed leads and stage changes under one session storage key. Reset clears this sandbox only. When storage is blocked the current view works in memory. Do not enter personal data. A CSV contains the filtered rows, excludes contacts and neutralizes spreadsheet formula prefixes.

## What is simulated

The guided interview accepts free text for the name, goal, budget and timeline. Service choices tailor the goal suggestion. Contact details are fictional. Each completed interview creates one record. The four stages are simplified for demonstration. Replay shows the collected answers and questions. Summary text is assembled locally. No request is made to FastAPI, Telegram, email, CRM or an AI model.

A score uses the same budget, urgency, goal length, name, service and email rules as backend/app/services/scoring.py. The email bonus applies only when an email is present. The full application supports configurable workflows, event playback and external integrations. Its dashboard and the sandbox have separate data.

## Metrics

Open pipeline is the sum of proposed budgets outside Won. Won share divides won records by all completed leads, including samples. Neither measure proves revenue. All charts and counts are recomputed on each view. Search and service filters apply only to the pipeline and its export.

## Tour transcript

The opening slider uses a fictional email lead with a complete brief. The next scene is a capture of the hosted chat after a sample first name. The remaining walkthrough is an isolated browser simulation.

Avery requests sales automation with a $5,000 budget and an urgent start. The interview records seven answers and scores the opportunity at 90 points. The handoff shows the brief, scoring rules, CRM entry and a Telegram preview. Qualify the lead, search for Avery, move the deal to Proposal and then Won. The sum of won budgets increases by $5,000. All figures are illustrative.

There are 16 sample leads. Reset restores them immediately. The tab also expires changes after 30 minutes without a save.

## Verification

From the repository root, using Node 22 or newer, install the browser test tools in a disposable checkout.

```sh
npm install --no-save --no-package-lock playwright@1.66.1 axe-core@4.14.1
npx playwright install chromium webkit
node showcase-tests/portfolio.mjs
node showcase-tests/demo.mjs
node showcase-tests/offline.mjs
```

Set DEMO_URL to an existing demo URL for hosted checks. The suite uses fresh contexts and runs the lead journey, contact options, HTML escaping, invalid input, stage changes, reload and reset at widths from 320 to 1440 CSS pixels. Chromium also checks drag-and-drop, CSV and selected axe rules. These checks do not cover physical devices or assistive technologies.

GitHub Actions runs backend and frontend tests, migrations, dependency audits, Docker builds and the demo tests. After successful main-branch checks, the Pages job reads pytest JUnit, coverage XML and Vitest JSON to build the badges. It deploys only site/. The reports and credentials stay out of the site.
