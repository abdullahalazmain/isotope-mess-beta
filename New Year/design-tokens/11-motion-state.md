> Isotope Design System v4 (Four Cells). Needs tokens from: none.

## 11. Motion & State Tokens

**Principle: excite, then decay.** A touch excites an element; it returns to ground like a decaying isotope, fast first, then settling. All tokens start with `--iso-`.

### 11.1 Motion tokens
```css
:root {
  --iso-half-life: 75ms;                            /* every time is a multiple */
  --iso-t1:  var(--iso-half-life);                  /* 75: press */
  --iso-t2:  calc(var(--iso-half-life) * 2);        /* 150: exit, fade */
  --iso-t4:  calc(var(--iso-half-life) * 4);        /* 300: sheet, dialog */
  --iso-t8:  calc(var(--iso-half-life) * 8);        /* 600: mass shift only */
  --iso-t16: calc(var(--iso-half-life) * 16);       /* 1200: one orbit */
  --iso-t64: calc(var(--iso-half-life) * 64);       /* 4800: toast stays */

  /* 4 half-lives of exponential decay, fitted as a bezier */
  --iso-ease-decay: cubic-bezier(.2, .58, .44, .9); /* arrive */
  --iso-ease-emit:  cubic-bezier(.56, .1, .8, .42); /* leave: mirror of decay */

  --iso-motion-press: var(--iso-t1) var(--iso-ease-decay);
  --iso-motion-enter: var(--iso-t4) var(--iso-ease-decay);
  --iso-motion-exit:  var(--iso-t2) var(--iso-ease-emit);
  --iso-motion-mass:  var(--iso-t8) var(--iso-ease-decay);

  --iso-travel: 1;          /* 0 = no sliding */
  --iso-press-scale: .96;

  --iso-loader-delay: 1s;   /* show no loader before this */
  --iso-long-wait: 10s;     /* then explain and offer retry */
}
@media (prefers-reduced-motion: reduce) {
  :root { --iso-travel: 0; --iso-press-scale: 1; --iso-t8: 0ms; }
}
```

### 11.2 State tokens
```css
:root {
  --iso-excite-hover: 8%;
  --iso-excite-press: 12%;
  --iso-inert: .4;          /* disabled */
}
.iso-act {
  --iso-excite: 0%;         /* ground */
  background-image: linear-gradient(color-mix(in srgb, currentColor var(--iso-excite), transparent) 0 0);
  transition: transform var(--iso-motion-press);
}
@media (hover: hover) { .iso-act:hover { --iso-excite: var(--iso-excite-hover); } }
.iso-act:active { --iso-excite: var(--iso-excite-press); transform: scale(var(--iso-press-scale)); }
.iso-act:disabled, .iso-act[aria-disabled="true"] {
  --iso-excite: 0%; opacity: var(--iso-inert); transform: none; cursor: not-allowed;
}
```

| State | Signal | ARIA |
|---|---|---|
| Ground (rest) | none | — |
| Hover (mouse only) | 8% layer | — |
| Press | 12% layer + scale (rows: no scale) | — |
| Focus | outline, section 9.4 | — |
| Selected | `--brand-primary-soft` or nucleus bar | `aria-selected` / `aria-current` |
| Inert (disabled) | 40% opacity + reason in text | `disabled` / `aria-disabled` |
| Busy | orbit glyph, label stays | `aria-busy` |
| Error | section 9.4 border + message | `aria-invalid` |

Filled primary buttons use `--brand-primary-hover` on hover instead of the layer. `aria-disabled` only looks disabled: block the action in code too.

### 11.3 Signature motions
```css
/* Mass shift: replaces the .6s in section 6.9 */
.is-due, .is-live, .is-settled {
  transition: font-weight var(--iso-motion-mass), background-color var(--iso-motion-mass),
              color var(--iso-motion-mass), border-color var(--iso-motion-mass),
              transform var(--iso-motion-press); /* keeps press motion on .iso-act */
}

/* Orbit loader: the cell glyph lights clockwise */
.iso-orbit i { border: 0; background: currentColor; opacity: .25;
               animation: iso-orbit var(--iso-t16) infinite; }
.iso-orbit i:nth-child(2) { animation-delay: var(--iso-t4); }
.iso-orbit i:nth-child(4) { animation-delay: calc(var(--iso-t4) * 2); }
.iso-orbit i:nth-child(3) { animation-delay: calc(var(--iso-t4) * 3); }
@keyframes iso-orbit { 0% { opacity: 1; } 25%, 100% { opacity: .25; } }

/* Sheet: enters by decay, leaves by emission, twice as fast */
.iso-sheet { opacity: 0; translate: 0 calc(var(--iso-travel) * 100%);
  transition: opacity var(--iso-motion-exit), translate var(--iso-motion-exit),
              display var(--iso-t2) allow-discrete, overlay var(--iso-t2) allow-discrete; }
.iso-sheet[open] { opacity: 1; translate: 0 0;
  transition: opacity var(--iso-motion-enter), translate var(--iso-motion-enter); }
@starting-style { .iso-sheet[open] { opacity: 0; translate: 0 calc(var(--iso-travel) * 100%); } }

@media (forced-colors: active) { .iso-orbit i { background: CanvasText; } }
```

### 11.4 Rules
- Feedback starts at once. Motion never blocks the next tap.
- Animate `transform`, `translate` and `opacity`. The mass shift is the only exception. Never animate shadows.
- Only the loader loops. Verifying stripes stay still.
- The (+) shape never rotates (section 8.3); rotate only its icon.
- A toast is never the only record of an error or a payment.

### 11.5 Basis
- Nielsen: about 0.1s feels instant; past 1s the flow of thought breaks; 10s is the attention limit.
- NN/g: most UI animation belongs in 100–500ms. The 600ms mass shift is a deliberate exception that blocks nothing.
- WCAG 2.2: 2.2.2 pause, stop, hide; 2.3.1 three flashes; 2.3.3 animation from interactions (AAA, adopted).
- Material 3 state layers (about 8–10%) as the reference; Isotope uses steps of 4.

### 11.6 Check on a real device
- [ ] Press feedback is visible outdoors
- [ ] Sheet stays smooth on a low-end Android phone
- [ ] With reduced motion on, nothing slides or scales
- [ ] Orbit loader is visible in dark mode and contrast themes
