# Design reference: Ascend (summary)

Source: a GetLayers prompt supplied by the developer on 2026-12-28. It describes a single-file
Three.js page.

## Tokens
bg `#04060f`, bg-2 `#060a18`, ink `#f3f6ff`, muted `#9aa6c4` / `#6b7796`,
accent `#5df0a8` / `#2fd38a`, accent ink `#032018`, line `rgba(150,175,230,.12)` / `.22`,
glass `rgba(12,18,38,.55)` / `rgba(16,24,48,.65)`, radius 18px / 26px, max width 1180px, Inter.

## Patterns
Eyebrow label, large tight headline with gradient on the key word, pill buttons, glass cards with a
4px hover lift, fade-up reveal (26px, 700ms, staggered), dashboard mock with bars and tracks.

## Current decision (2026-12-29)
The developer asked for the template exactly. The landing page now follows it: WebGL planet, shaders,
bloom chain, scroll choreography, Lenis, four sections and breakpoints.

Differences, and why:
- Built as Next.js components, not one HTML file (project stack).
- GateFlow name and truthful copy. No invented customers, figures or compliance claims: the logo row
  lists technologies, the statistics are measured or properties of the code, the mock says "Sample data".
- The bloom composer's buffers are reset each frame so its output does not alternate.
- The template assigns no object to the bloom or torus layers, so those passes add nothing visible.

Assets (planet models, cloud texture) load from GetLayers' storage at runtime, as the template says.
The right to reuse them in a deployed product has not been checked.
