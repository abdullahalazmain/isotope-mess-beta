> Isotope Design System v4 (Four Cells). Needs tokens from: none.

## Appendix A: Changes from the source files
| Where | Change | Why |
|---|---|---|
| 1–4 | Compiled from the CSS file and sections 5–13 | No text for 1–4 was supplied |
| 5, 13.2 | Other themes marked deferred | Lock the v4 scope |
| 6.4 | Added `--weight-*` declarations | Used in 12 but never declared |
| 7.3 | Added `display`, columns, gap and row fallback to `.quad` | Tokens existed but were never applied |
| 9.1, 12.2 | `.dark` → `[data-theme="dark"]` | Colour CSS uses the attribute, so dark shadows, lines and component tokens would not switch |
| 9.3 | Added forced-colours rule for settled; level count stated | Consistency with 12.3 |
| 10 | Stroke comment spelled out; icon count, FAB and markup rules | Clarity |
| 12.3 | Verifying keeps full opacity | `.iso-act[aria-disabled]` faded it to 40% |
| 12.5 | Error border restated on `.iso-field` | `.iso-field` overrode it |
| 12.6 | Chip border moved to `:where()` | It overrode the charge border |
| 12.12 | Tabular figures restored last | Component `font` shorthands reset them |
| 13 | Based on `LOGO.md`; the older copy (WA0021) was not used | `LOGO.md` is more complete |

## Appendix B: Open items
- **Calendar width:** 7 × 44px = 308px. At 320px the space between gutters is 296px; at 360px inside a padded card it is about 294px. Decide: calendar outside card padding, or narrower day cells on small screens.
- **System theme:** decide how `data-theme` follows `prefers-color-scheme` (the favicon already does), and add `color-scheme` for native controls.
- **Provisional:** sidebar widths, until the desktop design. The sidebar nucleus-bar CSS (leading edge) is not written yet.
- **Not produced:** Neel Orbit and Mulberry tokens; a full DTCG export (12.8 is a sample only).
- **Older Android WebView:** test `color-mix()`, `dvh`, container queries and `@starting-style`.
- **1.5px lines:** headless Chromium 159 paints a 1.5px border as 1 CSS px at device scales 1, 2 and 3, so `--border-width-state` looks as thick as `--border-width` there. State still differs by fill, colour and weight. Keep 1.5px or raise it to 2px (decide after a real-device check, 9.7). Other browsers not tested.
- **Device checks:** run the checklists in 6.10, 7.5, 9.7, 10.8, 11.6, 12.11 and 13.11. Test the favicon on real light and dark tabs.

## Appendix C: Notes for the HTML build
- Set `<html lang>` to the page's main language and mark the other language with `lang` on its elements.
- Use inline SVG icons and self-hosted fonts.
- Wrap every `.quad` in `.quad-wrap`.
- Do not carry over old demo classes (`.logo`, `.vault`, `.av`) or old CSS strings.
