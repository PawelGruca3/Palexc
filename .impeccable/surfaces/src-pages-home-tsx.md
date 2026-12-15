---
version: 1
slug: "src-pages-home-tsx"
primary_target: "src/pages/Home.tsx"
related_targets: ["src/components/Shell.tsx","src/pages/Outreach.tsx"]
---

# Surface brief: CRM app shell and Today

Scope: the whole app shell (sidebar, Today home, Outreach queue, Pipeline, People, Companies, Money, Tasks, Settings/Profile). Mode: Operate.
Audience: the two PALECX founders, on their laptops, daily. Job: contact the right people today with a ready personalized message, keep every lead's next step, see cash vs. the €5,000 gate.
Constraints: not busy, not slow (send + log in one click); placeholder [X verified students signed up] blocks sending until the real number is set; nothing is sent by the app.

## Direction contract
THESIS: One calm workspace where today's next message is always one click away; it refuses the dashboard of tiles and badges every CRM template ships.
OWN-WORLD: Canon CRM at Attio/Linear craft: #F6F6F7 app ground, white panels with 1px #E8E8EC hairlines, ink #17171A / #5C5C66 / #9A9AA3, one accent #2F6BEB (tint #EEF3FE), track dots violet #7A5AF8 and teal #0E9384, status dots only (red #E5484D overdue, amber #D97706 no next step, green #18A058 done). Inter 13px base, 400/500, 600 titles only; tabular numbers; radius 6/8/12; no shadows at rest.
STORY: The founder opens Today, sees who to contact and why, copies the personalized message, marks it sent, and the follow-up schedules itself; a glance at the right rail shows cash received vs. the gate and the pipeline counts.
FIRST VIEWPORT: 232px sidebar (workspace, search ⌘K, Today, Outreach, Pipeline, People, Companies, Money, Tasks; founder switcher + profile at bottom); main = three panes: queue list (360px, grouped Overdue/Today/Tomorrow), the selected person's message composer (center, primary button "Copy & mark sent"), right rail 300px with Cash gate card and pipeline mini-table.
FORM: canon (category standard, user's choice), seed:ab555e7d5674fe9b. Signature interaction: Copy & mark sent → row slides out, next person loads, toast with Undo-free confirmation and the scheduled follow-up date. Motion grammar: 120–160ms ease-out, background and opacity only.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
