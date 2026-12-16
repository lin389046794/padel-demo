# Padel Court — Lightweight HTML5 Padel Mini-Game

Self-contained, zero-dependency HTML5 / Canvas / JavaScript padel mini-game designed for instant web and mobile play (< 60 KB total, zero external servers or runtime fees).

## Highlights
- **Authentic Padel Enclosure & Physics**: 10m × 20m court with distinct **tempered glass walls** (high-restitution predictable rebounds for off-the-glass returns) vs. **wire mesh fencing** (energy deadening and unpredictable angular deflection).
- **True Padel Rules**: Mandatory underarm bounce serves into the diagonal service box (glass valid, wire mesh fault), net lets, own-glass boasts (*contra-pared*), high tactical lobs (*globos*), smashes (*remates*), and official **15–30–40** scoring with **Golden Point** option plus an **Endless Rally Chase** mode.
- **Instant 5-Second Controls**: Hybrid Mouse/Touch/Keyboard controls with smart positioning assist, dedicated mobile `SWING` and `LOB` touch buttons, and procedural Web Audio sound effects with mute toggle.
- **Milestone 2 Brand-Ready**: Edit `js/brand-config.js` to swap brand name, SVG/PNG logo, court palette, and accent colours in minutes.

## Quick Website Embed (Responsive `<iframe>`)
Host this folder statically on your web server (or GitHub Pages / Cloudflare Pages / Netlify) and embed on any webpage:

```html
<div style="width:100%; max-width:920px; aspect-ratio:16/10; min-height:520px; margin:0 auto; border-radius:16px; overflow:hidden;">
  <iframe
    src="./padel-demo/index.html"
    title="Padel Mini-Game"
    style="width:100%; height:100%; border:0; display:block;"
    allow="autoplay"
    loading="lazy"
  ></iframe>
</div>
```
