import type { Ticket } from '../types.ts'
import TicketCard from './TicketCard.tsx'

type TicketListProps = {
  tickets: Ticket[]
  selectedId: number | null
  onSelect: (id: number) => void
}

function TicketList({ tickets, selectedId, onSelect }: TicketListProps) {
  if (tickets.length === 0) {
    return <p className="muted">No tickets match these filters.</p>
  }

  return (
    <ul className="ticket-list">
      {tickets.map((ticket) => (
        <li key={ticket.id}>
          <TicketCard ticket={ticket} selected={ticket.id === selectedId} onSelect={onSelect} />
        </li>
      ))}
    </ul>
  )
}

export default TicketList
