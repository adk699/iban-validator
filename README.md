# iban-validator

Fastest Bulk IBAN Checksum Validator in Node — make.fun bounty entry.

[![make.fun badge](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/bounties/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![make.fun rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/adk699/iban-validator/rank.svg)](https://make.fun/bounties/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![make.fun reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/adk699/iban-validator/reward.svg)](https://make.fun/bounties/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)

## What it does

Reads `/input/<id>.in` (one candidate IBAN per line), writes one answer per
line to `/output/<id>.out`:

- `XX INVALID` when the first two compact (space-stripped) characters are not
  both ASCII letters `A-Z`;
- `CC VALID` / `CC INVALID` otherwise, where `CC` is those two letters.

A line is `VALID` when, after removing every space and upper-casing `a-z`, it is
15–34 characters long, matches `/^[A-Z]{2}\d{2}[A-Z0-9]+$/`, and moving its first
4 characters to the end and replacing `A-Z` with `10..35` gives an integer
congruent to `1 mod 97`.

## Run

```sh
node main.mjs
```

Paths come from `MAKEFUN_INPUT_DIR` / `MAKEFUN_OUTPUT_DIR`, defaulting to
`/input` and `/output`.

## Design

- raw UTF-8 byte scan, one pass per line; no regex, no BigInt, no per-line
  strings or arrays;
- mod-97 carried incrementally with at most 4-digit intermediates (`< 9700`),
  so plain doubles are exact and no `BigInt` is needed;
- the 4 leading characters (2 letters + 2 check digits) are folded into the
  remainder last, since the brief moves them to the end of the number;
- one preallocated output `Buffer`, written once per file.

## License

MIT — see [LICENSE](LICENSE).
