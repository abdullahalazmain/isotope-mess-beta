> Isotope Design System v4 (Four Cells). Needs tokens from: none.

## 3. Colour Tokens (32 semantic)
| Group | Count | Prefix |
|---|---|---|
| Brand | 4 | `--brand-*` |
| Background | 6 | `--bg-*` |
| Text and icon | 5 | `--text-*`, `--icon-default` |
| Border | 4 | `--border-*`, `--divider-hairline` |
| Status | 8 | `--status-*` |
| Navigation | 5 | `--nav-*`, `--fab-*` |

```css
/* Isotope v4 : Four Cells. 32 semantic tokens */
:root {
  /* Brand */
  --brand-primary: #141F2C;
  --brand-primary-hover: #2C394A;
  --brand-primary-soft: #E6EAEF;
  --brand-secondary: #026C66;
  /* Background */
  --bg-canvas: #F2F4F6;
  --bg-surface: #FDFDFE;
  --bg-surface-elevated: #FFFFFF;
  --bg-surface-subtle: #E9ECEF;
  --bg-overlay: rgba(12, 17, 24, 0.50);
  --bg-header: rgba(242, 244, 246, 0.92);
  /* Text & icon */
  --text-primary: #131A24;
  --text-secondary: #3D444E;
  --text-muted: #5D646D;
  --text-inverse: #FFFFFF;
  --icon-default: #454E59;
  /* Border */
  --border-subtle: #E1E3E6;
  --border-strong: #7D848C;
  --border-focus: #345FCF;
  --divider-hairline: #E7E9EB;
  /* Status */
  --status-success-fg: #206B38;
  --status-success-bg: #DFF6E2;
  --status-warning-fg: #8B5014;
  --status-warning-bg: #FFEDD6;
  --status-danger-fg: #B32228;
  --status-danger-bg: #FEEAE9;
  --status-info-fg: #2C56A8;
  --status-info-bg: #E6EFFF;
  /* Navigation */
  --nav-bg: #FFFFFF;
  --nav-item-active: #141F2C;
  --nav-item-inactive: #5D646D;
  --fab-bg: #141F2C;
  --fab-fg: #FFFFFF;
}

[data-theme="dark"] {
  /* Brand */
  --brand-primary: #ECEFF2;
  --brand-primary-hover: #D0D5DB;
  --brand-primary-soft: #262C33;
  --brand-secondary: #6DCAC2;
  /* Background */
  --bg-canvas: #0A0C10;
  --bg-surface: #13161B;
  --bg-surface-elevated: #1D2126;
  --bg-surface-subtle: #23272C;
  --bg-overlay: rgba(0, 0, 0, 0.70);
  --bg-header: rgba(10, 12, 16, 0.92);
  /* Text & icon */
  --text-primary: #ECEFF2;
  --text-secondary: #BDC1C7;
  --text-muted: #9A9FA6;
  --text-inverse: #0E141D;
  --icon-default: #AFB5BC;
  /* Border */
  --border-subtle: #2A2E34;
  --border-strong: #727880;
  --border-focus: #86ACFF;
  --divider-hairline: #23272B;
  /* Status */
  --status-success-fg: #85CF95;
  --status-success-bg: #172F1D;
  --status-warning-fg: #EFB46F;
  --status-warning-bg: #3A2710;
  --status-danger-fg: #F58B88;
  --status-danger-bg: #451B1B;
  --status-info-fg: #95B5EE;
  --status-info-bg: #1A2844;
  /* Navigation */
  --nav-bg: #0F1216;
  --nav-item-active: #ECEFF2;
  --nav-item-inactive: #9A9FA6;
  --fab-bg: #ECEFF2;
  --fab-fg: #0E141D;
}
```

`--border-subtle` is decorative only; a control's boundary uses `--border-strong`. Status colours are for messages, not payment state.
