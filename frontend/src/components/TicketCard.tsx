import { useState } from "react";

function ToDo() {
  const [text, setText] = useState("");
  const [toDo, setTodo] = useState<string[]>([]);

  function add() {
    if (text.trim() === "") return;
    setTodo([...toDo, text]);
    setText("");
  }

  function remove() {
    if (text.trim() === "") return;
    setTodo([...toDo, text]);
    setText("");
  }

  return (
    <div>
      <h1>Enter item</h1>
      <input value={text} onChange={(e) => setText(e.target.value)} />
      <button onClick={add}>submit</button>
      <button onClick={remove}>remove</button>

      <ul>
        {toDo.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

export default ToDo;
