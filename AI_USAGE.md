# AI usage

Pratique has no AI inside the product: every rule is plain code, and every signature check runs in the contract. The contracts also go through the QCAI audit (docs/AUDIT.md).

AI coding assistants helped build it:

- drafting the contracts, the tests and the web app from a written specification;
- reading the QoreChain kits' published packages and documentation to find the exact message types, endpoints and precompile interfaces;
- writing the test doubles and the break checks (each security check was removed in turn to confirm a test fails without it).

Every fact the code relies on was checked by running it (tests, testnet transactions, REST calls) or by reading the pinned package or document. The testnet deployment, the demo vault run and the attack results in the README come from real runs.

## How the interface was made

The owner chose a reference design (found on Mobbin, One Page Love or Dribbble) as a mood board, and an AI coding session then built the interface from the project's own UI research in that style: the landing page, the timeline list of approved addresses, the look-alike comparison, the send form with its daily-limit meter, and the other screens. The session changed the interface layer only. The mood board was used for style only (fonts, palette, spacing, shapes, motion); none of its content, layout, images or wording was copied. Colour pairs were checked with a script, the pages were checked in a browser at desktop and phone sizes, and the tests and the production build were run after the changes.
