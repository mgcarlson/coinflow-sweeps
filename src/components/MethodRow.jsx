import { Landmark, CreditCard, ChevronRight } from "lucide-react";

// A single linked payout destination, rendered with an icon so bank
// accounts and cards are visually distinct at a glance. Used both on the
// Destinations screen (clicking one jumps straight into "enter amount" for
// that destination) and inside the Withdraw amount screen's picker.
export default function MethodRow({ method, selected, onClick, showChevron = true }) {
  const Icon = method.type === "bank" ? Landmark : CreditCard;
  const title = method.type === "bank" ? `Bank account •••• ${method.last4}` : `Debit card •••• ${method.last4}`;
  return (
    <div className={"method-row" + (selected ? " selected" : "")} onClick={onClick}>
      <span className="mr-icon"><Icon size={18} /></span>
      <div className="mr-body">
        <div className="mr-title">{title}</div>
        {method.alias && <div className="mr-meta">{method.alias}</div>}
      </div>
      {showChevron && <span className="mr-chevron"><ChevronRight size={18} /></span>}
    </div>
  );
}
