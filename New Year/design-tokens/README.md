# Isotope Design System (v4, Four Cells)

These files are the single source for tokens, components and logo. **Code blocks are canonical.** If prose and code disagree, stop and ask.

## Files
| File | Contents |
|---|---|
| `01-identity.md` | 1. Identity |
| `02-architecture.md` | 2. Architecture |
| `03-color.md` | 3. Colour Tokens (32 semantic) |
| `04-category-colors.md` | 4. Category Colours (12, plus 1 line colour) |
| `05-themes.md` | 5. Themes |
| `06-typography.md` | 6. Typography Tokens (12 roles) — Final (V4) |
| `07-spacing-layout.md` | 7. Spacing & Layout Tokens |
| `08-radius.md` | 8. Radius Tokens |
| `09-elevation-border.md` | 9. Elevation & Border Tokens |
| `10-iconography.md` | 10. Iconography Tokens |
| `11-motion-state.md` | 11. Motion & State Tokens |
| `12-components.md` | 12. Component Tokens |
| `13-logo.md` | 13. Logo & App Icon: Isotope Master Mark |
| `14-changes-and-open-items.md` | Appendices A, B, C: changes, open items, HTML build notes |
| `assets/` | Original SVG and PNG icon files |

## CSS load order
03 → 04 → 06 → 07 → 08 → 09 → 10 → 11 → 12. The block in 12.12 goes last of all. 13 holds logo tokens and can go anywhere.

Section numbers in cross-references (for example "9.3") match the file numbers.
