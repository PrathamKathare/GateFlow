# Design reference: Ascend (summary)

Source: a GetLayers prompt supplied by the developer on 2026-12-28. It describes a single-file
Three.js page; GateFlow borrows its visual language only.

## Tokens
bg `#04060f`, bg-2 `#060a18`, ink `#f3f6ff`, muted `#9aa6c4` / `#6b7796`,
accent `#5df0a8` / `#2fd38a`, accent ink `#032018`, line `rgba(150,175,230,.12)` / `.22`,
glass `rgba(12,18,38,.55)` / `rgba(16,24,48,.65)`, radius 18px / 26px, max width 1180px, Inter.

## Patterns
Eyebrow label, large tight headline with gradient on the key word, pill buttons, glass cards with a
4px hover lift, fade-up reveal (26px, 700ms, staggered), dashboard mock with bars and tracks.

## Evaluation
| Element | Decision |
|---|---|
| WebGL Earth, clouds, atmosphere, motes, markers, bloom | Not used: heavy, remote assets, competes with text |
| Planet horizon | CSS gradient only |
| Starfield | Static CSS dots |
| Lenis smooth scroll | Not used: native scrolling is enough |
| Scroll reveal | Used, off under reduced motion |
| Logo strip, statistics, compliance claims | Not used: would be invented |
