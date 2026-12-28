> Isotope Design System v4 (Four Cells). Needs tokens from: none.

## 7. Spacing & Layout Tokens

**Principle (Isotope bond):** one unit (4px), different multiples. The more closely two things are bonded, the closer they sit.

### 7.1 CSS
```css
:root {
  /* Primitives: used only to define semantic tokens */
  --space-0-5: .125rem; --space-1: .25rem; --space-2: .5rem;  --space-3: .75rem;
  --space-4: 1rem;      --space-5: 1.25rem; --space-6: 1.5rem; --space-8: 2rem;
  --space-10: 2.5rem;   --space-12: 3rem;

  /* Bond distance (between things) */
  --gap-tight: var(--space-1);     /* label ↔ value */
  --gap-related: var(--space-2);   /* icon ↔ text, chips */
  --gap-quad: var(--space-2);      /* Four Cells */
  --gap-card: clamp(.75rem, .5833rem + .7407vw, 1.25rem);      /* cards in one group */
  --gap-section: clamp(1.5rem, 1.1667rem + 1.4815vw, 2.5rem);   /* between groups */

  /* Inset (inside things) */
  --gutter: clamp(1rem, .6667rem + 1.4815vw, 2rem);
  --pad-card: clamp(1rem, .8333rem + .7407vw, 1.5rem);
  --pad-tile: var(--space-3);
  --pad-row-x: var(--space-4);     /* same as card: one text keyline */
  --pad-row-y: var(--space-2);
  --pad-sheet: var(--space-4);

  /* Sizes */
  --size-touch: 3rem;      /* 48: minimum hit area */
  --size-control: 3rem;    /* 48: button, input */
  --size-row: 3.5rem;      /* 56: list row min-height */
  --size-header: 3.5rem;   /* 56 */
  --size-nav: 4rem;        /* 64, excluding safe area */
  --size-fab: 3rem;        /* 48 */
  --size-icon: 1.5rem;     /* 24 */
  --size-avatar: 2rem;     /* 32 */

  /* Layout */
  --shell-max: 30rem;      /* 480: mobile UI on 480–767 */
  --content-max: 72rem;    /* 1152 */
  --sidebar-width: 16rem;  /* provisional until desktop design */
  --quad-columns: minmax(0,4fr) minmax(0,3fr);
  --quad-row-top: 5.5rem;  /* 88 min */
  --quad-row-bottom: 8rem; /* 128 min */
  --safe-top: env(safe-area-inset-top, 0px);
  --safe-bottom: env(safe-area-inset-bottom, 0px);
  --scroll-clearance: calc(var(--size-nav) + var(--safe-bottom) + var(--space-6));
}
/* snap fluid values back to the 4px grid */
@supports (width: round(1px, 1px)) {
  :root {
    --gutter: round(nearest, clamp(1rem, .6667rem + 1.4815vw, 2rem), .25rem);
    --pad-card: round(nearest, clamp(1rem, .8333rem + .7407vw, 1.5rem), .25rem);
    --gap-card: round(nearest, clamp(.75rem, .5833rem + .7407vw, 1.25rem), .25rem);
    --gap-section: round(nearest, clamp(1.5rem, 1.1667rem + 1.4815vw, 2.5rem), .25rem);
  }
}
@media (max-width: 359.98px) { :root { --gutter: .75rem; } }
```

### 7.2 Breakpoints
CSS variables do not work inside `@media`, so these are fixed constants.

| Width | Layout |
|---|---|
| `< 360px` | `--gutter` becomes 12px |
| `360–767px` | Mobile UI, bottom nav, 4 columns |
| `768–1023px` | Dashboard, 8 columns, grid gap `--gap-card` |
| `≥ 1024px` | Dashboard with sidebar, 12 columns, grid gap `--gap-card` |

### 7.3 Two UIs, one token set
The 48rem breakpoint changes the **structure**. `clamp()` changes the **size** smoothly inside each structure.

| Token | 360px | 768px | 1440px |
|---|---|---|---|
| `--gutter` | 16 | 24 | 32 |
| `--pad-card` | 16 | 20 | 24 |
| `--gap-card` | 12 | 16 | 20 |
| `--gap-section` | 24 | 32 | 40 |

Touch targets, control heights and the 4–8px gaps never scale.

```css
.page  { width: min(100% - 2 * var(--gutter), var(--content-max)); margin-inline: auto; }
.shell { min-height: 100dvh; padding-inline: max(0px, env(safe-area-inset-left)) max(0px, env(safe-area-inset-right)); }
.sheet { max-height: min(85dvh, 40rem); overflow-y: auto; }

/* desktop shell */
@media (min-width: 48rem) { .shell { display: grid; grid-template-columns: 5rem minmax(0, 1fr); } }
@media (min-width: 64rem) { .shell { grid-template-columns: clamp(15rem, 18vw, 18rem) minmax(0, 1fr); } }

/* cards flow without breakpoints */
.cards { display: grid; gap: var(--gap-card);
         grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr)); }

/* Four Cells responds to its own width, not the screen */
.quad-wrap { container: quad / inline-size; }
.quad { display: grid; gap: var(--gap-quad); grid-template-columns: var(--quad-columns);
  /* fallback where cqi is unsupported */
  grid-template-rows: minmax(var(--quad-row-top), auto) minmax(var(--quad-row-bottom), auto); }
.quad { grid-template-rows: minmax(clamp(5.5rem, 26cqi, 8rem), auto) minmax(clamp(8rem, 38cqi, 11rem), auto); }
@container quad (min-width: 40rem) {
  .quad { grid-template-columns: repeat(4, minmax(0, 1fr)); grid-template-rows: minmax(8rem, auto); }
}
```
The sidebar widths above replace `--sidebar-width` and stay provisional until the desktop design.

### 7.4 Rules
- Components use semantic tokens. No raw px for spacing.
- Group spacing is at least double the spacing inside the group (12 → 24).
- Every tappable element has a 48×48 hit area, even if it looks smaller. Exception: calendar days, at least 44 wide × 48 tall.
- Use `min-height`, never fixed height, for rows, tiles, header and nav.
- Header adds `--safe-top`; nav and bottom sheet add `--safe-bottom`. Apply each inset once.
- Scroll areas under a fixed nav end with `--scroll-clearance`.
- A `.quad` always sits inside a `.quad-wrap`.
- A bottom sheet takes both classes: `.sheet` (size) and `.iso-sheet` (motion, 11.3).
- Quad order is fixed: Meals, Utility, Seat rent, Your bazar.
- Screen text aligns on two keylines: gutter (16) and gutter + card padding (32, plus any border).

### 7.5 Check on a real device
- [ ] 320px wide: quad figures do not clip
- [ ] 200% text size: nothing overlaps
- [ ] Gesture bar does not cover the nav in the installed PWA
- [ ] (+) and Copy are easy to hit with one thumb
