export function BarChart({
  title,
  items,
}: {
  title: string
  items: { label: string; value: number; display?: string }[]
}) {
  const max = Math.max(0, ...items.map((item) => item.value))
  const empty = max === 0
  return (
    <section className="card p-5">
      <h2 className="font-serif text-xl">{title}</h2>
      {empty ? (
        <p className="mt-8 text-sm text-muted">No data yet.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {items.map((item) => (
            <li key={item.label}>
              <div className="mb-1 flex items-baseline justify-between gap-3 text-xs">
                <span className="truncate">{item.label}</span>
                <span className="nums shrink-0 text-muted">{item.display ?? item.value}</span>
              </div>
              <div className="meter" aria-hidden="true">
                <span style={{ width: item.value <= 0 ? '0%' : `${Math.max(4, (item.value / max) * 100)}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
