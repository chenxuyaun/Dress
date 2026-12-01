# Kiroween 2026 Costume Entry — Architecture Design (v0.1)

**Tagline:** *"Dress your workflow in candlelight — the interface you need, wearing the dark it deserves."*

| | |
|---|---|
| **Document** | Architecture / layer design — no implementation tasks (deferred by user direction) |
| **Status** | Draft for review. Builds on [requirements.md](requirements.md), whose §6.0 acceptance criteria (AC-01…AC-05) are confirmed and binding. |
| **Date** | 2026-12-01 |
| **Core idea** | **The costume is a token layer, not a theme.** Core workflow code never learns that candles exist. One chokepoint — the CostumeProvider — resolves candlelit values onto the semantic variables the core already reads, and can un-resolve them just as cleanly. |

---

## 1. Design goals, traced to requirements

| Goal | Requirement |
|---|---|
| One glow, guaranteed by *construction* not by convention | AC-01, FR-GLOW-001/003/005 |
| Glow ownership decided by pure application state | AC-02, FR-GLOW-002 |
| No effect renders without a registered data/state mapping | AC-03, FR-BIND-001…004 |
| Mode change = token swap, fully reversible, zero residual styling | AC-04, FR-MODE-002/005/006, FR-REV-001…004 |
| Contrast is a property of *token pairs*, enforced upstream of render | AC-05, FR-A11Y-001…006 |
| Atmosphere costs no frames and respects user overrides | FR-MOTION-001…003, NFR-01/02 |

## 2. Layer overview

```
┌──────────────────────────────────────────────────────────┐
│  CORE WORKFLOW COMPONENTS                                │
│  (buttons, panels, editors, charts, step list …)         │
│  read: semantic tokens + glow slot attribute             │
│  NEVER import costume/* — lint-enforced                  │
└───────────────┬──────────────────────────────────────────┘
                │ semantic tokens: --surface, --text, --accent …
                │ glow slot: data-glow="active" | "none"
                │ (value comes from GlowDirector, §5)
┌───────────────▼──────────────────────────────────────────┐
│  COSTUME PROVIDER  (the single chokepoint)               │
│  · resolves costume/ tokens onto semantic variables      │
│  · snapshot / restore ⇒ reversible swap (§6)            │
│  · applies the glow presentation shim (§4.3)             │
│  · honours reduced-motion / increased-contrast overrides │
└────────┬───────────────────────┬─────────────────────────┘
 reads ▲ │                       │ writes to root scope ▼ (CSSOM)
┌───────┴──────────┐   ┌────────┴─────────────────────────────┐
│ tokens/costume/* │   │ root element resolved variables:     │
│ (§3, costume     │   │   --surface: <candle | daylight>     │
│  token namespace)│   │   --text, --accent, --glow-*, …      │
└──────────────────┘   └──────────────────────────────────────┘
         ▲
┌────────┴──────────────────────────────────────────────────┐
│  EFFECT REGISTER  (data side of every effect, §5.3)       │
│  effect instance → { data field | interaction state }     │
└───────────────────────────────────────────────────────────┘
```

Two separations carry the whole architecture:

1. **Who glows** is decided in *core*, by a pure state selector (the GlowDirector, §5). Core knows nothing about candles.
2. **What glow looks like** is decided in the *costume layer*, by the provider. The costume layer knows nothing about which element deserves it.

This split is what makes AC-01 verifiable by inspection of a function rather than by auditing stylesheets: there is exactly one glow-owner value in the state graph, so there is no code path — no race, no specificity war, no stale class — that can light two elements at once.

## 3. Token model

### 3.1 Three tiers, one direction of dependency

| Tier | Namespace | Who may read it | Contents |
|---|---|---|---|
| **Semantic** | `tokens/semantic` | Core components + provider | Names only: `--surface`, `--text`, `--accent`, `--glow-current`, … |
| **Daylight** | `tokens/daylight` | CostumeProvider (default resolution) | Concrete light-mode values for every semantic name |
| **Costume** | `tokens/costume` | **CostumeProvider only** | Candlelit values + everything listed in §3.2 |

Dependency direction is strictly `semantic ← daylight`, `semantic ← costume`. There is no `costume → core` edge anywhere.

### 3.2 The `costume/` token namespace

| Token | Type | Purpose | Requirement |
|---|---|---|---|
| `costume.candle-glow.color` | color | The hue of the single primary glow (warm amber family) | AC-01 |
| `costume.candle-glow.intensity` | number | Peak glow strength for the singular owner | AC-01 |
| `costume.candle-glow.spread` | length | Halo radius of the primary glow | FR-GLOW-001 |
| `costume.baseline.luminance-ceiling` | number (relative luminance) | **Upper bound** on the luminance of any non-glow surface. Every costume surface token must compute to a relative luminance ≤ this ceiling; the contrast tooling (§7) rejects a token set that violates it. | FR-A11Y-004, AC-01 (makes the glow perceptually unique) |
| `costume.fog.opacity.min` / `max` | 0–1 | Opacity range of the ambient fog layer; the live value is driven by its registered data field (§5.3), interpolating within this range | AC-03 |
| `costume.transition.easing` | cubic-bezier | Easing applied to glow transfers and token swaps | AC-02, FR-MOTION-001 |
| `costume.transition.duration` | time (fixed **200 ms**) | Not negotiable — set by AC-02 | AC-02 |
| `costume.shadow.direction` | angle | Light-source direction for candlelit shadows (low, warm light → long shadows, e.g. cast upward from the work surface) | AC-03 (must be driven or disabled, §5.3) |
| `costume.shadow.length` | length | Shadow radius in candlelit mode | — |

Concrete values (hexes, bezier handles) are deliberately **not** specified here — that is visual design, a later step. This document defines the slots, their types, and the invariants they must satisfy.

### 3.3 Closed token pairs (how contrast is enforced, not hoped for)

Unrestricted composition of foreground and background tokens makes AC-05 unverifiable. So the costume namespace defines **verified pairs**, not free colors:

- Each pair is declared as `(text-token, surface-token)` — e.g. `body-text-on-surface`, `muted-text-on-raised`, `emphasis-text-on-surface`.
- Components may only compose from declared pairs; arbitrary fg/bg mixtures are outside the model.
- Every declared pair carries a precomputed contrast ratio; the build-time contrast check (§7) recomputes it and fails the build if any pair drops below **4.5 : 1** (and below **7 : 1** when the increased-contrast override is active, per FR-A11Y-006).

## 4. The CostumeProvider — the only costume reader

### 4.1 Responsibilities

1. **Resolve**: read `tokens/costume` (or `tokens/daylight`), map them onto semantic names, and write the resolved map to the root scope's CSSOM (inline style on the root element).
2. **Snapshot & restore**: before applying costume values, snapshot the currently resolved semantic values; on removal, restore them exactly (§6).
3. **Apply the glow presentation shim** (§4.3).
4. **Apply user overrides**: reduced-motion swaps `costume.transition` set to near-zero duration and disables flicker (FR-A11Y-005); increased-contrast swaps to the tightened pair set (FR-A11Y-006).
5. **Gate effects**: consult the Effect Register before applying any effect (§5.3).

### 4.2 What it must NOT do

- Must not modify, extend, or override any core component's stylesheet (FR-REV-004).
- Must not inject a second stylesheet that competes on specificity — see §6.2 for the rejected alternative.
- Must not be imported by core components (the import boundary is symmetric and lint-enforced).

### 4.3 The glow presentation shim

The provider owns exactly **one** CSS block, and it selects on *global attributes, never on component classes*:

```
[data-glow="active"]  →  glow presentation, every value a resolved token
[data-glow="none"]    →  baseline presentation (transition handles the decay)
```

Core components carry the attribute and set its value from the GlowDirector; they never style a glow themselves. Because the shim binds only structure-neutral attributes to token-valued visual properties, layout geometry is untouched — which is half of AC-04's proof.

## 5. Enforcing the single-glow rule architecturally

### 5.1 GlowDirector: a pure derived selector

The glow owner is **computed from application state**, never set imperatively:

```
glowOwner : AppState → GlowOwner | null
```

Precedence (deterministic, satisfying FR-GLOW-005):

1. Critical data alert
2. User focus / active selection
3. Non-critical data alert
4. Current workflow step ("next actionable step")
5. Ambient resting object (e.g. the primary canvas) — the candle is never simply blown out
6. `null` — unreachable in practice; if reached, no glow renders (fail-safe, never fail-pretty)

Because `glowOwner` is a single value in the state graph, **two elements cannot glow** — there is no API for a second glow to exist through. Components render `data-glow="active"` if and only if they are the current value of the selector. This replaces "please only light one thing" with a type-level guarantee (AC-01).

Ties are broken by (precedence, recency of the underlying state event, stable id) — deterministic order, no scheduling races.

### 5.2 Reassignment and decay (AC-02)

When `glowOwner` changes value:

1. The provider writes `data-glow="active"` on the new owner and `data-glow="none"` on the previous owner.
2. Both elements' glow properties are token-bound and carry `transition: <costume.transition.duration> <costume.transition.easing>` — so the **rise of the new glow and the decay of the old are the same 200 ms animation**, driven by one transition token, not two timers (AC-02, FR-MOTION-001).
3. The previous element's variables return to baseline luminance automatically, since "no glow" simply means "all values resolve to baseline".

If the user re-focuses the original element mid-decay, the transition re-targets from the current interpolated value — no flicker, no reset jump (FR-MOTION-003).

### 5.3 Effect Register: the render-time gate for every effect

Every effect instance — glow, fog, shadow, particle — resolves through the register before the shim applies it:

```
registerEntry = { effectId, source: { dataField: string } | { interactionState: string } }
```

- The shim asks the register for the owner's mapping each time it applies the glow. **No entry → the effect does not render, period** (AC-03, FR-BIND-002 — a gate, not a linter).
- Register entries are declarative and reviewable: the register *is* the audit document required by FR-BIND-001.
- Consequence for atmosphere: **fog and direction-following shadows are only shipped with a real driving value.** Candidates under discussion (final bindings are an open question, §10): fog opacity ← session focus depth; shadow direction ← glow-owner screen position. If neither surfaces a genuine data field, those effects do not ship — the register makes that an automatic outcome rather than an argument.

### 5.4 Sequence: user action → glow reassignment → previous glow decay

```mermaid
sequenceDiagram
    autonumber
    actor U as User
    participant C as Core component<br/>(no costume import)
    participant S as App state store
    participant GD as GlowDirector<br/>(pure selector)
    participant R as Effect Register
    participant CP as CostumeProvider
    participant DOM as Root scope (CSSOM)

    U->>C: clicks "Build" step
    C->>S: dispatch(setActiveNode("build"))
    Note over S: app state changes;<br/>no glow state is written
    S->>GD: recompute glowOwner
    GD->>GD: precedence ladder resolves<br/>user focus ("build") outranks<br/>previous ambient resting owner
    GD->>R: validate mapping for "build"
    R-->>GD: entry exists: dataField = activeNode ✓
    GD->>C: glowOwner = "build" (state value)
    C->>DOM: data-glow="active" on build step
    Note over CP: provider observes<br/>data-glow attribute flip
    CP->>DOM: previous element: data-glow="none"
    DOM->>DOM: prev glow vars → baseline luminance<br/>(200 ms decay, one transition token)
    DOM->>DOM: new glow vars → candle-glow color/intensity<br/>(200 ms rise, same transition token)
    Note over DOM: layout geometry, data store,<br/>workflow logic: untouched (AC-04)
```

Two things to read off this diagram:

- **Steps 3–8 never touch the costume layer.** Glow *ownership* is pure core state; a daylight-only build runs the identical sequence and simply renders focus with daylight emphasis instead. That is the AC-04 reversibility proof in operational terms.
- **Steps 10–13 are one DOM write and one animation.** Rise and decay share a single transition token, so AC-02's 200 ms budget is enforced once, in one place, rather than per-component.

If the register lookup at step 7 returns no entry, the sequence short-circuits there: `data-glow` is not set and the effect does not render (AC-03 gate).

## 6. The daylight ⇄ candlelit transition as a reversible token swap

### 6.1 Mechanism

1. `activate()` — provider snapshots the resolved daylight semantic map, then writes the resolved costume map onto the root scope.
2. `deactivate()` — provider restores the snapshot.
3. Both directions animate identically: semantic variables carry transitions, so swapping the *values* recolours the whole app in one 200 ms crossfade — no second stylesheet, no per-component classes, no `data-mode` cascade through the component tree.

Everything the core knows is unchanged: same semantic names, same layout, same logic. The swap changes only *values bound to names*, which is exactly the reversible property AC-04 and FR-REV-002/004 demand. As a bonus, the costume package (tokens + provider + shim) can be lazily loaded and is never in the dependency graph of a daylight-only user — supporting NFR-03.

### 6.2 The rejected alternative, and why

A second "dark-mode.css" that overrides core rules at higher specificity (`.dark-theme .btn { … }`):

- Loses to the specificity lottery and leaves residuals (FR-REV-004 violated by construction).
- Requires core selectors to be overridden — meaning dark values live *outside* the token model, so stripping cannot be a single operation (AC-04 violated).
- Puts "which file wins" in place of "which value is bound to a name".

The token-swap model was chosen precisely because **reversal is the inverse operation of application**, not a second application.

## 7. Verification hooks the architecture enables

These are properties of the architecture (tests come at implementation time):

| Check | How the architecture permits it |
|---|---|
| One-glow invariant (AC-01) | Assert on the single `glowOwner` state value across a matrix of UI states — no DOM scraping needed, though a DOM-level assertion (`[data-glow="active"]` count ≤ 1) is also available as a black-box duplicate check. |
| 200 ms transfer (AC-02) | Instrument one transition event; the duration is a single token, so it cannot drift between components. |
| Register gate (AC-03) | Delete a register entry in a test build; assert the effect is absent from output. |
| No residual styling (AC-04) | Snapshot layout metrics + data store before/after `deactivate()` and diff; assert identity. |
| Contrast (AC-05) | Enumerate declared token pairs and recompute ratios — pair closure (§3.3) makes this finite and exhaustive. |
| Import boundary (FR-REV-001) | Static lint: no file outside the provider may import `costume/*`; no core file may contain a color literal. |
| Frame budget (NFR-01/02) | Only one element ever animates glow; fog and flicker are confined to the single glow owner (FR-MOTION-002) — the performance ceiling is structural. |

## 8. Traceability matrix

| Requirement | Satisfied by |
|---|---|
| AC-01 | §5.1 pure selector (proof by construction) · §3.2 baseline luminance ceiling |
| AC-02 | §5.2 single-transition decay · §3.2 fixed 200 ms duration token |
| AC-03 | §5.3 Effect Register render-time gate · §3.2 fog/shadow tokens exist only behind registered drivers |
| AC-04 | §6.1 snapshot/restore swap · §4.2/§6.2 no second stylesheet |
| AC-05 | §3.3 closed token pairs + build-time pair verification |
| FR-GLOW-003/005 | §5.1 precedence ladder incl. ambient fallback |
| FR-A11Y-005/006 | §4.1 responsibility 4 — overrides live in the provider |
| FR-REV-001…004 | §2 import boundary · §6.1 symmetry of apply/restore · §7 lint hooks |
| NFR-01/02/03 | §7 frame budget · §6.1 lazy-loading · §2 single chokepoint packaging |

## 9. Risks

- **R1 — The host tool may not expose a root scope we can bind variables to** (assumption A1 in requirements.md). The provider abstraction keeps the swap mechanism pluggable, but if the host has no variable layer at all, the whole model degrades to the rejected alternative. Validate A1 before implementation.
- **R2 — Glow-owner recomputation cost.** A selector over the whole app state on every focus change could thrash; memoization is an implementation concern, but the risk shapes the state design.
- **R3 — Contrast closure vs. designer freedom.** The declared-pair rule (§3.3) will friction against ad-hoc colour choices; that friction is intentional, but it needs a documented exception path (design review, pair added, ratio re-verified).

## 10. Open questions for review

1. **Fog and shadow-direction drivers** — accept one of the candidate data fields in §5.3, or drop both effects? The register will enforce whichever we decide, but the decision is a product call, not an architecture one.
2. **Shadow direction static vs. glow-following** — static is cheap; following the glow owner is more theatrical and self-evidently data-driven, but costs layout thrash risk (R2-adjacent).
3. **Where the CostumeProvider lives in the component tree** — root-level wrapper is assumed; confirm the host tool permits a single root-level insertion point.
4. **Token value authorship** — §3.2 defines slots and invariants only; concrete values are visual-design work, to be validated against the pair closure in §3.3.

---

*This document deliberately stops at architecture. Implementation tasks will be written only after this design is reviewed and approved.*
