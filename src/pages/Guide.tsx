import { Link } from 'react-router-dom'
import { PageHeader } from '../components/ui'

export function Guide() {
  return (
    <article className="mx-auto max-w-2xl">
      <PageHeader eyebrow="PALECX" title="How we use this" lede="A shared notebook for two founders. It is not a second product." />
      <div className="space-y-8 text-sm leading-7 text-stone-800">
        <section>
          <h2 className="font-serif text-2xl text-ink">Two buyer tracks</h2>
          <p className="mt-2">Every company and every deal says which motion it belongs to.</p>
          <p className="mt-2"><strong>Data / eval.</strong> AI companies, LegalTech teams, labs, and platforms that buy training data, test data, eval sets, gold sets, or failure reports. German-law gold sets are an early example, not the whole company. A typical path is a warm intro, then discovery, a sample, a paid pilot, and a license.</p>
          <p className="mt-2"><strong>Product-testing.</strong> Startups that ask, in public or in private, for testers and structured feedback. PALECX brings verified European students and experts. A typical path starts on Reddit, Indie Hackers, Hacker News, LinkedIn, or a local network, then a free or cheap pilot, then repeat work if it was useful.</p>
          <p className="mt-2">A company can be both, or unknown. A deal has to pick one track so the pipeline stays readable. Industry tags are optional. Early pilots are for learning.</p>
        </section>
        <section>
          <h2 className="font-serif text-2xl text-ink">The pipeline, and what “won” means</h2>
          <p className="mt-2">Stages run from new lead to nurture. Lost and paused share one column. Nobody is a customer until a real payment has a date. Moving a deal to Won asks for the contracted price and the cash that arrived. Those can differ: a €4,800 quarterly license can start with €1,600 prepaid.</p>
          <p className="mt-2">When a deal moves to first contact, set a follow-up for 3 or 7 days. Overdue next actions turn red. If a person has opted out, or is marked do not contact, the CRM will only accept a note.</p>
        </section>
        <section>
          <h2 className="font-serif text-2xl text-ink">Three different money numbers</h2>
          <p className="mt-2"><strong>Estimated value</strong> is a guess on an open deal. It is the pipeline, not cash.</p>
          <p className="mt-2"><strong>Contracted value</strong> is the price you agreed when the deal was won.</p>
          <p className="mt-2"><strong>Cash received</strong> is the payment log. The cash gate adds these payments and compares them with the prepaid target, €5,000 unless you change it in <Link className="link" to="/settings">Settings</Link>. See the ledger on <Link className="link" to="/revenue">Revenue</Link>.</p>
        </section>
        <section>
          <h2 className="font-serif text-2xl text-ink">Outreach</h2>
          <p className="mt-2">Store only what the contact made public or gave you. Use a public business email, a public post, or an introduction. Say how you may contact them in the GDPR note on the person. Offer an opt-out. Do not send bulk Reddit messages, and do not guess personal emails. Snippets are for copying. This app does not send anything.</p>
        </section>
        <section>
          <h2 className="font-serif text-2xl text-ink">Two founders, one database</h2>
          <p className="mt-2">The switcher in the sidebar is a view, not a login. Pawel and the co-founder are both admins. The owner field is who follows up. To share the database, copy <span className="font-mono text-xs">data/palecx.db</span> while only one person is writing, or exchange a JSON backup from Settings. Do not put the live database file in a folder that syncs while both of you have the app open.</p>
        </section>
      </div>
    </article>
  )
}
