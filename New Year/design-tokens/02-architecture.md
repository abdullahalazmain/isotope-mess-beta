> Isotope Design System v4 (Four Cells). Needs tokens from: none.

## 2. Architecture
- **Layers:** primitive → semantic (sections 3–11) → component (section 12). Components read semantic tokens only.
- **Naming:** component tokens are `--iso-{component}-{property}`; motion and state tokens also start with `--iso-`.
- **Theme switch:** light is `:root`; dark is `[data-theme="dark"]` on `<html>`. There is no `.dark` class.
- **CSS order:** follow document order, with 12.12 last. Custom properties resolve at computed-value time, so token order is free; rule order matters at equal specificity.
