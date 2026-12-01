# Kiroween 2026 Costume Contest Entry — Requirements (v0.1)

**Tagline:** *"Dress your workflow in candlelight — the interface you need, wearing the dark it deserves."*

| | |
|---|---|
| **Document** | Requirements-first feature spec — the contract that all later design and code must satisfy |
| **Status** | Draft — **blocked: awaiting user confirmation of the binding acceptance criteria (§6.0) before design begins** |
| **Date** | 2026-12-01 |
| **Scope** | A reversible "candlelit" dark interface costume for an existing workflow tool, entered in the Kiroween 2026 Costume Contest |

---

## 1. Purpose

This document specifies **what** the costume must do and **how its success will be verified**, before any visual design or implementation decisions are made. Design and implementation are deferred until these requirements are agreed.

The entry is a **costume, not a rewrite**: a theming layer placed over an existing workflow interface. It is submitted of its own accord to the Kiroween 2026 Costume Contest, where it will be judged on both theatrical impact and functional integrity.

## 2. The design hypothesis (the claim this entry makes)

> **A dark, candlelit interface can make a workflow CLEARER, not just moodier. The costume must enhance function, not cover it.**

Every requirement below exists to make that claim falsifiable. The entry succeeds if, in the candlelit mode, a user's accuracy and speed on real workflow tasks are **no worse** than in the underlying light interface — while the subjective experience is judged materially better for low-light conditions. The entry fails if the costume is beautiful but the workflow becomes slower, less legible, or less predictable.

## 3. Glossary

| Term | Definition |
|---|---|
| **Costume** | The complete removable layer: color tokens, glow effects, transitions, and mode-switching logic. |
| **Candlelit mode** | The dark, low-luminance presentation with at most one glowing element. |
| **Daylight mode** | The underlying light interface, as it exists before the costume is applied. |
| **Glow** | A luminance-boosting halo or highlight that visually elevates one element above the baseline. |
| **Primary glow** | The single glow currently "holding the room" — the element with the strongest luminance on screen. |
| **Baseline** | The low-luminance resting state all non-glowing elements recede to. |
| **Glow budget** | The rule that exactly one element may carry the primary glow at any moment. |
| **Token layer** | The indirection that maps semantic names (e.g. `surface`, `accent`) to concrete color values per mode. |
| **Effective background** | The background color as perceived behind text, including any glow halo contribution. |
| **EARS** | Easy Approach to Requirements Syntax: `WHEN/WHILE/WHERE/IF <condition> THEN the system SHALL <response>`. |

## 4. Stakeholders & roles

- **R1 — End user:** uses the workflow tool, often in low-light conditions (evening, dim office, late-night build sessions).
- **R2 — Contest judge:** evaluates theatrical impact *and* whether function was enhanced, not covered.
- **R3 — Maintainer:** future developer who must change theme values without touching core logic.
- **R4 — Accessibility user:** has low vision, light sensitivity, or motion sensitivity; may override motion or contrast.
- **R5 — Costumer (stripper):** the person who removes the costume to recover the plain daylight interface.

## 5. User stories

### End users (R1)

- **US-01** — As an end user working in a dim room, I want the interface to present itself in warm low luminance, so that my eyes are not blasted by a bright canvas at night.
- **US-02** — As an end user, I want the *thing I currently need* to be the brightest object on screen, so that my eyes are guided to the next action without searching.
- **US-03** — As an end user, when I move my attention to a different element, I want the glow to follow me smoothly, so that the interface always reads as "one candle, held where you're looking."
- **US-04** — As an end user, I want text to stay crisp and readable in the dark mode, so that reading and editing never feel harder than in daylight.
- **US-05** — As an end user, I want to switch candlelit ⇄ daylight instantly and without losing my place, so that changing rooms never costs me my work context.

### Contest judges (R2)

- **US-10** — As a judge, I want to see the glow bound to real meaning (a value, a state, a focus), so that the lighting feels like information rather than decoration.
- **US-11** — As a judge, I want to watch the costume being put on and taken off, so that I can verify it is a costume and not a rewrite.

### Maintainers (R3)

- **US-20** — As a maintainer, I want all colors and effects defined in one token layer with no color literals in core logic, so that re-theming never requires editing functional code.
- **US-21** — As a maintainer, I want a documented inventory mapping every visual effect to its data value or interaction state, so that I can audit which effects exist and why.

### Accessibility users (R4)

- **US-30** — As a user with motion sensitivity, I want a way to still glow transitions, so that the candlelight does not make me unwell.
- **US-31** — As a user with low vision, I want contrast guarantees enforced in both modes, so that legibility never depends on the mood of the theme.
- **US-32** — As a user with light sensitivity (photophobia), I want the dark mode to actually be dark at baseline, so that the costume delivers on its promise rather than merely tinting the canvas.

### The stripper (R5)

- **US-40** — As the person removing the costume, I want a single documented off-switch that yields the fully working daylight interface, so that removal is a configuration change, not a refactor.

## 6. Functional requirements (EARS)

## 6.0 Binding acceptance criteria (AC)

The following five EARS statements are contractually binding acceptance criteria for this entry. They override any looser phrasing elsewhere in this document; the detailed requirements in §6.1–§6.6 operationalize them, and each carries the ID of the criterion it serves. **Design work does not begin until the user confirms this section.**

| ID | Acceptance criterion (verbatim, EARS) | Operationalized by |
|---|---|---|
| **AC-01** | WHEN the app is in candlelit mode, THE SYSTEM SHALL render at most one element with the primary glow style at any given UI state. | FR-GLOW-001, FR-GLOW-003, FR-GLOW-005 |
| **AC-02** | WHEN a new element becomes the "focused" or "active" element, THE SYSTEM SHALL transition the glow from the previous element to the new one within 200 ms, and the previous element SHALL return to baseline luminance. | FR-GLOW-002, FR-MOTION-001 |
| **AC-03** | WHEN any visual effect (glow, fog, shadow, particle) is present, THE SYSTEM SHALL have a corresponding data field or interaction state that drives its presence; if no such mapping exists, the effect SHALL NOT render. | FR-BIND-001, FR-BIND-002, FR-BIND-004 |
| **AC-04** | WHEN the user toggles "daylight mode," THE SYSTEM SHALL remove all candlelight tokens without changing layout, data, or workflow logic. | FR-MODE-002, FR-MODE-006, FR-REV-004 |
| **AC-05** | WHEN text is rendered in either mode, THE SYSTEM SHALL maintain a contrast ratio of at least 4.5:1 against its immediate background. | FR-A11Y-001; strictly tightened by FR-A11Y-003 |

### 6.1 Modes & switching (FR-MODE)

- **FR-MODE-001 ( ubiquitous )** — The system SHALL offer exactly two visual modes: `candlelit` and `daylight`.
- **FR-MODE-002** — WHEN the user activates the mode switch THEN the system SHALL transition between modes within 400 ms and SHALL preserve the current scroll position, focus, selection, and undo history.
- **FR-MODE-003** — WHEN the system boots THEN the system SHALL choose the initial mode from, in order: an explicit user preference, the `prefers-color-scheme` media query, and otherwise `daylight`.
- **FR-MODE-004** — WHEN the user has chosen a mode explicitly THEN the system SHALL persist that choice across sessions.
- **FR-MODE-005** — IF the costume layer is disabled or removed THEN the system SHALL render the complete daylight interface with zero loss of functionality.
- **FR-MODE-006 (AC-04)** — WHEN the user toggles daylight mode THEN the system SHALL remove **all** candlelight tokens (color values, glow definitions, atmosphere and motion parameters) from the active presentation, and SHALL leave layout geometry, underlying data, and workflow logic completely unchanged.

### 6.2 The glow budget (FR-GLOW)

- **FR-GLOW-001 (AC-01)** — WHEN the app is in candlelit mode THEN the system SHALL render **at most one element with the primary glow style at any given UI state**.
- **FR-GLOW-002 (AC-02)** — WHEN a new element becomes the "focused" or "active" element THEN the system SHALL transition the glow from the previous element to the new one **within 200 ms**, and the previous element SHALL return to baseline luminance within that same interval.
- **FR-GLOW-003** — WHILE no element is active or focused THEN the system SHALL either designate the most contextually important element (e.g. the next actionable step) as the glow holder, or fall back to a single ambient resting glow — never to a screen with zero or multiple glows.
- **FR-GLOW-004** — WHILE in daylight mode THEN the system SHALL carry no candlelit glow effects; emphasis shall be expressed by the daylight mode's own emphasis conventions.
- **FR-GLOW-005** — IF two conditions would simultaneously entitle two elements to the primary glow (e.g. an alert arrives while the user is focused elsewhere) THEN the system SHALL resolve the conflict by a documented precedence (user focus outranks a non-critical data alert; a critical alert outranks focus) and SHALL visually indicate the runner-up with a non-glow cue only.

### 6.3 Effect-to-meaning binding (FR-BIND)

- **FR-BIND-001** — The system SHALL maintain a written inventory (the **Effect Register**) recording, for every visual effect class in the costume — glow, fog, shadow, and particle effects — the real data value or real interaction state that drives its presence.
- **FR-BIND-002 (AC-03)** — WHEN any visual effect (glow, fog, shadow, particle) is present THEN the system SHALL have a corresponding data field or interaction state that drives its presence. IF no such mapping exists THEN the system SHALL NOT render that effect — this is a **render-time gate**, not a post-hoc cleanup: an unmapped effect never reaches the screen.
- **FR-BIND-003** — WHEN a mapped data value changes THEN the system SHALL update its bound visual effect within one animation frame of the value's commit.
- **FR-BIND-004** — WHILE an element's bound state is inactive THEN the system SHALL render that element at the low-luminance baseline, so that "lit" unambiguously means "active/relevant."

### 6.4 Reversibility & the token layer (FR-REV)

- **FR-REV-001** — The system SHALL define all colors, glows, and transition parameters in a single token layer consumed by the presentation code; core logic (state, data handling, layout structure) SHALL contain no hard-coded color or effect values.
- **FR-REV-002** — WHEN the token layer is replaced with a minimal default token set THEN the system SHALL render a fully functional, fully legible light interface with no layout or behavioural change.
- **FR-REV-003** — The system SHALL provide a single documented switch (configuration flag or environment variable) that removes the costume entirely, independent of the runtime mode toggle.
- **FR-REV-004** — WHEN the costume is stripped THEN no residual dark-mode styling, orphaned class, or vertical-rhythm-changing transition SHALL remain in the rendered output.

### 6.5 Contrast & legibility (FR-A11Y)

- **FR-A11Y-001 (AC-05)** — WHEN text is rendered in either mode THEN the system SHALL maintain a contrast ratio of at least **4.5 : 1** against its immediate background (measured per WCAG 2.1), for all body text in both candlelit and daylight modes.
- **FR-A11Y-002** — The system SHALL render large text (≥ 24 px, or ≥ 18.66 px bold) at a contrast ratio of at least **3 : 1** against its effective background in both modes.
- **FR-A11Y-003** — The system SHALL ensure glow halos never reduce text contrast below the thresholds above; contrast SHALL be measured against the effective background, halo included.
- **FR-A11Y-004** — WHILE in candlelit mode THEN the system SHALL keep the baseline luminance of non-glowing surfaces low enough that the primary glow is perceptibly the brightest element on screen.
- **FR-A11Y-005** — IF the user's environment requests reduced motion (`prefers-reduced-motion: reduce`) THEN the system SHALL reduce glow transfers to an instant or single-fade transition and SHALL disable all looping flicker animations.
- **FR-A11Y-006** — IF the user's environment requests increased contrast (`prefers-contrast: more`) THEN the system SHALL raise text contrast to at least **7 : 1** in both modes, even at the cost of some candlelit mood.

### 6.6 Motion & atmosphere (FR-MOTION)

- **FR-MOTION-001 (AC-02)** — WHEN any glow transition occurs THEN the system SHALL complete it within 200 ms with an easing no more theatrical than a gentle ease-in-out, so that atmosphere never delays comprehension.
- **FR-MOTION-002** — The system SHALL confine any looping ambient animation (candle flicker, breathing halo) to the single glow-bearing element, and SHALL keep its luminance variance within ±10 % of the element's glow luminance.
- **FR-MOTION-003** — WHILE a user is actively typing, dragging, or otherwise mid-interaction THEN the system SHALL not initiate any ambient animation that moves or resizes content the user is manipulating.

## 7. Non-functional requirements

- **NFR-01 (Performance)** — WHEN the mode is switched or a glow transfers THEN the system SHALL complete the repaint without dropping below 30 FPS on a mid-range laptop with integrated graphics.
- **NFR-02 (Performance)** — WHILE in candlelit mode THEN the glow and atmosphere effects SHALL add no more than 8 ms per frame to the daylight-mode render budget.
- **NFR-03 (Packaging)** — The costume SHALL be deliverable as a self-contained package (theme tokens + presentation overrides), installable and removable without modifying the host interface's source.
- **NFR-04 (Testability)** — The system SHALL be verifiable by automated checks for: contrast ratios in both modes (FR-A11Y), absence of color literals in core logic (FR-REV-001), and the one-glow invariant (FR-GLOW-001).
- **NFR-05 (Contest demonstration)** — The entry SHALL include a live demo path that shows, in sequence: daylight mode → costume applied → task performed in candlelit mode → costume removed, such that a judge can experience US-10 and US-11 directly.
- **NFR-06 (Validation)** — The entry SHALL include a small, documented usability check (≥ 5 users, 3 representative workflow tasks) measuring task time and error rate in candlelit vs. daylight mode, to test the design hypothesis of §2. Results are reported honestly, including negative results.

## 8. Constraints (the four contest rules, as requirements)

These are the contest rules restated as first-class, verifiable requirements. Where a design decision cannot trace to one of these, it does not ship.

1. **C1 — Single glow (→ FR-GLOW-001…005).** At most one element carries the primary glow at any moment; everything else recedes to a low-luminance baseline.
2. **C2 — Meaning, not decoration (→ FR-BIND-001…004).** Every visual effect maps to a real data value or a real interaction state. Decoration without data does not ship.
3. **C3 — Reversibility (→ FR-REV-001…004).** Stripping the costume must leave a fully functional light interface. No hard-coded colors in core logic.
4. **C4 — Contrast in both modes (→ FR-A11Y-001…006).** Text must pass the minimum contrast ratio against its background in both candlelit and daylight modes.

## 9. Out of scope (v0.1)

- Light/sound sensor-driven adaptive brightness (the mode switch is explicit or preference-driven).
- Additional themes beyond candlelit and daylight (the costume is one costume).
- Custom typography, iconography redesigns, or new features of any kind in the host workflow tool.
- Contest marketing material (screenshots, sizzle reel) beyond the NFR-05 demo path.

## 10. Assumptions & open questions

| # | Item | Status |
|---|---|---|
| A1 | The host workflow interface exposes a stable theming hook (CSS custom properties, a token file, or an equivalent extension point). | **To confirm** before design begins. |
| A2 | "Kiroween 2026" judging criteria weight function equally with presentation; the four constraints in the brief are the binding rules. | **To confirm** with the contest organisers. |
| Q1 | Is the glow holder decided purely by interaction (focus/selection), or also by workflow state (next step, stale value)? | Open — feeds FR-GLOW-003 and the Effect Register. |
| Q2 | Does the contest permit a small amount of copy/imagery (a candle motif), or is the costume strictly the interface layer? | Open — affects NFR-05. |
| Q3 | Which specific workflow tasks should NFR-06's usability check use? | Open — must be real host tasks, not invented ones. |

## 11. Verification & acceptance plan

The costume is "done" when every requirement above has a verdict. Summary of how each cluster is checked (detailed test plan follows in design):

| Cluster | Verification |
|---|---|
| **AC-01…AC-05 (§6.0)** | Direct acceptance tests — see below. Each AC passes only when its own test passes; no AC may be satisfied by a related requirement passing. |
| FR-MODE | Manual + automated UI tests on switch fidelity (focus/scroll/undo preserved). |
| FR-GLOW | Automated DOM/screenshots asserting exactly one element exceeds the glow luminance threshold at sampled moments. |
| FR-BIND | Review-board audit of the Effect Register against the implemented effects; automated test that no unregistered effect exists. |
| FR-REV | Static-analysis test asserting zero color literals in core logic paths; automated test that the stripped build passes its full daylight test suite. |
| FR-A11Y | Automated contrast computation against effective backgrounds, in both modes and under both preference overrides. |
| NFR-01/02 | Frame-time profiling on the reference machine. |
| NFR-06 | Documented usability check, results reported in the contest submission. |

**Direct acceptance tests for §6.0:**

- **AC-01** — Sample the DOM across a scripted matrix of UI states (idle, focused, alert-active, mid-drag, mode-switched) and assert at most one element matches the primary-glow selector.
- **AC-02** — Instrument glow transfers; assert transfer duration ≤ 200 ms and that the previous element's luminance returns to baseline within the same 200 ms window.
- **AC-03** — Enumerate every effect instance in the render tree and assert each resolves to an entry in the Effect Register; additionally, remove a mapping in a test build and assert the effect does not render.
- **AC-04** — Snapshot layout (geometry), data store, and workflow logic before and after a daylight toggle; assert byte-identical layout metrics and unchanged state.
- **AC-05** — Compute contrast for every text node against its immediate background in both modes; assert a floor of 4.5 : 1 with zero exceptions.

---

*Next step, once these requirements are agreed: a design spec that proposes the token layer, the glow-precedence state machine, and the Effect Register — each traced to the requirement IDs above.*
