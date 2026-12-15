# PALECX CRM

Local CRM for two founders. It keeps companies, people, and a two-track pipeline (data / eval, and product-testing), plus activities, tasks, a payment ledger, and CSV import. Nothing here sends email or needs an account.

## Requirements

- Node.js 20 or newer

## Run

```bash
npm install
npm run dev
```

Open http://127.0.0.1:5173. The app listens on localhost only. There is no password. Do not expose the port on a shared network.

The first launch creates `data/palecx.db` and fills it with fictional demo rows, marked Demo in the UI. Delete those rows when you start real work.

To run the built files:

```bash
npm run build
npm start
```

That serves the app at http://127.0.0.1:3000.

## Where the data lives

SQLite file: `data/palecx.db` (WAL mode). The folder is created automatically.

## Backup

In Settings, export JSON for a full backup and CSV for one list at a time (companies, people, deals, payments, tasks, activities). Restore replaces the whole database. Confirm before you do it.

## How two founders share it

Both people are admins. The sidebar switcher is only a view. The owner field on a lead is who follows up.

Copy `data/palecx.db` when the other person does not have the app open, or send a JSON export and restore it on the other machine. Do not leave the live database in iCloud, Dropbox, or Drive while both of you are writing. SQLite files corrupt if two processes, or a sync tool, write them at once.

## CSV import

Import → upload or paste a file, preview the mapping, then import.

- Generic contacts: [docs/templates/contacts.csv](docs/templates/contacts.csv)
- Reddit tester leads: [docs/templates/reddit-tester-leads.csv](docs/templates/reddit-tester-leads.csv)

The Reddit preset expects columns such as `date`, `subreddit`, `post_title`, `product_or_startup_name`, `what_product_is`, `platform`, `ai_related`, `reddit_username`, `post_url`, `public_contact`, `website_url`, `lead_quality`, and `status`. Each row becomes a product-testing company, a person, a deal (New, or Qualified when lead quality is high), and a note with the post. A row whose post URL was already imported is skipped.

A deal is not marked Won by a spreadsheet. Won requires a contracted amount and a real payment, entered in the pipeline.

## How we use it

The same note is in the app under **How we use this**, and in [docs/how-we-use-this.md](docs/how-we-use-this.md). Short version: two buyer tracks, no “customer” without cash and a date, three different money numbers (estimate, contract, cash received), and public-contact-only outreach.

## Tests

```bash
npm test
```

Covers CSV mapping (including the Reddit preset) and the stage / payment rules.
