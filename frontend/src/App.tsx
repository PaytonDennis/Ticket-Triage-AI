import TicketCard from './components/TicketCard.tsx'

// The top-level component. For now it renders two hard-coded (fictional) tickets
// to show that one component can display different data through props.
function App() {
  return (
    <main className="app">
      <h1>Ticket Triage</h1>

      <TicketCard
        ticketId="T-1001"
        subject="Glucose meter shows error E3"
        category="device_malfunction"
        priority="high"
        summary="Customer's meter shows error E3 on every test strip since this morning."
      />

      <TicketCard
        ticketId="T-1002"
        subject="Charged twice for my subscription"
        category="billing"
        priority="medium"
        summary="Customer sees two identical charges for the October test strip plan."
      />
    </main>
  )
}

export default App
