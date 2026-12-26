# PALECX app: student sign-up and team panel

Same look as the demo platform in `Palecx-Website/platform`: black, Inter, one blue, thin lines.

- **Students:** sign-up, email link, ID check, recorded test, status page. Four languages.
- **Team panel** (`/admin/`): Overview, Needs you, Students, Agents, Map, Activity, quick search with Cmd K.

![Overview](docs/over.jpg)

![Students](docs/students.jpg)

![Map](docs/map.jpg)

The people in these pictures are invented.

## Run it

You need Node 22 or newer.

```bash
npm install
npm run demo
```

The sign-up page has a "Back to site" link to the main website, which it expects at http://127.0.0.1:8765 (`WEBSITE_URL=http://127.0.0.1:8766 npm run demo` if you serve the site on another port).

Then open http://localhost:4400/admin/ for the panel and http://localhost:4400/en/join/ for the sign-up. Email, ID check and database are fake, and everything is lost when you stop it. The panel starts empty: sign up once and you appear in it. In this mode the panel has no login, so run it on your own computer only.

## Password

The sign-up has a second page, after name and email, where the person sets a password (at least 10 characters, entered twice). It is hashed on the server with PBKDF2-SHA256 (random salt, 100,000 rounds, the most Cloudflare Workers allows) and stored as `pbkdf2-sha256$rounds$salt$hash`; the password itself is never stored or logged. `Applicant` does not carry the hash: read it with `store.getPasswordHash(id)`. The password is only set when the email signs up for the first time, so signing up again with someone else's email cannot change it.

Before this goes live against Supabase, add the column: `alter table applicants add column password_hash text;`. There is no password sign-in or reset page yet; the session still starts from the email link.

## What is not here, on purpose

This repository is public, so these stay in the private one:

- the test questions with their right answers (without them the test page says it is not open),
- the rules that spot copied text, and the instructions of the AI agents,
- the database setup, the automatic tests and every key.
