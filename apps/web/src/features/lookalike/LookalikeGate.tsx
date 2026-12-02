import { AddressFull } from "../../ui/AddressFull";
import { Notice } from "../../ui/Notice";

/** Blocks a look-alike destination until the owner confirms they checked every character. */
export function LookalikeGate({
  candidate,
  imitates,
  confirmed,
  onConfirm,
}: {
  candidate: string;
  imitates: string[];
  confirmed: boolean;
  onConfirm: (v: boolean) => void;
}) {
  if (imitates.length === 0) return null;
  return (
    <div className="card" role="alert">
      <Notice kind="error">This address looks like one you know but is different. Check every character.</Notice>
      <p>
        New: <AddressFull address={candidate} />
      </p>
      {imitates.map((k) => (
        <p key={k}>
          Known: <AddressFull address={k} />
        </p>
      ))}
      <label>
        <input type="checkbox" style={{ width: "auto", marginRight: 8 }} checked={confirmed} onChange={(e) => onConfirm(e.target.checked)} />I have
        checked the full address
      </label>
    </div>
  );
}
