# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Two co-founders of PALECX: Alexander Colucci (Berlin, CODE University; ops, quality process, auditor recruiting) and Pawel Gruca (Munich; network). Both are admins. They open the CRM on their own laptops, usually at the start of the day and again after sending messages, to decide who to contact, send personalized messages by hand (LinkedIn, Reddit, email), log what happened, and check whether money has arrived.

## Product Purpose
A local CRM (runs only on 127.0.0.1, SQLite file) that keeps companies, people, a two-track pipeline, activities, tasks, a payment ledger and outreach messages. Success: every lead has a next step, every person to contact has a ready personalized message, and nobody confuses an estimate with cash.

## Positioning
Built around PALECX's two buyer tracks (Data / eval and Product-testing) and its rules: a deal is Won only with a contracted price and a real dated payment; three separate money numbers (estimate, contract, cash received); a cash gate (default €5,000 prepaid by 15 Mar 2027); public-contact-only outreach with opt-out respected. The app never sends anything itself.

## Operating Context
- Leads come from public LinkedIn posts, Reddit, Indie Hackers, Hacker News, Freelancer jobs, tenders and warm intros. Research reports live in the PALECX repo (`reports/`), imported as JSON/CSV.
- Outreach order on LinkedIn: public comment first, then a connection request with a short note, no cold DMs (German UWG/GDPR). Max ~5–8 comments a day, each one personalized, in the post's language (EN/DE/FR/IT/NL/PL).
- Messages may contain the placeholder `[X verified students signed up]`, which must be replaced with the real number before sending; never invented.
- Sharing between founders: copy `data/palecx.db` or exchange a JSON backup.

## Capabilities and Constraints
- Stack: Hono + better-sqlite3 server, React 19 + Vite + Tailwind 3 client, TypeScript; Node ≥ 20.
- Home must serve three jobs at once: today's outreach queue, the pipeline, and money vs. the cash gate.
- Must not feel busy and must not be slow to use: sending a message and logging it should take one or two clicks.
- No authentication; localhost only.

## Evidence on Hand
Real lead data from 15 Dec 2026 research (LinkedIn batch 1: 26 leads; batch 2: 51 leads; "Find clients by Friday" report). Demo rows are fictional and marked Demo. No customers, payments or testimonials exist yet; never fabricate them. The verified-student count is unknown.

## Product Principles
1. Next step always visible: no lead without a next action and date.
2. Cash is only cash: estimates and contracts are never shown as money received.
3. Human sends, CRM prepares: messages are drafted and copied, never sent automatically.
4. Respect the opt-out: opted-out people can only receive a note.
5. Fewer clicks over more features.

## Brand Commitments
- Look (chosen by Alexander, 15 Dec 2026): "simple, elegant and professional" — the category standard played straight, at the craft level of Attio, Linear and Twenty. No themed metaphors (rail boards, tickets, signage). Must not feel busy or slow.
- Name: PALECX. Messages are signed by the founder who sends them (e.g. "— Alexander, PALECX").
