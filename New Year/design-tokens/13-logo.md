> Isotope Design System v4 (Four Cells). Needs tokens from: 11-motion-state.md.

## 13. Logo & App Icon: Isotope Master Mark

**Idea:** one mess, four kinds of money, four cells. Unequal mass, fixed places. The mark is the app's map.

### 13.1 Anatomy (230 × 230 grid)
| Cell | Category | x, y | w × h | Large corner |
|---|---|---|---|---|
| 1 | Meals | 0, 0 | 130 × 80 | top left |
| 2 | Utility | 150, 0 | 80 × 80 | none |
| 3 | Seat rent | 0, 100 | 130 × 130 | none |
| 4 | Your bazar | 150, 100 | 80 × 130 | bottom right |

- Sides are 13 : 8. Gap 20. Small corners 25. Large corners are elliptical: 45% of width × 45% of height.
- The **shape** (not the colours) mirrors across the diagonal from top right to bottom left: cell 1 folds onto cell 4; cells 2 and 3 fold onto themselves.
- UI radius tokens never apply. The SVG is the source of truth; never redraw it.

**What makes it ours (keep all four):** unequal 13:8 cells, two opposite large corners, four fixed colours, fixed positions.

### 13.2 Brand tokens (never themed)
Theme colours (`--cell-*`) change with the theme (Neel Orbit and Mulberry Nucleus, both deferred) and with dark mode. The logo must not.

```css
:root {
  --iso-logo-meals: #EDB345;   --iso-logo-meals-rev: #F7BC50;
  --iso-logo-utility: #B350AC; --iso-logo-utility-rev: #D85891;
  --iso-logo-rent: #193BA1;    --iso-logo-rent-rev: #81A8FF;
  --iso-logo-bazar: #01635B;   --iso-logo-bazar-rev: #7EE7D9;
  --iso-logo-ink: #141F2C;     --iso-logo-paper: #FDFDFE;
  --iso-logo-clear: 80;        /* grid units: one short side */
}
```

### 13.3 Variants
| Variant | Use | File |
|---|---|---|
| **Master** (light colours on paper) | Default everywhere | `isotope-mark.svg` |
| Reverse | On ink or dark surfaces | `isotope-mark-reverse.svg` |
| One colour | Print, stamp, engraving | `isotope-mark-ink.svg` |

Never put the light colours on ink: rent is 1.7:1 and bazar 2.3:1 there.

### 13.4 Sizes and space
- Clear space: one short side (80/230 of the mark) on every side.
- Under 64px, snap to pixels (long / short / gap):

| Size | 16 | 20 | 24 | 32 | 48 |
|---|---|---|---|---|---|
| Cells | 9/5/2 | 11/7/2 | 14/8/2 | 18/11/3 | 27/17/4 |
| Small corner | square | 2 | 2 | 3 | 5 |

At 16px the two large corners are hand-set pixel steps, with no soft pixels at whole-number zoom. From 20px up they are 45% curves, anti-aliased by nature.

`favicon-16.svg` switches to the reverse colours in dark mode, so the blue and teal cells stay visible on a dark tab (where the browser supports it).

- Minimum: 16px on screen.

### 13.5 Wordmark and lockup
- `Isotope`, IBM Plex Sans 600, tracking −0.01em, first `o` 200, second `o` 700. Always Latin.
- Horizontal lockup: word baseline = mark bottom; cap height = long side (130); gap = short side (80).
- The word takes ink or paper, never a cell colour.
- Convert to outlines before shipping.

### 13.6 App icon and export
| File | Purpose | Mark width |
|---|---|---|
| `icon-192.png`, `icon-512.png` | `any` | 64% |
| `icon-maskable-512.png` | `maskable`, full bleed | 58% (inside the 40% safe radius) |
| `icon-monochrome-512.png` | `monochrome` | 58% |
| `apple-touch-icon.png` (180) | iOS home screen | 64% |
| `favicon-16.svg` | Browser tab | 100% |

The rounded tile on the `any` icons (radius 22%) belongs to the container, not the mark. Maskable and Apple icons are square, full bleed; the system masks them.

Favicon and Apple icon go in HTML, not in the manifest:

```html
<link rel="icon" href="/favicon-16.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
```

Manifest (PNG files are sRGB):

```json
"icons": [
  { "src": "/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any" },
  { "src": "/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any" },
  { "src": "/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" },
  { "src": "/icon-monochrome-512.png", "sizes": "512x512", "type": "image/png", "purpose": "monochrome" }
]
```
Precache every file. A native Android wrapper needs its own foreground at 46% or less.

### 13.7 The mark and its UI relatives
| Thing | What it is | Colours |
|---|---|---|
| Master Mark | The brand. Always four solid cells | `--iso-logo-*` |
| Cell glyph `.cg` | Category label, one cell filled | theme |
| Month glyph `.iso-month` | Payment state: hollow, striped, solid | theme |
| `.iso-orbit` | Loader | current colour |

A hollow, striped or partly filled glyph is never used as the logo.

### 13.8 Motion
Once, on launch only: cells fade in clockwise (1, 2, 4, 3). It never delays the app. Reduced motion: static.

```css
:root {
  --iso-logo-fade: var(--iso-t2);     /* 150 */
  --iso-logo-stagger: var(--iso-t2);  /* 150; total 600 = --iso-t8 */
}
```
Easing: `--iso-ease-decay`.

### 13.9 Accessibility
- Mark alone: `role="img" aria-label="Isotope"`. Beside the wordmark: `aria-hidden="true"`.
- Forced colours: all four cells `CanvasText`.

### 13.10 Never
Rotate, mirror, stretch, outline, add shadow or gradient, swap or recolour cells, equalise the cells, close the gap, add a fifth element, put text inside, place on a busy photo.

### 13.11 Proof before lock
"Recognised without text" is earned by testing and consistent use. These are targets, not results.
- [ ] Unaided: show the mark among 5 other grid logos to users after 2 weeks; 8 of 10 say Isotope
- [ ] Greyscale and 16px: still picked correctly
- [ ] Draw from memory: users put the biggest cell (Seat rent, 130 × 130) bottom left
- [ ] Search DPDT (Bangladesh) and the WIPO Global Brand Database for similar marks

### 13.12 Basis
- Henderson & Cote (1998), *Journal of Marketing* 62(2): high-recognition logos are natural, harmonious, moderately elaborate.
- Romaniuk (2018), *Building Distinctive Brand Assets*: fame and uniqueness, built by repetition.
- W3C Web App Manifest: maskable safe zone and icon purposes.
- WCAG 2.2: 1.4.3 and 1.4.11 exempt logos; Isotope still checks contrast.

### 13.13 SVG sources (source of truth, verbatim)

**`isotope-mark.svg`**

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 230 230" role="img" aria-label="Isotope"><path fill="#EDB345" d="M58.5 0H105A25 25 0 0 1 130 25V55A25 25 0 0 1 105 80H25A25 25 0 0 1 0 55V36A58.5 36 0 0 1 58.5 0Z"/><path fill="#B350AC" d="M175 0H205A25 25 0 0 1 230 25V55A25 25 0 0 1 205 80H175A25 25 0 0 1 150 55V25A25 25 0 0 1 175 0Z"/><path fill="#193BA1" d="M25 100H105A25 25 0 0 1 130 125V205A25 25 0 0 1 105 230H25A25 25 0 0 1 0 205V125A25 25 0 0 1 25 100Z"/><path fill="#01635B" d="M175 100H205A25 25 0 0 1 230 125V171.5A36 58.5 0 0 1 194 230H175A25 25 0 0 1 150 205V125A25 25 0 0 1 175 100Z"/></svg>
```

**`isotope-mark-reverse.svg`**

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 230 230" role="img" aria-label="Isotope"><path fill="#F7BC50" d="M58.5 0H105A25 25 0 0 1 130 25V55A25 25 0 0 1 105 80H25A25 25 0 0 1 0 55V36A58.5 36 0 0 1 58.5 0Z"/><path fill="#D85891" d="M175 0H205A25 25 0 0 1 230 25V55A25 25 0 0 1 205 80H175A25 25 0 0 1 150 55V25A25 25 0 0 1 175 0Z"/><path fill="#81A8FF" d="M25 100H105A25 25 0 0 1 130 125V205A25 25 0 0 1 105 230H25A25 25 0 0 1 0 205V125A25 25 0 0 1 25 100Z"/><path fill="#7EE7D9" d="M175 100H205A25 25 0 0 1 230 125V171.5A36 58.5 0 0 1 194 230H175A25 25 0 0 1 150 205V125A25 25 0 0 1 175 100Z"/></svg>
```

**`isotope-mark-ink.svg`**

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 230 230" role="img" aria-label="Isotope"><path fill="#141F2C" d="M58.5 0H105A25 25 0 0 1 130 25V55A25 25 0 0 1 105 80H25A25 25 0 0 1 0 55V36A58.5 36 0 0 1 58.5 0Z"/><path fill="#141F2C" d="M175 0H205A25 25 0 0 1 230 25V55A25 25 0 0 1 205 80H175A25 25 0 0 1 150 55V25A25 25 0 0 1 175 0Z"/><path fill="#141F2C" d="M25 100H105A25 25 0 0 1 130 125V205A25 25 0 0 1 105 230H25A25 25 0 0 1 0 205V125A25 25 0 0 1 25 100Z"/><path fill="#141F2C" d="M175 100H205A25 25 0 0 1 230 125V171.5A36 58.5 0 0 1 194 230H175A25 25 0 0 1 150 205V125A25 25 0 0 1 175 100Z"/></svg>
```

**`favicon-16.svg`**

```svg
<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" shape-rendering="crispEdges" role="img" aria-label="Isotope"><style>@media (prefers-color-scheme:dark){.c0{fill:#F7BC50}.c1{fill:#D85891}.c2{fill:#81A8FF}.c3{fill:#7EE7D9}}</style><g class="c0" fill="#EDB345"><rect x="3" y="0" width="6" height="1"/><rect x="1" y="1" width="8" height="1"/><rect x="0" y="2" width="9" height="3"/></g><g class="c1" fill="#B350AC"><rect x="11" y="0" width="5" height="5"/></g><g class="c2" fill="#193BA1"><rect x="0" y="7" width="9" height="9"/></g><g class="c3" fill="#01635B"><rect x="11" y="7" width="3" height="9"/><rect x="14" y="7" width="1" height="8"/><rect x="15" y="7" width="1" height="6"/></g></svg>
```

### 13.14 PNG files (measured)
| File | Pixels | Corners | Mark width |
|---|---|---|---|
| `icon-192.png` | 192 | rounded tile, transparent corners | 64.6% |
| `icon-512.png` | 512 | rounded tile, transparent corners | 64.1% |
| `apple-touch-icon.png` | 180 | square, opaque, full bleed | 64.4% |
| `icon-maskable-512.png` | 512 | square, opaque, full bleed; farthest mark pixel at 38.4% radius | 58.2% |
| `icon-monochrome-512.png` | 512 | transparent background, white mark | 58.2% |
