> Isotope Design System v4 (Four Cells). Needs tokens from: 03-color.md.

## 8. Radius Tokens

**Principle: same shape, different size.** Isotope's signature corner is a ratio, so it stays the same shape at any size.

### 8.1 CSS
```css
:root {
  /* Scale */
  --radius-none: 0;
  --radius-xs: .125rem;  /* 2  */
  --radius-sm: .5rem;    /* 8  */
  --radius-md: .75rem;   /* 12 */
  --radius-lg: 1rem;     /* 16 */
  --radius-xl: 1.5rem;   /* 24 */
  --radius-full: 9999px;

  /* Isotope signature: soft 3/8, tight 1/8 (top right). Squares only */
  --radius-signature: 37.5% 12.5% 37.5% 37.5%;
  --radius-quad-outer: 2.25rem; /* 36 */

  /* Aliases: components use these */
  --radius-indicator: var(--radius-xs);
  --radius-chip: var(--radius-sm);
  --radius-control: var(--radius-md);
  --radius-card: var(--radius-lg);
  --radius-modal: var(--radius-xl);
  --radius-sheet: var(--radius-xl) var(--radius-xl) 0 0;
  --radius-pill: var(--radius-full);
  --radius-fab: var(--radius-signature);     /* 48px → 18 / 6 */
  --radius-avatar: var(--radius-signature);  /* 32px → 12 / 4 */
}

/* Four Cells: large corners on one diagonal */
.quad > * { border-radius: var(--radius-card); }
.quad > :nth-child(1) { border-top-left-radius: var(--radius-quad-outer); }
.quad > :nth-child(4) { border-bottom-right-radius: var(--radius-quad-outer); }

/* Wide quad: applies only inside a named container, so it cannot fall back to viewport size */
.quad-wrap { container: quad / inline-size; }
@container quad (min-width: 28rem) { .quad { --radius-quad-outer: 3rem; } }

.list-group { border-radius: var(--radius-card); overflow: clip; }
:focus-visible { outline: 2px solid var(--border-focus); outline-offset: 2px; }
```

### 8.2 Component map
| Component | Token |
|---|---|
| Calendar meal mark, progress segment | `indicator` |
| Badge, chip, receipt thumbnail | `chip` |
| Button, input, select, segmented control, calendar day | `control` |
| Card, list group, quad tile, toast, desktop table frame | `card` |
| Dialog | `modal` |
| Bottom sheet | `sheet` |
| Toggle, grab handle, notification dot | `pill` |
| Member avatar (32px or larger) | `avatar` |
| Center (+) button | `fab` |
| Header, bottom nav, sidebar, table cells | `none` |

### 8.3 Rules
- **Concentric corners:** `inner = max(--radius-xs, outer − inset)`.
- The signature shape appears on the avatar and (+) only. Scarcity keeps it recognisable.
- The tight corner is always top right and is never mirrored.
- Radius does not change between themes or light and dark.

### 8.4 Logo and app icon
- The logo is an SVG asset with its own geometry. UI radius tokens never apply to it.
- Maskable PWA icon: full-bleed square background, mark no wider than **58%** of the canvas, so it stays inside the safe circle (radius 40% of icon width).
- Export separate `any` and `maskable` icons.
- Check 16 and 20px exports by eye: the mark must read as four cells.
