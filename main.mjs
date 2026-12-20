import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const inputDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// IBAN validator per the brief.
//   Per line: drop every space (U+0020), upper-case a-z, then answer
//   "XX INVALID" unless the first two compact chars are both ASCII letters A-Z
//   (then CC = those two letters). With CC known the line is VALID iff
//   15 <= compact length <= 34, compact matches /^[A-Z]{2}\d{2}[A-Z0-9]+$/, and
//   moving the first 4 chars to the end and replacing A-Z by 10..35 yields an
//   integer congruent to 1 mod 97. Output "CC VALID" / "CC INVALID" per line.
//
// Hot path:
//   * raw byte scan, one pass per line; no regex, no BigInt, no per-line strings
//   * mod 97 incremental, one fold per body char: digit v -> rem = (rem*10 + v) % 97,
//     letter v in 10..35 -> rem = (rem*100 + v) % 97. Intermediates < 9700.
//   * the first 4 compact chars (2 letters + 2 check digits) are folded LAST
//     because the brief moves them to the end of the number
//   * one preallocated output buffer, written once per file

const SPACE = 32;
const LF = 10;
const CR = 13;

// ASCII value: digits -> 0..9, A..Z -> 10..35, everything else -1.
const VAL = new Int8Array(128).fill(-1);
for (let d = 0; d < 10; d++) VAL[48 + d] = d;
for (let a = 0; a < 26; a++) VAL[65 + a] = 10 + a;

function processFile(name) {
  const outName = name.replace(/\.in$/, '.out');
  const buf = readFileSync(inputDir + '/' + name);
  const len = buf.length;
  // Each output line is at most 11 bytes ("XX INVALID\n") and consumes at least
  // one input byte (its LF), so len * 11 + 16 is a safe upper bound.
  const out = Buffer.allocUnsafe(len * 11 + 16);
  let o = 0;

  let i = 0;
  while (i < len) {
    // One line [ls, le): stops at LF, or a lone CR (tolerated per the rules).
    const ls = i;
    let j = i;
    while (j < len) {
      const c = buf[j];
      if (c === LF || c === CR) break;
      j++;
    }
    const le = j;
    if (j < len) {
      if (buf[j] === CR && j + 1 < len && buf[j + 1] === LF) i = j + 2;
      else i = j + 1;
    } else {
      i = j;
    }

    // Compact pass over [ls, le).
    // lead0, lead1: compact chars 0,1 (upper-cased) -> CC; both must be A-Z
    // lead2, lead3: compact chars 2,3 -> check digits; both must be 0-9
    // total: compact char count; ok: pattern still holds so far
    let lead0 = 0, lead1 = 0, lead2 = 0, lead3 = 0;
    let total = 0;
    let ok = true;
    let rem = 0;
    let chunk = 0;       // pending body value (digits accumulate here, <= 99)
    let chunkDigits = 0; // 0..2 digits pending

    for (let p = ls; p < le; p++) {
      let b = buf[p];
      if (b === SPACE) continue;
      if (b >= 97 && b <= 122) b -= 32; // a-z -> A-Z
      const v = b < 128 ? VAL[b] : -1;
      if (v < 0) { ok = false; break; }
      total++;
      if (total === 1) {
        if (v < 10) { ok = false; break; }
        lead0 = b;
      } else if (total === 2) {
        if (v < 10) { ok = false; break; }
        lead1 = b;
      } else if (total === 3) {
        if (v >= 10) { ok = false; break; }
        lead2 = v;
      } else if (total === 4) {
        if (v >= 10) { ok = false; break; }
        lead3 = v;
      } else if (v < 10) {
        // body digit: one digit
        if (chunkDigits === 2) {
          rem = (rem * 100 + chunk) % 97;
          chunk = v;
          chunkDigits = 1;
        } else if (chunkDigits === 1) {
          chunk = chunk * 10 + v;
          chunkDigits = 2;
        } else {
          chunk = v;
          chunkDigits = 1;
        }
      } else {
        // body letter: two digits (10..35); flush a pending digit chunk first
        if (chunkDigits === 2) {
          rem = (rem * 100 + chunk) % 97;
        } else if (chunkDigits === 1) {
          rem = (rem * 10 + chunk) % 97;
        }
        chunk = v;
        chunkDigits = 2;
      }
    }

    // ---- decide & write one answer line ----
    if (lead0 < 65 || lead0 > 90 || lead1 < 65 || lead1 > 90) {
      out.write('XX INVALID\n', o, 'latin1'); o += 11;
      continue;
    }
    out[o++] = lead0;
    out[o++] = lead1;

    if (!ok || total < 15 || total > 34) {
      out.write(' INVALID\n', o, 'latin1'); o += 9;
      continue;
    }
    if (chunkDigits === 2) rem = (rem * 100 + chunk) % 97;
    else if (chunkDigits === 1) rem = (rem * 10 + chunk) % 97;
    // fold the 4 moved chars LAST: letters 2 digits each (10..35), check digits 1 each
    rem = (rem * 100 + (lead0 - 55)) % 97;
    rem = (rem * 100 + (lead1 - 55)) % 97;
    rem = (rem * 10 + lead2) % 97;
    rem = (rem * 10 + lead3) % 97;
    if (rem === 1) {
      out.write(' VALID\n', o, 'latin1'); o += 7;
    } else {
      out.write(' INVALID\n', o, 'latin1'); o += 9;
    }
  }
  writeFileSync(outputDir + '/' + outName, out.subarray(0, o));
}

const tag = process.argv[2];
if (tag === '--id' && process.argv[3]) {
  processFile(process.argv[3] + '.in');
} else {
  for (const f of readdirSync(inputDir)) {
    if (f.endsWith('.in')) processFile(f);
  }
}
