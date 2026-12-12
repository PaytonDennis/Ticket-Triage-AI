import { formatLabel } from '../format.ts'
import type { Ticket } from '../types.ts'
import './TicketCard.css'

type TicketCardProps = {
  ticket: Ticket
  selected?: boolean
  onSelect?: (id: number) => void
}

/** One ticket in the list. The whole card is a button so it works with keyboard and screen readers. */
function TicketCard({ ticket, selected = false, onSelect }: TicketCardProps) {
  const className = selected ? 'ticket-card ticket-card--selected' : 'ticket-card'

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
      <span className="ticket-card__category">{formatLabel(ticket.category)}</span>
      {ticket.triageReason && <span className="ticket-card__summary">{ticket.triageReason}</span>}
    </button>
  )
}

export default TicketCard
