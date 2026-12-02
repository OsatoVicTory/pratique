/** A full address in groups of four characters, so people can compare it. Never shortened. */
export function AddressFull({ address, className = "" }: { address: string; className?: string }) {
  const groups = address.match(/.{1,4}/g) ?? [address];
  return (
    <code className={`addr ${className}`} title={address} aria-label={address}>
      {groups.join(" ")}
    </code>
  );
}
