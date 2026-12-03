# The World Today — 3 December 2026

[![make.fun · news-image-20261203](https://make.fun/badge/news-image-20261203.svg)](https://make.fun/bounty/news-image-20261203?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)
[![rank](https://make.fun/badge/news-image-20261203/cihuyalomani-commits/news-image-20261203/rank.svg)](https://make.fun/bounty/news-image-20261203/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)
[![reward](https://make.fun/badge/news-image-20261203/cihuyalomani-commits/news-image-20261203/reward.svg)](https://make.fun/bounty/news-image-20261203?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)

A one-image newspaper front page summing up the world's news of Thursday
3 December 2026. Entry for the make.fun bounty
["Sum up 3 December's world news in one image"](https://make.fun/bounty/news-image-20261203)
($100, 50 places paid).

## How it works

`main.ts` (Node 22, standard library only) draws the front page from scratch —
a hand-written 5x7 bitmap font, flat vector scenes for each story, and a
hand-written PNG encoder — and writes it to `/output/entry.png`
(or `$MAKEFUN_OUTPUT_DIR` when set). Deterministic: every run produces the
same bytes.

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Output: a 1024x1024 PNG, about 23 KB, well under the 1 MiB cap.

## The six stories

1. **Ukraine (lead)** — Russian strikes kill at least 25 across Ukraine;
   shopping centre hit in Kyiv, German embassy damaged, Berlin summons
   Moscow's envoy. (BBC; Reuters)
2. **Strait of Hormuz** — Oil tanker explodes on a sea mine while leaving
   the strait. (Reuters)
3. **Washington** — US Senate unanimously passes the Epstein Files
   Transparency Act II, a day after the House passed it 419-4. (OneTurn)
4. **Nepal** — Nearly 4,000 people missing since August's floods declared
   dead; toll nearly doubles to 5,366. (AP)
5. **Riyadh** — Houthi missile debris injures four in an office tower.
   (Al Jazeera)
6. **Israel** — Eisenkot back on track to unseat Netanyahu. (Just Security)

Footer: Nvidia chief faces Senate hearing on China chips; Nobel Peace Prize
chair ousted; 100+ feared dead as a migrant boat sinks off Mauritania.

## License

MIT — see `LICENSE`.
