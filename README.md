# ZBC Performance Workspace

A mobile-first board demonstration for a broadcaster's Monitoring and Evaluation function. All records, identities, signatories, values and evidence are fictional. No source workbooks, confidential records, genuine board documents or mail credentials are included.

## Present the demonstration

Open **Board walkthrough** in the sidebar. The top-right persona selector changes the participant you are presenting. The walkthrough can also take you directly to the next relevant role. Each individual scenario is repeatable using **Reset rehearsal**.

1. Start in **Overview**. Show the overdue requests, submissions awaiting evidence review, published scores with measured coverage, and matters awaiting closure. Select **Follow up** on an overdue assignment to preview its reminder. **View reminder** reopens the same message when the daily scheduler or the manager has already queued it.
2. Choose **Request update**. Ask Engineering and Programming for an evidence reference against the Studio access programme. Each recipient receives a separate assignment. Respond as Engineering. Its reminders stop while Programming's assignment stays outstanding.
3. As M&E, open **Evidence review**. Inspect the cited revision. Return it with a specific question or verify it. The confirmation names the next decision owner and opens the relevant role. Re-submissions retain earlier revisions. Use **Notifications** to inspect simulated requests, reminders and escalation. The mail adapter is a preview.
4. Open fictional board matter **BM-014**. Its evidence is already verified. Present as Executive delegate and record the closure decision. Or register a new resolution, assign it, submit evidence, verify it and close it end to end.
5. In the walkthrough, **Complete the quarterly return** issues the outstanding Engineering return. Present as the contributor, report 24 studio inspections with a checklist, then as M&E verify the revision.
6. **Moderate the contract** opens the Q1 CEO calculation trace. Agree the rating with a reason. Other measures were seeded with approved returns or explicit measurement gaps to keep a rehearsal short.
7. **Publish a board pack** freezes the current scorecard. Approve it as M&E and as the executive delegate. Export the edition as Excel or print to PDF. Revising the moderation requires a new edition; earlier snapshots remain available.
8. Open **Board briefing** on Overview to present three sections covering outstanding decisions, published scores with measurement gaps, and an editable workload scenario. Use the arrow keys to present or **Print all** for a handout. Savings are illustrative. Measure a real baseline before claiming operational impact.

The seeded reference clock begins 17 March 2027. Early Q1 submissions are intentional for the rehearsal. **Advance pilot one day** changes the synthetic clock and evaluates due reminders. The sample working calendar excludes weekends and has no loaded holiday list.

## Run the Django application

Use Python 3.12, then:

    python -m venv .venv
    . .venv/bin/activate
    pip install -r requirements.txt
    python manage.py migrate
    python manage.py runserver

Open http://127.0.0.1:8000. Local quick-start uses SQLite. Each browser session owns an isolated fictional workspace. With PostgreSQL, transactional commands lock the workspace, check its revision and record a command receipt. Retrying with the same key returns its recorded result. Visibly distinct roles in this demonstration are presenter personas.

For PostgreSQL set DATABASE_URL, or provide POSTGRES_PASSWORD and DJANGO_SECRET_KEY in the environment and run:

    docker compose up --build

Compose provides PostgreSQL, a Django/Gunicorn web service and a reminder worker. By default the port binds to localhost. Use a URL-safe generated database password or configure the database URI explicitly. The worker writes deduplicated notification previews. Run one scheduling pass with python manage.py runreminders --once.

## Architecture

- board/domain.py implements the state transitions, assessment and moderation decisions, calendar, notification intent, scoring trace and snapshot fingerprint. A request can have multiple separately resolved assignments. The demo uses versioned submissions, result references and frozen JSON scorecards.
- board/store.py and models.py persist per-workspace records with indexed collection/key identity and transactional command receipts. The session transport scopes the returned view to the selected presenter persona.
- web/ provides the responsive interface, chart and score explorers, and native Excel export with self-contained browser assets.
- scripts/build_rehearsal.py builds a private browser presentation variant. It uses the same Python rules via Pyodide 0.27.7. Changes stay in that browser's storage. The initial dashboard loads before the engine; the first write loads the local runtime. In Django mode the browser never downloads Python.
- The hosted rehearsal is suitable only for fictional content. The persona selector deliberately permits people to present different roles; production needs identity-bound grants and ZBC's approved governance policy.

Build the browser presentation with an unpacked pyodide@0.27.7 npm package:

    python scripts/build_rehearsal.py dist /path/to/unpacked/pyodide/package

Serve dist over HTTPS or localhost. The runtime files must be served from the same origin as the page.

## Verification

    python manage.py test
    node tests/scoring.cjs

The workflow suite covers independent assignments, corrections, waiver, delegation, replay protection, cross-session isolation, publication approvals, snapshot revisions and reminder deduplication. The scoring suite exercises 20 fictional template cases including SUM/LATEST, reversed direction, zero, missing values, allowable variance and threshold boundaries. The historical FY rule permits a score when Q4 exists but an earlier targeted quarter is missing; the explorer displays this warning.

## Boundaries for a live pilot

Connect approved identity, mail and private evidence repositories, confirm effective holidays, retention, export scopes and approvers. Add provider delivery receipts, external identity-bound sharing, cross-period configuration and load testing at the intended station and department counts. The hosted demo is single-presenter/browser-local. The Django service uses PostgreSQL with one isolated workspace per presenter session. Real multi-user collaboration, source-system ingestion and formal pen-test/operational acceptance are future live-pilot work.
