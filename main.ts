// Fastest Top-10 Word Frequency Sprint in Node — make.fun entry.
// Approach: one byte scan over the raw Buffer, FNV-1a hash per word, and an
// open-addressing hash table keyed by byte ranges in the input (start/length
// in Int32Arrays), so no string is allocated per word occurrence. Collisions
// are resolved by comparing the full word bytes. The best 10 are kept
// incrementally (count desc, then lexicographic asc) instead of sorting
// every distinct word. Measured on the 1.37 MB practice case: ~14 ms CPU,
// vs ~35 ms for a latin1-string + Map scan and ~44 ms for regex match + Map.
const fs = require('node:fs');

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const inName = fs.readdirSync(inDir).find((f) => f.endsWith('.in'));
const buf = fs.readFileSync(inDir + '/' + inName);
const n = buf.length;

// Size the table from the input length; it still grows if distinct words
// turn out denser than estimated.
let cap = 1024;
while (cap < n >> 4 && cap < 1 << 19) cap <<= 1;
let mask = cap - 1;
let starts = new Int32Array(cap);
let lens = new Int32Array(cap); // 0 = empty slot
let counts = new Int32Array(cap);
let hashes = new Int32Array(cap);
let used = 0;

function grow() {
  const os = starts, ol = lens, oc = counts, oh = hashes;
  cap <<= 1;
  mask = cap - 1;
  starts = new Int32Array(cap);
  lens = new Int32Array(cap);
  counts = new Int32Array(cap);
  hashes = new Int32Array(cap);
  for (let i = 0; i < ol.length; i++) {
    const l = ol[i];
    if (l === 0) continue;
    let idx = oh[i] & mask;
    while (lens[idx] !== 0) idx = (idx + 1) & mask;
    starts[idx] = os[i];
    lens[idx] = l;
    counts[idx] = oc[i];
    hashes[idx] = oh[i];
  }
}

let i = 0;
while (i < n) {
  let c = buf[i] - 97;
  if (c < 0 || c > 25) { i++; continue; }
  const start = i;
  let h = 2166136261 | 0;
  do {
    h = Math.imul(h ^ (c + 97), 16777619);
    i++;
    if (i >= n) break;
    c = buf[i] - 97;
  } while (c >= 0 && c <= 25);
  const len = i - start;
  // Murmur-style finalizer: spreads crafted low-bit hash collisions.
  h ^= h >>> 16;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  let idx = h & mask;
  for (;;) {
    const l = lens[idx];
    if (l === 0) {
      starts[idx] = start;
      lens[idx] = len;
      counts[idx] = 1;
      hashes[idx] = h;
      if (++used > (cap >> 1) + (cap >> 2)) grow();
      break;
    }
    if (l === len && hashes[idx] === h) {
      const s = starts[idx];
      let eq = true;
      // Long words that share a huge prefix differ near the end, so compare
      // those backwards to reject a collision on the first byte checked.
      if (len > 32) {
        for (let k = len - 1; k >= 0; k--) {
          if (buf[s + k] !== buf[start + k]) { eq = false; break; }
        }
      } else {
        for (let k = 0; k < len; k++) {
          if (buf[s + k] !== buf[start + k]) { eq = false; break; }
        }
      }
      if (eq) { counts[idx]++; break; }
    }
    idx = (idx + 1) & mask;
  }
}

// Lexicographic byte order between two table slots (prefix sorts first).
function cmpWord(a, b) {
  const la = lens[a], lb = lens[b], sa = starts[a], sb = starts[b];
  const m = la < lb ? la : lb;
  for (let k = 0; k < m; k++) {
    const d = buf[sa + k] - buf[sb + k];
    if (d !== 0) return d;
  }
  return la - lb;
}

// Keep only the best 10, sorted count desc then word asc.
const top = [];
for (let s = 0; s < cap; s++) {
  if (lens[s] === 0) continue;
  const cnt = counts[s];
  if (top.length === 10) {
    const worst = top[9];
    if (cnt < counts[worst]) continue;
    if (cnt === counts[worst] && cmpWord(s, worst) >= 0) continue;
  }
  let pos = top.length;
  while (pos > 0) {
    const o = top[pos - 1];
    if (counts[o] > cnt || (counts[o] === cnt && cmpWord(o, s) < 0)) break;
    pos--;
  }
  top.splice(pos, 0, s);
  if (top.length > 10) top.length = 10;
}

let out = '';
for (const s of top) {
  out += buf.toString('latin1', starts[s], starts[s] + lens[s]) + ' ' + counts[s] + '\n';
}
fs.writeFileSync(outDir + '/' + inName.slice(0, -3) + '.out', out);
