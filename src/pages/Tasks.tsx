import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import type { Deal, Person, Task } from '../../shared/types'
import { todayISO } from '../../shared/dates'
import { api, messageOf, useFetch } from '../api'
import { Button, EmptyState, ErrorNote, Field, PageHeader, Select, useConfirm } from '../components/ui'
import { useApp, useLabels } from '../context'
import { formatDate } from '../format'

export function Tasks() {
  const labels = useLabels()
  const { view } = useApp()
  const [params] = useSearchParams()
  const tasks = useFetch<Task[]>('/api/tasks')
  const deals = useFetch<Deal[]>('/api/deals')
  const people = useFetch<Person[]>('/api/people')
  const confirm = useConfirm()
  const [showDone, setShowDone] = useState(false)
  const [owner, setOwner] = useState(view === 'both' ? 'all' : view)
  const [title, setTitle] = useState('')
  const [due, setDue] = useState(todayISO())
  const [taskOwner, setTaskOwner] = useState(view === 'founder_b' ? 'founder_b' : 'founder_a')
  const [dealId, setDealId] = useState('')
  const [personId, setPersonId] = useState('')
  const [error, setError] = useState<string | null>(null)

  const rows = useMemo(() => {
    return (tasks.data || []).filter((task) => {
      if (!showDone && task.done) return false
      if (owner !== 'all' && task.owner !== owner) return false
      if (params.get('due') === 'today' && task.due_date !== todayISO()) return false
      return true
    })
  }, [tasks.data, showDone, owner, params])

  async function add(event: React.FormEvent) {
    event.preventDefault()
    setError(null)
    try {
      await api('/api/tasks', {
        method: 'POST',
        body: JSON.stringify({ title, due_date: due || null, owner: taskOwner, deal_id: dealId || null, person_id: personId || null, done: false }),
      })
      setTitle('')
      tasks.reload()
    } catch (err) {
      setError(messageOf(err))
    }
  }

  async function toggle(task: Task) {
    await api(`/api/tasks/${task.id}`, { method: 'PATCH', body: JSON.stringify({ done: !task.done }) })
    tasks.reload()
  }

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Tasks" lede="The next concrete step. Overdue dates are marked in red." />
      <ErrorNote>{tasks.error}</ErrorNote>
      <form className="card mb-4 grid gap-3 p-4 sm:grid-cols-2" onSubmit={(event) => void add(event)} autoComplete="off">
        <div className="sm:col-span-2">
          <Field label="New task">
            <input className="input" value={title} onChange={(event) => setTitle(event.target.value)} required />
          </Field>
        </div>
        <Field label="Due">
          <input className="input" type="date" value={due} onChange={(event) => setDue(event.target.value)} />
        </Field>
        <Field label="Owner">
          <Select value={taskOwner} onChange={(event) => setTaskOwner(event.target.value as 'founder_a' | 'founder_b')}>
            <option value="founder_a">{labels.owner('founder_a')}</option>
            <option value="founder_b">{labels.owner('founder_b')}</option>
          </Select>
        </Field>
        <Field label="Deal">
          <Select value={dealId} onChange={(event) => setDealId(event.target.value)}>
            <option value="">None</option>
            {(deals.data || []).map((deal) => <option key={deal.id} value={deal.id}>{deal.title}</option>)}
          </Select>
        </Field>
        <Field label="Person">
          <Select value={personId} onChange={(event) => setPersonId(event.target.value)}>
            <option value="">None</option>
            {(people.data || []).map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
          </Select>
        </Field>
        <div className="sm:col-span-2"><ErrorNote>{error}</ErrorNote><Button type="submit">Add task</Button></div>
      </form>
      <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
        <Select className="max-w-[12rem]" value={owner} onChange={(event) => setOwner(event.target.value)}>
          <option value="all">Any owner</option>
          <option value="founder_a">{labels.owner('founder_a')}</option>
          <option value="founder_b">{labels.owner('founder_b')}</option>
        </Select>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={showDone} onChange={(event) => setShowDone(event.target.checked)} />
          Show done
        </label>
        {params.get('due') === 'today' ? <Link className="text-teal" to="/tasks">Clear “due today”</Link> : null}
      </div>
      {tasks.data && rows.length === 0 ? (
        <EmptyState title="No tasks in this view" body="Add a follow-up, or clear the filters." />
      ) : (
        <ul className="card divide-y divide-line">
          {rows.map((task) => (
            <li key={task.id} className="flex items-start gap-3 px-4 py-3 text-sm">
              <input className="mt-1" type="checkbox" checked={task.done} onChange={() => void toggle(task)} aria-label={`Mark ${task.title} done`} />
              <div className="min-w-0 flex-1">
                <p className={task.done ? 'text-stone-400 line-through' : ''}>{task.title}</p>
                <p className={`text-xs ${task.overdue ? 'font-medium text-clay' : 'text-stone-500'}`}>
                  {formatDate(task.due_date)} · {labels.owner(task.owner)}
                  {task.deal_title ? ` · ${task.deal_title}` : ''}
                  {task.person_name ? ` · ${task.person_name}` : ''}
                </p>
              </div>
              <button
                type="button"
                className="text-xs text-clay"
                onClick={() =>
                  confirm.ask({
                    title: 'Delete this task?',
                    body: 'The task will be removed. The deal and person stay.',
                    confirm: 'Delete task',
                    action: async () => {
                      await api(`/api/tasks/${task.id}`, { method: 'DELETE' })
                      tasks.reload()
                    },
                  })
                }
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
      {confirm.dialog}
    </div>
  )
}
