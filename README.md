# Byte-scan FNV hash table over Buffer ranges — practice ~14 ms CPU vs 35 ms Map / 44 ms regex

![make.fun](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)
![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/Chapo1245/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636-chapo124574/rank.svg)
![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/Chapo1245/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636-chapo124574/reward.svg)

Entry for the make.fun bounty [Fastest Top-10 Word Frequency Sprint in Node](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636).

`main.ts` makes one byte scan over the raw input Buffer, hashes each word with
FNV-1a plus a murmur-style finalizer, and counts occurrences in an
open-addressing hash table keyed by byte ranges (start/length in
`Int32Array`s), so no string is allocated per word occurrence. Collisions are
resolved by comparing the full word bytes (backwards for long words, which
share huge prefixes). The best 10 are kept incrementally — count descending,
then lexicographic ascending — instead of sorting every distinct word.

Measured locally (median CPU per run, practice case 1.37 MB / 209k words):
this approach ~14 ms, vs ~35 ms for a latin1-string + `Map` scan and ~44 ms
for regex match + `Map`. It also won on synthetic tie-mass (38k distinct),
88k-distinct, 430k-words/7-distinct, and mixed-whitespace cases, and matched
the reference output on all public examples plus a naive implementation on
every synthetic case.
