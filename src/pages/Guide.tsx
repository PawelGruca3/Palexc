import { PageHeader } from '../components/ui'

export function Guide() {
  return (
    <article className="mx-auto max-w-2xl">
      <PageHeader title="How we use this" />
      <div className="card space-y-4 p-6 text-sm leading-6 text-ink">
        <p>Data / eval is for teams buying reviewed data. Product-testing is for startups that want testers. A deal picks one track.</p>
        <p>Won needs a contracted amount and a payment with a date. An estimate, a contract, and cash received are three different numbers.</p>
        <p>Store only a public contact, or one they gave you. Opted-out people can only take a note.</p>
        <p>Both founders see the same records. Copy <span className="font-mono text-xs">data/palecx.db</span> while the app is closed, or exchange a JSON backup. Do not sync the live file.</p>
      </div>
    </article>
  )
}
