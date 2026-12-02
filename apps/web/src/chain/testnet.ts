/**
 * Public testnet facts the pages show without a wallet: the demo vault from
 * the recorded run, its transactions, and explorer links.
 */
export const DEMO_VAULT = "0xEE600316332f9934Bb401138B66504F1540CfF5A" as const;

/** The recorded run's look-alike: same first 3 and last 4 characters as its exchange address, never funded. */
export const DEMO_LOOKALIKE = "0x78199e5853aB47674fca38891E508226a9A6B2a7" as const;

export const EXPLORER = "https://explore.qore.network";

export const RECORDED_TXS: { label: string; hash: string }[] = [
  { label: "Factory deployed", hash: "0xde831980fec0c4df46a245d78eae7a56511fe68ba5914dc03f0d021995f73ead" },
  { label: "Demo vault created", hash: "0xb2b3d922b646d7be34a1101908d8a2388fa176369ceaa664d8abcf18cbb79c4b" },
  { label: "Address requested with a post-quantum approval", hash: "0xb9b4ab58d0d0b4a1b16e4bf058fdb6629f59e30be317353bd2adaee8f9572a2e" },
  { label: "Everyday send within the limit", hash: "0x3de0c88f7b1fc3c91fd68081b2e699b692169379fbdb02bb0fe12abb40767c20" },
  { label: "Big send with a post-quantum approval", hash: "0xe3cb44aac7e18e16c926a0b082b439b91cab5ab77fd50292423eb305fdcfe73a" },
];

export const txUrl = (hash: string) => `${EXPLORER}/tx/${hash}`;
export const addressUrl = (address: string) => `${EXPLORER}/address/${address}`;
