import { useEffect, useState } from 'react'
import { listTickets } from './api.ts'
import TicketFilters from './components/TicketFilters.tsx'
import TicketList from './components/TicketList.tsx'
import type { Ticket, TicketFilters as Filters } from './types.ts'

const NO_FILTERS: Filters = { status: '', priority: '' }

function App() {
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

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
  }, [filters])

  function changeFilters(next: Filters) {
    setLoading(true)
    setFilters(next)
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
          <TicketList tickets={tickets} selectedId={selectedId} onSelect={setSelectedId} />
        )}
      </section>
    </main>
  )
}

export default App
