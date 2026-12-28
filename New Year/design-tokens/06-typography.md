> Isotope Design System v4 (Four Cells). Needs tokens from: none.

## 6. Typography Tokens (12 roles) — Final (V4)

### 6.1 Families
```css
:root {
  --font-sans: 'IBM Plex Sans Variable', 'IBM Plex Sans',
               'Noto Sans Bengali Variable', 'Noto Sans Bengali',
               system-ui, sans-serif;
}
```
- IBM Plex Sans renders Latin text and digits. Noto Sans Bengali renders Bangla and `৳`. Keep this order.
- No third family. Formulas do not use a monospace font.
- Both are under the SIL Open Font License. Self-host WOFF2 (Latin + Bengali subsets), precache them in the service worker, and use `font-display: swap`. No runtime CDN dependency.

### 6.2 Weights
| Token | Value | Use |
|---|---|---|
| `--weight-regular` | 400 | reading text |
| `--weight-medium` | 500 | labels, micro |
| `--weight-semibold` | 600 | titles, figures, buttons |
| `--weight-bold` | 700 | due figures, wordmark heavy `o` |
| `--weight-wordmark-light` | 200 | wordmark light `o` only |

No other weights, no italics, no faux styles (`font-synthesis: none`).

### 6.3 Scale
Sizes are in `rem` (base 16px) so the user's font-size setting is respected.

| Role | Size / line (px) | Weight | Tracking | Use |
|---|---|---|---|---|
| `display` | 36 / 44 | 600 | -0.01em | The one hero figure on a screen (net due). Figures only |
| `kpi` | 24 / 32 | 600 | 0 | Meal rate, meal count, bazar total |
| `title-lg` | 20 / 30 | 600 | 0 | Page title, bottom sheet title, mess name |
| `title-md` | 17 / 26 | 600 | 0 | Card and section heading, header month |
| `body-lg` | 16 / 26 | 400 | 0 | Inputs, notices, long reading |
| `body` | 15 / 24 | 400 | 0 | Default text, list row titles |
| `amount` | 15 / 24 | 600 | 0 | Money and meal figures in rows and tables |
| `button` | 15 / 24 | 600 | 0 | Buttons, tabs, segmented control |
| `label` | 13 / 20 | 500 | 0 | Field labels, chips, copy action |
| `formula` | 13 / 22 | 400 | 0 | Calculation breakdowns |
| `caption` | 12 / 18 | 400 | 0 | Dates, helper text, metadata |
| `micro` | 11 / 16 | 500 | 0 | Bottom nav labels, badges. Bangla: 2 words max |

11px is the floor. Nothing is smaller.

**Desktop (`>= 768px`):** only `display` (44 / 52) and `title-lg` (24 / 34) change.

### 6.4 CSS
```css
:root {
  --display:  600 2.25rem/2.75rem var(--font-sans);
  --kpi:      600 1.5rem/2rem var(--font-sans);
  --title-lg: 600 1.25rem/1.875rem var(--font-sans);
  --title-md: 600 1.0625rem/1.625rem var(--font-sans);
  --body-lg:  400 1rem/1.625rem var(--font-sans);
  --body:     400 0.9375rem/1.5rem var(--font-sans);
  --amount:   600 0.9375rem/1.5rem var(--font-sans);
  --button:   600 0.9375rem/1.5rem var(--font-sans);
  --label:    500 0.8125rem/1.25rem var(--font-sans);
  --formula:  400 0.8125rem/1.375rem var(--font-sans);
  --caption:  400 0.75rem/1.125rem var(--font-sans);
  --micro:    500 0.6875rem/1rem var(--font-sans);
}
@media (min-width: 768px) {
  :root {
    --display:  600 2.75rem/3.25rem var(--font-sans);
    --title-lg: 600 1.5rem/2.125rem var(--font-sans);
  }
}

:root {
  --weight-regular: 400; --weight-medium: 500; --weight-semibold: 600;
  --weight-bold: 700; --weight-wordmark-light: 200;
}

body { font: var(--body); font-synthesis: none; }

.t-display  { font: var(--display); letter-spacing: -0.01em; }
.t-kpi      { font: var(--kpi); }
.t-title-lg { font: var(--title-lg); }
.t-title-md { font: var(--title-md); }
.t-body-lg, input, select, textarea { font: var(--body-lg); }
.t-body     { font: var(--body); }
.t-amount   { font: var(--amount); }
.t-button, button { font: var(--button); }
.t-label    { font: var(--label); }
.t-formula  { font: var(--formula); }
.t-caption  { font: var(--caption); }
.t-micro    { font: var(--micro); }

/* Keep LAST: the `font` shorthand resets font-variant-numeric */
body, input, select, textarea, button, [class^="t-"], [class*=" t-"] {
  font-variant-numeric: tabular-nums lining-nums;
}
.num { white-space: nowrap; }
```

### 6.5 Numbers and money
- Figures use Latin digits (0–9) everywhere, including inside Bangla sentences.
- `৳` sits before the number with no space: `৳1,250`. Negative: `−৳250` (U+2212).
- Lakh grouping: `৳1,23,456` via `Intl.NumberFormat('en-IN')`.
- Whole taka amounts show no decimals (`৳630`); amounts with paisa show 2 (`৳2,340.40`); meal rate always shows 2; meals show up to 1 (`12.5`). Calculate at full precision and round only for display.
- Wrap each figure with its `৳` or unit in `.num`; use a non-breaking space before units (`12.5 মিল`).
- Right-align figure columns.
- A figure is never truncated or ellipsized. The name or description beside it truncates instead.
- Due and credit are shown with a word or sign, never color alone.

Formula example (breaks only between terms):
`মিল রেট = ৳18,450 ÷ 352.5 = ৳52.34`

### 6.6 Bangla rules
- Set `lang="bn"` on Bangla content.
- Never apply `letter-spacing` to Bangla (including in `display`); it breaks the headline (মাত্রা) connection.
- No all-caps styling.
- Do not reduce line heights below the table, and give text containers `min-height`, not fixed `height`, so vowel signs and conjuncts are not clipped.

### 6.7 Text color pairing
| Text | Token |
|---|---|
| Titles, body, figures | `--text-primary` |
| Descriptions, labels | `--text-secondary` |
| Captions, metadata | `--text-muted` |
| On filled brand surfaces | `--text-inverse` |

### 6.8 Usage rules
- Components use role tokens only; no raw font sizes or weights.
- One `display` per screen at most.
- Zoom is never disabled; layouts must survive 200% text size.

### 6.9 Isotope identity
Idea: same element, different mass. Family and size stay fixed; weight changes.

**Mass (figure weight follows payment state)**

| Token | Weight | State | Label shown with it |
|---|---|---|---|
| `--mass-due` | 700 | unpaid | Due |
| `--mass-live` | 600 | sent, awaiting manager | Verifying |
| `--mass-settled` | 400 | verified by manager | Paid / Verified |

Applies to `display`, `kpi` and `amount` figures that have a payment state. Figures with no state (meal rate, bills list) keep their role weight. Weight never replaces the text label. The change animates over 600ms and is instant under `prefers-reduced-motion`.

```css
:root { --mass-due: 700; --mass-live: 600; --mass-settled: 400; }
/* declare after the .t-* role classes, or `font` overrides them */
.is-due     { font-weight: var(--mass-due); }
.is-live    { font-weight: var(--mass-live); }
.is-settled { font-weight: var(--mass-settled); }
/* the next two rules are superseded by 11.3 */
.is-due, .is-live, .is-settled { transition: font-weight .6s; }
@media (prefers-reduced-motion: reduce) {
  .is-due, .is-live, .is-settled { transition: none; }
}
```

**Wordmark**
- `Isotope` in IBM Plex Sans 600, tracking -0.01em; first `o` 200, second `o` 700.
- Used in the splash screen, month-complete screen and brand header. Never applied to other words.
- Export as SVG outlines for icons, print and share images. The four-cell logo is unchanged.

**Mass number (meals this month)**
- A superscript before a member or mess name: `⁴⁶You`, `²¹⁰Green House`.
- Style: `micro`, `--text-muted`, built with `<sup>` (not Unicode superscript characters).
- The mess number equals the sum of its members. Hidden when 0.
- Screen readers hear the full meaning, e.g. “You, 46 meals this month”.

### 6.10 Check on a real device
- [ ] `৳` aligns with Latin digits in `display`, `kpi`, `amount`
- [ ] `কৃ`, `ক্ষ্ম`, `ন্ত্রু`, `র্কি` are not clipped in any role
- [ ] Digit columns align in the transaction log
- [ ] Bangla stays readable at `micro` on a low-end Android phone
- [ ] Fonts load offline in the installed PWA
- [ ] The three mass weights and both wordmark `o`s are clearly different
