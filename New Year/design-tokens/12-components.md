> Isotope Design System v4 (Four Cells). Needs tokens from: 03-color.md, 04-category-colors.md, 06-typography.md, 07-spacing-layout.md, 08-radius.md, 09-elevation-border.md, 11-motion-state.md.

## 12. Component Tokens

**Principle: one atom, many isotopes.** Every component is a shell (surface), a nucleus (content) and a charge (state). The shell changes; the grammar never does.

### 12.1 Isotope grammar (the identity)
| Mark | Rule | Seen in |
|---|---|---|
| **Charge** | Money owed is hollow, sent is striped, verified is solid | Cell tile, pay button, month glyph, badge |
| **Mass** | Unpaid figures are heavy, settled ones light (6.9) | Every figure with a state |
| **Quad** | Four categories, fixed order and position | Tiles, month glyph, cell glyph |
| **Equation** | A computed total shows how it was made | Due hero, meal rate, statement |
| **Nucleus bar** | Selection is a small bar plus weight | Nav, sidebar, tabs |
| **Signature shape** | Avatar and (+) only | Scarcity (8.3) |

Charge is for payments only. It never decorates, and it never means upload, sync or loading.

### 12.2 Architecture and naming
- Layers: primitive → semantic (sections 5–11) → **component**. Components read semantic tokens only.
- Name: `--iso-{component}-{property}`, state as a suffix.
- Tokenize only what a component decides for itself. Colour, type and motion stay semantic.
- Declare on `:root, [data-theme="dark"]` and on every theme selector, so `var()` re-resolves per theme.

```css
:root, [data-theme="dark"] {
  --iso-btn-h: var(--size-control);
  --iso-btn-pad-x: var(--space-5);
  --iso-btn-radius: var(--radius-control);

  --iso-field-h: var(--size-control);
  --iso-field-pad-x: var(--space-4);
  --iso-field-radius: var(--radius-control);
  --iso-field-bg: var(--bg-surface);

  --iso-chip-h: 2rem;
  --iso-chip-radius: var(--radius-chip);

  --iso-card-bg: var(--bg-surface);
  --iso-card-pad: var(--pad-card);
  --iso-card-radius: var(--radius-card);

  --iso-row-h: var(--size-row);
  --iso-day-w: 2.75rem;                 /* 44 */
  --iso-day-h: var(--size-touch);
  --iso-switch-w: 3.25rem;
  --iso-switch-h: 2rem;

  --iso-stripe-angle: 135deg;
  --iso-stripe-gap: 5px;
  --iso-stripe-end: 7px;

  --iso-month-a: 1rem;                  /* long side of a glyph cell */
  --iso-month-b: .625rem;               /* short side */
}

/* category binding; --line-cell comes from 9.3 */
.k-rent    { --iso-k: var(--cell-rent);    --iso-k-on: var(--cell-rent-on);    --iso-k-soft: var(--cell-rent-soft); }
.k-meals   { --iso-k: var(--cell-meals);   --iso-k-on: var(--cell-meals-on);   --iso-k-soft: var(--cell-meals-soft); }
.k-bazar   { --iso-k: var(--cell-bazar);   --iso-k-on: var(--cell-bazar-on);   --iso-k-soft: var(--cell-bazar-soft); }
.k-utility { --iso-k: var(--cell-utility); --iso-k-on: var(--cell-utility-on); --iso-k-soft: var(--cell-utility-soft); }
.k-all     { --iso-k: var(--brand-primary); --iso-k-on: var(--text-inverse);
             --iso-k-soft: var(--brand-primary-soft); --line-cell: var(--border-strong); }
```

Base `.iso-card` and `.iso-btn` use `:where()` (zero specificity), so a charge class can always set their fill and line.

### 12.3 Charge: the core component state
| State | Class | Fill | Line | Weight | Word | Forced colors |
|---|---|---|---|---|---|---|
| Not billed | none | surface | edge | role | — | edge |
| Due | `.is-due` | soft | 1.5px | 700 | Due | 3px |
| Verifying | `.is-live` | stripes | none | 600 | Verifying | dashed |
| Settled | `.is-settled` | solid | none | 400 | Paid / Verified / Credited | 1.5px |

```css
.iso-charge { border: var(--border-width-state) solid transparent;
              background-color: var(--iso-k-soft); color: var(--text-primary); }
.iso-charge.is-due, .iso-charge.is-live, .iso-charge.is-settled { font-weight: var(--weight-regular); }
.iso-charge.is-due { border-color: var(--line-cell); }

/* two layers, so .iso-act press does not erase the stripes */
.iso-charge.is-live {
  background-image:
    linear-gradient(color-mix(in srgb, currentColor var(--iso-excite, 0%), transparent) 0 0),
    repeating-linear-gradient(var(--iso-stripe-angle),
      var(--iso-k-soft) 0 var(--iso-stripe-gap),
      var(--line-cell) var(--iso-stripe-gap) var(--iso-stripe-end));
  background-origin: border-box;
}
/* text never sits on bare stripes */
.iso-charge.is-live .iso-plate { background: var(--iso-k-soft);
  border-radius: var(--radius-indicator); padding-inline: var(--space-1); }

/* solid fills get no tint layer: it pushes Utility text below 4.5:1 */
.iso-charge.is-settled { background-color: var(--iso-k); background-image: none; color: var(--iso-k-on); }
.iso-charge.is-settled.iso-act:active { border-color: var(--iso-k-on); }

.iso-charge.is-due .iso-figure     { font-weight: var(--mass-due); }
.iso-charge.is-live .iso-figure    { font-weight: var(--mass-live); }
.iso-charge.is-settled .iso-figure { font-weight: var(--mass-settled); }

@media (forced-colors: active) {
  .iso-charge.is-due  { border-width: 3px; }
  .iso-charge.is-live { border-style: dashed; border-color: CanvasText; }
  .iso-charge.is-settled { border-color: CanvasText; }
}

/* Verifying is aria-disabled, but must not look disabled (beats .iso-act in 11.2) */
.iso-charge.is-live[aria-disabled="true"] { opacity: 1; transform: none; cursor: default; }
```

**Honest-state rules**
- Only the manager's verification makes something solid. No optimistic "Paid".
- Rejected payment: back to Due, with the reason in a notice.
- Offline: stays Due with "Not sent yet". It is not Verifying.
- Part payment: stays Due and shows the remaining amount.

### 12.4 Actions
| Variant | Fill | Text | Line | Use |
|---|---|---|---|---|
| Primary | `--brand-primary` | `--text-inverse` | none | One per view |
| Secondary | transparent | `--text-primary` | `--line-control` | Alternative |
| Quiet | transparent | `--text-primary` | none, underlined | Copy, View statement |
| Danger | `--status-danger-bg` | `--status-danger-fg` | `--status-danger-fg` | Delete, Reject |

```css
:where(.iso-btn) { min-height: var(--iso-btn-h); padding: var(--space-2) var(--iso-btn-pad-x);
  display: inline-flex; align-items: center; justify-content: center; gap: var(--gap-related);
  border: var(--border-width) solid transparent; border-radius: var(--iso-btn-radius);
  font: var(--button); background-color: transparent; color: var(--text-primary); }
.iso-btn--primary { --iso-excite-hover: 0%; background-color: var(--brand-primary); color: var(--text-inverse); }
@media (hover: hover) { .iso-btn--primary:hover { background-color: var(--brand-primary-hover); } }
.iso-btn--secondary { border: var(--line-control); }
.iso-btn.iso-charge { font-weight: var(--weight-semibold); }
.iso-btn--quiet { text-decoration: underline; text-underline-offset: .2em; }
.iso-btn--danger { background-color: var(--status-danger-bg); color: var(--status-danger-fg);
  border-color: var(--status-danger-fg); }
.iso-icon-btn { width: var(--size-touch); height: var(--size-touch); display: grid;
  place-items: center; border: 0; background-color: transparent; border-radius: var(--radius-control); }
.iso-fab { width: var(--size-fab); height: var(--size-fab); display: grid; place-items: center;
  background-color: var(--fab-bg); color: var(--fab-fg); border-radius: var(--radius-fab); }
```
Add `.iso-act` to all of these; `.iso-fab` also takes `.fab` (9.3).

**Pay button (signature).** One element, three charges:

| Stage | Markup | Label |
|---|---|---|
| Due | `.iso-btn--primary` | I have paid by bKash |
| Sent | `.iso-btn.iso-charge.k-all.is-live`, label in `.iso-plate`, `aria-disabled="true"` | Verifying |
| Verified | `.iso-btn.iso-charge.k-all.is-settled` | Verified ✓ |

Verifying is not "disabled": never apply 40% opacity. Block double submit in code and announce the change with `role="status"`.

**Verify card (manager).** Member, amount at `--mass-live`, method and time, then Verify (primary) and Reject (danger). Reject asks for a reason.

### 12.5 Inputs
| Component | Spec |
|---|---|
| Field | Label above, always visible; `body-lg`; `--line-control`; helper or error below in `caption` |
| Amount field | `৳` fixed prefix, `kpi` size, `inputmode="decimal"`, right-aligned |
| Meal stepper | − value +, two 48px buttons, value in `kpi`; step follows mess setting; never below 0 |
| Segmented | Track `--bg-surface-subtle`, inset 4; thumb `lifted`, radius = control − 4 |
| Switch | 52×32, knob `lifted`, state also written (On / Off) |
| Checkbox / radio | 24px mark, whole row is the target |
| Copy field | Number in `amount` + quiet Copy; label becomes "Copied" |

```css
.iso-field { min-height: var(--iso-field-h); padding: var(--space-2) var(--iso-field-pad-x);
  background: var(--iso-field-bg); border: var(--line-control); border-radius: var(--iso-field-radius);
  color: var(--text-primary); }
/* .iso-field sets `border`, so restate the error colour */
.iso-field[aria-invalid="true"] { border-color: var(--status-danger-fg); }
.iso-seg { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; padding: var(--space-1);
  background: var(--bg-surface-subtle); border-radius: var(--radius-control); }
.iso-seg > * { min-height: var(--size-touch); border: 0; background: transparent;
  border-radius: calc(var(--radius-control) - var(--space-1)); }
.iso-seg > [aria-pressed="true"] { background: var(--bg-surface-elevated); box-shadow: var(--elevation-lifted); }
@media (forced-colors: active) { .iso-seg > [aria-pressed="true"] { outline: 2px solid; outline-offset: -2px; } }
```

### 12.6 Containers and data
```css
:where(.iso-card) { background: var(--iso-card-bg); border: var(--line-edge);
  border-radius: var(--iso-card-radius); padding: var(--iso-card-pad); }
.iso-row { min-height: var(--iso-row-h); padding: var(--pad-row-y) var(--pad-row-x);
  display: grid; grid-template-columns: auto minmax(0,1fr) auto; align-items: center;
  column-gap: var(--space-3); }
.iso-row + .iso-row { border-top: var(--line-divider); }
.iso-chip { position: relative; min-height: var(--iso-chip-h); padding-inline: var(--space-3);
  display: inline-flex; align-items: center; gap: var(--gap-related);
  border-radius: var(--iso-chip-radius); font: var(--label); }
:where(.iso-chip) { border: var(--line-control); } /* zero specificity, so charge wins */
button.iso-chip::after { content: ""; position: absolute; inset: -.5rem 0; }

/* Month glyph: a member's four payments at a glance */
.iso-month { display: inline-grid; gap: 2px;
  grid-template-columns: var(--iso-month-a) var(--iso-month-b);
  grid-template-rows: var(--iso-month-b) var(--iso-month-a); }
.iso-month i { border: 1.5px solid var(--line-cell); border-radius: var(--radius-xs); }
.iso-month i:nth-child(1) { border-top-left-radius: 45%; }
.iso-month i:nth-child(4) { border-bottom-right-radius: 45%; }
.iso-month i.is-live { background: repeating-linear-gradient(var(--iso-stripe-angle),
  transparent 0 2px, var(--line-cell) 2px 3.5px); }
.iso-month i.is-settled { background: var(--line-cell); }
.iso-month i.is-due { background: var(--iso-k-soft); }
.iso-month i:not(.is-due, .is-live, .is-settled) { border: 1px dotted var(--border-strong); } /* not billed */
@media (forced-colors: active) {
  .iso-month i { border-color: CanvasText; }
  .iso-month i.is-live { border-style: dashed; }
  .iso-month i.is-settled { background: CanvasText; }
}
```

| Component | Anatomy and rule |
|---|---|
| Cell tile | `.iso-card.iso-charge.k-*`: name, `kpi` figure, state word. Quad corners per 8.1 |
| Due hero | Caption "Your due · date" → `display` figure → **equation** |
| Equation | `formula`, `--text-secondary`: `2,410.40 + 630 − 700 = 2,340.40`; wraps between terms |
| Member row | Avatar, mass number + name, month glyph + "3 of 4" |
| Transaction row | Cell glyph, title + method · date, `amount` |
| Calendar day | 44×48; one 5px square per meal; bazar duty = 1.5px `--cell-bazar` line; selected = primary fill |
| Desktop table | Card frame, hairlines, figures right-aligned, sticky header |

Month glyph is `aria-hidden`; the row text names each unpaid category.

### 12.7 Navigation and overlays
| Component | Surface | Rule |
|---|---|---|
| Header | `--bg-header`, line after scroll | Month in `title-md`; one trailing action |
| Bottom nav | `--nav-bg` | 4 tabs + (+) centre; `micro` label; nucleus bar |
| Sidebar | `--nav-bg` | Same icons and order; bar moves to the leading edge |
| Bottom sheet | `sheet` | For choosing and entering. Has a close button, not drag only |
| Dialog | `over`, `modal` radius | Only to confirm what cannot be undone. Button names the act: "Delete entry" |
| Menu | `float` | 48px rows |
| Toast | `float`, `card` radius | Stays `--iso-t64`; with an action (Undo) it stays until dismissed |
| Notice | `--status-*-bg` + `--status-*-fg`, icon + word | Inline, persistent |
| Empty state | 48px icon, one sentence, one button | No illustration |
| Loader | `.iso-orbit` | After 1s only |
| Month complete | Four solid tiles + wordmark | The only celebration |

### 12.8 Tool export (DTCG 2025.10 sample)
```json
{
  "space": { "5": { "$type": "dimension", "$value": { "value": 20, "unit": "px" } } },
  "button": { "padding-x": { "$type": "dimension", "$value": "{space.5}" } }
}
```

### 12.9 Rules
- Hit area 48×48; calendar day 44×48. (WCAG needs 24; Isotope goes larger.)
- Status colours are for messages. Payment state uses cell colour + charge.
- Undo for reversible acts (a meal entry); confirm only for irreversible ones.
- No new variant unless an existing one cannot carry the meaning.
- Labels wrap; buttons and rows grow. Never truncate a figure.

### 12.10 Basis
- W3C Design Tokens Community Group, Format Module 2025.10: aliases and component references.
- WCAG 2.2: 1.4.1, 1.4.3, 1.4.11, 2.2.1, 2.5.7, 2.5.8 (2.5.5 as target).
- Fitts (1954): frequent actions are large and near the thumb.
- Palmer (1992), common region: related facts share one surface.
- Kivetz et al. (2006), goal gradient: an unfinished month glyph invites completion.
- Von Restorff (1933): one distinct (+) stands out because nothing copies it.
- Romaniuk, *Building Distinctive Brand Assets* (2018): assets must be unique and repeated consistently.

### 12.11 Check on a real device
- [ ] Press a Verifying tile: stripes stay
- [ ] Month glyph's three charges are distinct at arm's length, outdoors, in dark mode
- [ ] Greyscale screenshot: Due, Verifying, Settled still differ
- [ ] Logo hidden: people who have used the app pick the Isotope screen out of five similar apps
- [ ] Pay → Verifying → Verified works with TalkBack
- [ ] 320px wide and 200% text: nothing clips

### 12.12 Final layer (paste after all other CSS)
The `font` shorthand in component classes resets `font-variant-numeric`, so restore it last.

```css
body, input, select, textarea, button, [class^="t-"], [class*=" t-"], .iso-btn, .iso-chip {
  font-variant-numeric: tabular-nums lining-nums;
}
```
