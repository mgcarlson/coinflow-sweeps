export default function Card({ kind = "merchant", title, note, children }) {
  return (
    <div className={"card " + kind}>
      {title && <h2>{title}</h2>}
      {note && <div className="card-note">{note}</div>}
      {children}
    </div>
  );
}
