> Isotope Design System v4 (Four Cells). Needs tokens from: 03-color.md, 04-category-colors.md, 07-spacing-layout.md.

## 9. Elevation & Border Tokens

**Principle: ground state.** An atom rests in its lowest energy state and rises only when excited. Isotope surfaces rest flat. Height is for things that float, cover or respond, and it goes back down.

### 9.1 CSS
```css
:root {
  --shadow-key: rgb(20 31 44 / .10);      /* brand navy, not pure black */
  --shadow-ambient: rgb(20 31 44 / .14);
  --cell-meals-line: #A8720F;             /* --cell-meals is only 1.7:1 as a line */

  --border-width: 1px;
  --border-width-state: 1.5px;
  --border-width-focus: 2px;
  --focus-offset: 2px;

  --z-sticky: 10; --z-fab: 20; --z-scrim: 30; --z-overlay: 40; --z-toast: 50;
}
[data-theme="dark"] {
  --shadow-key: rgb(0 0 0 / .40);
  --shadow-ambient: rgb(0 0 0 / .56);
  --cell-meals-line: #F7BC50;
}
/* declared on both so var() re-resolves in dark */
:root, [data-theme="dark"] {
  --elevation-ground: none;
  --elevation-lifted: 0 1px 2px var(--shadow-key), 0 1px 3px var(--shadow-ambient);
  --elevation-float:  0 2px 4px var(--shadow-key), 0 8px 16px var(--shadow-ambient);
  --elevation-over:   0 4px 8px var(--shadow-key), 0 16px 32px var(--shadow-ambient);
  /* not a 5th level: "over" cast upward, for bottom sheets */
  --elevation-sheet:  0 -4px 8px var(--shadow-key), 0 -16px 32px var(--shadow-ambient);

  --line-divider: var(--border-width) solid var(--divider-hairline); /* inside a group */
  --line-edge:    var(--border-width) solid var(--border-subtle);    /* edge of a surface */
  --line-control: var(--border-width) solid var(--border-strong);    /* edge of a control, 3:1+ */
}
```

### 9.2 Elevation map
| Level | Surface | Edge | Components |
|---|---|---|---|
| `ground` | `--bg-surface` | `--line-edge` | Card, list group, desktop table |
| `ground` | own fill | state border | Four Cells |
| `ground` | `--bg-header`, `--nav-bg` | `--line-edge` on the content side | Header (line only after scroll), bottom nav, sidebar |
| `lifted` | `--bg-surface-elevated` | none | Segmented thumb, toggle knob, pressed FAB |
| `float` | `--fab-bg` | transparent | Center (+) |
| `float` | `--bg-surface-elevated` | `--line-edge` | Menu, toast |
| `over` / `sheet` | `--bg-surface-elevated` + `--bg-overlay` | `--line-edge` | Dialog / bottom sheet |

There are four levels (`ground`, `lifted`, `float`, `over`). `--elevation-sheet` is `over` cast upward, not a fifth level.

### 9.3 State borders (Isotope identity)
Fill shows payment state; in forced-colors mode the **line carries the mass**.

| State | Normal | Forced colors |
|---|---|---|
| Due | soft fill + 1.5px cell-colour line | 3px solid |
| Verifying | stripes | dashed |
| Settled | solid fill | 1.5px solid |

The text label (Due, Verifying, Paid) is always shown. `.tile` is the base form; components use `.iso-charge` (12.3).

```css
.tile { border: var(--border-width-state) solid transparent; }
.tile.is-due { border-color: var(--line-cell); }
.k-rent    { --line-cell: var(--cell-rent); }
.k-meals   { --line-cell: var(--cell-meals-line); }
.k-bazar   { --line-cell: var(--cell-bazar); }
.k-utility { --line-cell: var(--cell-utility); }

.fab { border: var(--border-width) solid transparent; box-shadow: var(--elevation-float); }
.fab:active { box-shadow: var(--elevation-lifted); }

/* after the stripes background: paint them under the border too */
.tile.is-live { background-origin: border-box; }

/* fallback: ::backdrop gets :root variables only from Chrome 122, Safari 17.4 */
.scrim, dialog::backdrop { background: var(--bg-overlay, rgb(12 17 24 / .5)); }
.scrim { position: fixed; inset: 0; z-index: var(--z-scrim); }

@media (forced-colors: active) {
  .tile.is-due  { border-width: 3px; }
  .tile.is-live { border-style: dashed; }
  .tile.is-settled { border-color: CanvasText; }
}
```

### 9.4 Inputs and focus
```css
input, select, textarea { border: var(--line-control); }
[aria-invalid="true"] {
  border-color: var(--status-danger-fg);
  outline: 1px solid var(--status-danger-fg);
  outline-offset: -2px; /* plus an error message */
}
:focus-visible {
  outline: var(--border-width-focus) solid var(--border-focus);
  outline-offset: var(--focus-offset);
}
/* list groups clip overflow, so draw the ring inside */
.list-group :focus-visible { outline-offset: calc(-1 * var(--border-width-focus)); }
/* fixed header and nav must not hide the focused item */
html {
  scroll-padding-top: calc(var(--size-header) + var(--safe-top));
  scroll-padding-bottom: var(--scroll-clearance);
}
```

### 9.5 Rules
- Four Cells and cards never cast a shadow, at rest or on hover. Hover on a clickable card changes the edge to `--border-strong`.
- On a resting screen only the (+) floats. Thumbs and knobs are `lifted` inside their own track.
- A `showModal()` dialog sits in the top layer, above every `z-index`. Render a toast raised during it inside the dialog.
- Never rely on a shadow alone: floating layers also have an edge or a solid fill.
- In dark mode, surface tone shows height first; shadow only supports it.
- One overlay at a time: no dialog on top of a sheet.
- Do not use `box-shadow` as a border or focus ring (forced colors removes it). Do not animate shadows.
- Shadows fall straight down (light from above).

### 9.6 Basis
- WCAG 2.2: 1.4.11 non-text contrast, 2.4.11 focus not obscured (AA), 2.4.13 focus appearance (AAA, adopted here).
- NN/g eyetracking (2017): weak clickability cues slow people down, so controls keep a visible fill or line.
- Ramachandran (1988): people read shading as if lit from above.
- `--border-subtle` is decorative (about 1.1–1.4:1). It is never the only boundary of a control.

### 9.7 Check on a real device
- [ ] Card edges are visible outdoors on a low-end Android phone
- [ ] Sheet, toast and menu separate clearly in dark mode
- [ ] Unpaid Meals line is visible in light mode
- [ ] Windows contrast theme: three tile states stay different
- [ ] 1.5px state line still reads on a 1x screen
