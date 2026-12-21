import { useState } from 'react'
import { categoryLabel, formatDate, formatLabel } from '../format.ts'
import { STATUSES, type Status, type Ticket } from '../types.ts'

type TicketDetailProps = {
  ticket: Ticket
  onStatusChange: (id: number, status: Status) => Promise<void>
  onEdit?: () => void
}

function TicketDetail({ ticket, onStatusChange, onEdit }: TicketDetailProps) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleStatusChange(status: Status) {
    setSaving(true)
    setError(null)
    try {
      await onStatusChange(ticket.id, status)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update status')
    } finally {
      setSaving(false)
    }
  }

  return (
    <article className="ticket-detail">
      <div className="ticket-detail__header">
        <p className="muted">
          #{ticket.id} · opened {formatDate(ticket.createdAt)}
        </p>
        {onEdit && (
          <button type="button" className="secondary" onClick={onEdit}>
            Edit
          </button>
        )}
      </div>
      {ticket.category === 'POSSIBLE_EMERGENCY' && (
        <p role="alert" className="emergency-banner">
          This may be a medical emergency. Call 911 now.
        </p>
      )}
      <h2>{ticket.title}</h2>
      <p className="ticket-detail__description">{ticket.description}</p>

      <dl className="ticket-detail__triage">
        <dt>Name</dt>
        <dd>{ticket.customerName ?? '—'}</dd>
        <dt>Age</dt>
        <dd>{ticket.customerAge ?? '—'}</dd>
        <dt>Category</dt>
        <dd>{categoryLabel(ticket.category)}</dd>
        <dt>Priority</dt>
        <dd>
          <span className={`priority-badge priority-badge--${ticket.priority.toLowerCase()}`}>
            {formatLabel(ticket.priority)}
          </span>
        </dd>
        <dt>AI reasoning</dt>
        <dd>{ticket.triageReason ?? '—'}</dd>
      </dl>

      <label>
        Status
        <select
          value={ticket.status}
          disabled={saving}
          onChange={(e) => handleStatusChange(e.target.value as Status)}
        >
          {STATUSES.map((status) => (
            <option key={status} value={status}>
              {formatLabel(status)}
            </option>
          ))}
        </select>
      </label>
      {saving && <p className="muted">Saving…</p>}
      {error && <p role="alert" className="error">{error}</p>}
    </article>
  )
}

export default TicketDetail
