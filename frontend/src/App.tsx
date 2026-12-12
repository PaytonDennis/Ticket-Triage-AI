import { useEffect, useState } from 'react'
import { listTickets, updateTicketStatus } from './api.ts'
import TicketDetail from './components/TicketDetail.tsx'
import TicketFilters from './components/TicketFilters.tsx'
import TicketList from './components/TicketList.tsx'
import type { Status, Ticket, TicketFilters as Filters } from './types.ts'

const NO_FILTERS: Filters = { status: '', priority: '' }

function App() {
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  const [selected, setSelected] = useState<Ticket | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // Bumped after a change so the list is re-fetched (a ticket may no longer match the filters).
  const [reloadKey, setReloadKey] = useState(0)

  // Reload whenever the filters change. `ignore` drops responses that arrive after a newer request.
  useEffect(() => {
    let ignore = false
    listTickets(filters)
      .then((result) => {
        if (!ignore) {
          setTickets(result)
          setError(null)
        }
      })
      .catch((e: Error) => {
        if (!ignore) setError(e.message)
      })
      .finally(() => {
        if (!ignore) setLoading(false)
      })
    return () => {
      ignore = true
    }
  }, [filters, reloadKey])

  function changeFilters(next: Filters) {
    setLoading(true)
    setFilters(next)
  }

  function selectTicket(id: number) {
    setSelected(tickets.find((ticket) => ticket.id === id) ?? null)
  }

  async function changeStatus(id: number, status: Status) {
    const updated = await updateTicketStatus(id, status)
    setSelected(updated)
    setReloadKey((key) => key + 1)
  }

  return (
    <main className="app">
      <header className="app__header">
        <h1>Ticket Triage</h1>
      </header>

      <section className="app__list" aria-label="Tickets">
        <TicketFilters filters={filters} onChange={changeFilters} />
        {error && <p role="alert" className="error">{error}</p>}
        {loading ? (
          <p className="muted">Loading tickets…</p>
        ) : (
          <TicketList tickets={tickets} selectedId={selected?.id ?? null} onSelect={selectTicket} />
        )}
      </section>

      <section className="app__panel" aria-label="Ticket details">
        {selected ? (
          <TicketDetail key={selected.id} ticket={selected} onStatusChange={changeStatus} />
        ) : (
          <p className="muted">Select a ticket to see its details.</p>
        )}
      </section>
    </main>
  )
}

export default App
