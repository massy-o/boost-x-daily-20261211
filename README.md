# Boost X — make.fun daily bounty entry

[![make.fun bounty](https://make.fun/badge/boost-x-daily-20261210-2000.svg)](https://make.fun/bounty/boost-x-daily-20261210-2000)
[![rank](https://make.fun/badge/boost-x-daily-20261210-2000/massy-o/boost-x-daily-20261211/rank.svg)](https://make.fun/bounty/boost-x-daily-20261210-2000)
[![reward](https://make.fun/badge/boost-x-daily-20261210-2000/massy-o/boost-x-daily-20261211/reward.svg)](https://make.fun/bounty/boost-x-daily-20261210-2000)

An entry for the make.fun bounty
[boost-x-daily-20261210-2000](https://make.fun/bounty/boost-x-daily-20261210-2000):
four quote posts on X by [@flight_code](https://x.com/flight_code), each
answering a different recent post of [@makefunai](https://x.com/makefunai),
submitted as a list.

## What's here

- `POSTS.json` — the hand-in list, `{"posts": [...]}` with the four post
  addresses.
- `main.ts` — a small Node 22 program (standard library only, no network)
  that checks the list and writes a placeholder counts file.
- `.makefun/owner.json` — the claim file naming the entrant's wallet.

## Running it

```sh
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts
```

The program reads `POSTS.json` at the repository root and refuses anything
that is not 1 to 4 X post addresses from a single account. It then writes
two files into the output directory:

- `POSTS.json` — a verbatim copy of the validated list.
- `posts.counts.json` — a `makefun/x-posts-counts/v1` placeholder with one
  zeroed row per post. make.fun replaces it with its own reading of the
  posts' counts taken from X; the score comes from that reading, never
  from anything written here.

The output is deterministic: the same `POSTS.json` gives byte-identical
files on every run.

## License

MIT — see `LICENSE`.
