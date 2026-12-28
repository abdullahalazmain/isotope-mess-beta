> Isotope Design System v4 (Four Cells). Needs tokens from: none.

## 4. Category Colours (12, plus 1 line colour)
```css
/* Logo cells (not part of the 32): one colour per kind of money */
:root {
  --cell-rent: #193BA1;
  --cell-rent-on: #FFFFFF;
  --cell-rent-soft: #E4EDFF;
  --cell-meals: #EDB345;
  --cell-meals-on: #2F1902;
  --cell-meals-soft: #FFEED0;
  --cell-bazar: #01635B;
  --cell-bazar-on: #FFFFFF;
  --cell-bazar-soft: #D4F5F0;
  --cell-utility: #B350AC;
  --cell-utility-on: #FFFFFF;
  --cell-utility-soft: #FAE8F8;
}
[data-theme="dark"] {
  --cell-rent: #81A8FF;
  --cell-rent-on: #040B22;
  --cell-rent-soft: #18274B;
  --cell-meals: #F7BC50;
  --cell-meals-on: #271300;
  --cell-meals-soft: #3C2607;
  --cell-bazar: #7EE7D9;
  --cell-bazar-on: #001613;
  --cell-bazar-soft: #00312C;
  --cell-utility: #D85891;
  --cell-utility-on: #1D030E;
  --cell-utility-soft: #451A2D;
}
```

The thirteenth token, `--cell-meals-line` (light `#A8720F`, dark `#F7BC50`), is declared in 9.1.

**Calculated contrast** (from the hex values)

| Theme · cell | `-on` on solid | `--text-primary` on soft | line on soft | line on surface |
|---|---|---|---|---|
| Light · Rent | 9.63 | 14.87 | 8.19 | 9.47 |
| Light · Meals | 8.83 | 15.32 | 3.62 | 4.07 |
| Light · Bazar | 7.15 | 15.09 | 6.17 | 7.03 |
| Light · Utility | **4.51** | 14.96 | 3.85 | 4.43 |
| Dark · Rent | 8.34 | 12.72 | 6.28 | 7.75 |
| Dark · Meals | 10.40 | 12.36 | 8.33 | 10.59 |
| Dark · Bazar | 12.74 | 12.33 | 9.70 | 12.36 |
| Dark · Utility | 5.34 | 12.65 | 3.98 | 4.94 |

Light Utility barely passes 4.5:1, so never tint or fade a solid Utility fill.
