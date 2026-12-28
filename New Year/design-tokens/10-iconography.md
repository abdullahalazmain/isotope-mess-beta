> Isotope Design System v4 (Four Cells). Needs tokens from: 03-color.md, 07-spacing-layout.md, 08-radius.md, 09-elevation-border.md.

## 10. Iconography Tokens

**Principle: same element, different mass.** One icon set on one grid. A selected icon keeps its shape and gains weight. Icon weight shows selection only, never payment state.

### 10.1 Library
- **Lucide**, outline only, 24px grid, round caps and joins. ISC license (some icons MIT, from Feather): ship both notices.
- Inline SVG, only the icons used, bundled and precached. Pin an exact version that includes `bangladeshi-taka`. No icon font, no runtime CDN, no emoji as UI icons.

### 10.2 CSS
```css
:root {
  --size-icon-xs: 1rem;      /* 16: beside caption, label */
  --size-icon-sm: 1.25rem;   /* 20: button, chip, input, row trailing */
  /* --size-icon: 1.5rem     24: from section 7; nav, header, row leading */
  --size-icon-lg: 3rem;      /* 48: empty state */

  /* stroke in 24-grid units. Rendered px = stroke x size / 24:
     xs 1.5, sm 1.67, default 1.75, lg 2.5, active (24px) 2.25 */
  --icon-stroke-xs: 2.25;
  --icon-stroke-sm: 2;
  --icon-stroke: 1.75;
  --icon-stroke-lg: 1.25;
  --icon-stroke-active: 2.25; /* 24px selected */

  --icon-indicator-w: 1rem;
  --icon-indicator-h: .1875rem;
}
.icon { width: var(--size-icon); height: var(--size-icon); flex: none;
        fill: none; stroke: currentColor; stroke-width: var(--icon-stroke);
        stroke-linecap: round; stroke-linejoin: round; }
.icon-xs { width: var(--size-icon-xs); height: var(--size-icon-xs); stroke-width: var(--icon-stroke-xs); }
.icon-sm { width: var(--size-icon-sm); height: var(--size-icon-sm); stroke-width: var(--icon-stroke-sm); }
.icon-lg { width: var(--size-icon-lg); height: var(--size-icon-lg); stroke-width: var(--icon-stroke-lg); }

/* selected nav item: colour + mass + nucleus bar */
.nav-item { position: relative; color: var(--nav-item-inactive); }
.nav-item[aria-current="page"] { color: var(--nav-item-active); }
.nav-item[aria-current="page"] .icon { stroke-width: var(--icon-stroke-active); }
.nav-item[aria-current="page"]::before {
  content: ""; position: absolute; top: 0; left: calc(50% - var(--icon-indicator-w) / 2);
  width: var(--icon-indicator-w); height: var(--icon-indicator-h);
  border-radius: var(--radius-indicator); background: currentColor;
}

/* Cell glyph: position = category */
.cg { display: inline-grid; grid-template-columns: 13px 8px;
      grid-template-rows: 8px 13px; gap: 2px; flex: none; }
.cg i { border-radius: 2px; border: 1px solid var(--border-strong); }
.cg i:nth-child(1) { border-top-left-radius: 45%; }
.cg i:nth-child(4) { border-bottom-right-radius: 45%; }
.cg i.on { background: var(--line-cell); border-color: var(--line-cell); } /* --line-cell: section 9.3 */

@media (forced-colors: active) {
  .nav-item[aria-current="page"]::before { background: CanvasText; }
  .cg i { border-color: CanvasText; }
  .cg i.on { background: CanvasText; }
}
```

### 10.3 Cell glyph (Isotope identity)
The Four Cells layout shrunk to 23px. One cell is filled, in the fixed order:

| Position | Category | Picker icon |
|---|---|---|
| Top left | Meals | `utensils` |
| Top right | Utility | `zap` |
| Bottom left | Seat rent | `bed-single` |
| Bottom right | Your bazar | `shopping-basket` |

Use the glyph in lists and chips, the picker icon in add and choose screens. Never both on one row. The category name is always visible; the glyph is `aria-hidden`.

### 10.4 Icon map
| Use | Lucide |
|---|---|
| Home, Mess, Add, Calendar, More | `house`, `users`, `plus`, `calendar-days`, `ellipsis` |
| Due, Verifying, Settled | `circle-alert`, `clock`, `check` |
| Taka, receipt | `bangladeshi-taka`, `receipt-text` |
| Copy, edit, delete, share | `copy`, `pencil`, `trash-2`, `share-2` |
| Back, open, close, search | `arrow-left`, `chevron-right`, `x`, `search` |
| Notices, settings, photo | `bell`, `settings`, `camera` |

With the four picker icons in 10.3, the bundle is 25 icons. (+) is `plus`.

One meaning per icon, one icon per meaning.

### 10.5 Color
| Context | Token |
|---|---|
| Default | `--icon-default` |
| Beside text, inside buttons | `currentColor` |
| Nav | `--nav-item-active` / `--nav-item-inactive` |
| Status | `--status-*-fg` |

Cell colours are for the glyph and the cells, not for general icons.

### 10.6 Rules
- Icons have a text label. Only back, close, search and (+) may stand alone, each with an `aria-label` on the button.
- The center (+) is an `.iso-fab`, not a `.nav-item`: it never gets `aria-current`, so the nucleus bar cannot land on it.
- Production markup holds the inline SVG itself. No `<i data-lucide>` placeholders, and never set `textContent` on an icon node. CDN scripts are tolerated only in throwaway demos.
- Delete and other risky actions always show the word.
- Decorative SVG: `aria-hidden="true" focusable="false"`.
- Icon to text gap is `--gap-related`; every tappable icon has a 48×48 hit area.
- Never use dollar-sign icons for money. In running text use the `৳` character, not the icon.
- Active and inactive nav colours differ by only 2.8:1 (light) and 2.3:1 (dark), so keep the bar and weight.

### 10.7 Basis
- NN/g: few icons are universally understood, so labels stay visible.
- WCAG 2.2: 1.4.1 (not colour alone), 1.4.11 (3:1 for meaningful graphics), 1.1.1 (text alternatives).
- Viget icon test: outline and solid differ little on light backgrounds, so one outline set is enough. Hollow white-on-black was slightly slower, so check dark mode.

### 10.8 Check on a real device
- [ ] Selected tab is obvious at a glance, outdoors and in dark mode
- [ ] 16px icons stay clear on a 1x screen
- [ ] Test users name the glyph's category correctly once labels have taught it
- [ ] Icons load offline
