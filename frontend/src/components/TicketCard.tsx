import { categoryLabel, formatLabel } from '../format.ts'
import type { Ticket } from '../types.ts'
import './TicketCard.css'

type TicketCardProps = {
  ticket: Ticket
  selected?: boolean
  onSelect?: (id: number) => void
}

const PREVIEW_LENGTH = 120

function previewOf(description: string): string {
  return description.length > PREVIEW_LENGTH ? `${description.slice(0, PREVIEW_LENGTH).trimEnd()}…` : description
}

function TicketCard({ ticket, selected = false, onSelect }: TicketCardProps) {
  const className = selected ? 'ticket-card ticket-card--selected' : 'ticket-card'
  const summary = ticket.summary ?? previewOf(ticket.description)

  return (
    <button
      type="button"
      className={className}
      aria-pressed={selected}
      onClick={() => onSelect?.(ticket.id)}
    >
      <span className="ticket-card__header">
        <span className="ticket-card__id">#{ticket.id}</span>
        <span className="ticket-card__badges">
          <span className="status-badge">{formatLabel(ticket.status)}</span>
          <span className={`priority-badge priority-badge--${ticket.priority.toLowerCase()}`}>
            {formatLabel(ticket.priority)}
          </span>
        </span>
      </span>
      <span className="ticket-card__subject">{ticket.title}</span>
      <span className="ticket-card__category">{categoryLabel(ticket.category)}</span>
      <span className="ticket-card__summary">{summary}</span>
    </button>
  )
}

export default TicketCard
