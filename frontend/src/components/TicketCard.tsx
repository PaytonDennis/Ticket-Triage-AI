import { useState } from "react";

type Ticket = { id: number; subject: string };

function TicketCard() {
  const [subject, setSubject] = useState("");
  const [tickets, setTickets] = useState<Ticket[]>([]);

  function add() {
    if (subject.trim() === "") return;
    setTickets([...tickets, { id: Date.now(), subject }]);
    setSubject("");
  }

  function remove(id: number) {
    setTickets(tickets.filter((t) => t.id !== id));
  }

  return (
    <div>
      <h1>New Ticket</h1>
      <input value={subject} onChange={(e) => setSubject(e.target.value)} />
      <button onClick={add}>submit</button>

      <ul>
        {tickets.map((t) => (
          <li key={t.id}>
            {t.subject}
            <button onClick={() => remove(t.id)}>close</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default TicketCard;
