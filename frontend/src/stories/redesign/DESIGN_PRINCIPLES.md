# Design Principles — Media Studio Redesign

Rules captured from direct feedback so every prototype and future screen stays clean, calm, and purposeful.

1. **Clean & simple first**
   - Never fill empty space with fake telemetry, decorative heatmaps, quota bars, activity charts, or redundant status badges.
   - Use short, natural descriptions. Do not stack `kicker + title + subtitle + badge` on every card.

2. **True Dual-Rail hierarchy (no duplication)**
   - **Left dark icon rail (`56px`)**: groups / categories **only** (`Start`, `Pobieranie`, `Wideo i GIF`, `Obrazy`, `Tekst i audio`, `PDF`, `System`; bottom: `Ustawienia`).
   - **Collapsible secondary sub-sidebar (`272px` → `0px`)**: concrete items **inside the active group only**, each showing its own specific icon to the left of the text label.
   - Never mirror the same group list across both panels.
   - Never clutter the sub-sidebar with fake GPU/AI engine toggles, multi-job walls, or extra giant CTA buttons.

3. **Clean topbar with left-only breadcrumb**
   - Keep a quiet topbar containing **only** the left-aligned breadcrumb (`App › Group › Tool`, or `App › Start` on home).
   - Never add redundant tabs, badges, density toggles, or switchers in the top-right corner duplicating the sidebar.

4. **Modular Bento Grid**
   - Organize content into purposeful, well-spaced grid tiles instead of tall vertical stacks or flat 2-column walls.
   - Every card earns its place by holding a distinct control group, preview, or queue.
