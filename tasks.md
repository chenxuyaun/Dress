# Implementation task list

This plan implements the candlelight contest entry: an app that must work fully in daylight and gain a reversible candlelit "costume" layer. Its two companion documents live in the repo root — `requirements.md` (source of every FR-*, AC-*, NFR-*, and US-* id cited under "Traces to") and `design.md` (source of every §-section citation). Those documents, not this file, define those ids and are the authority on what they mean: a trace line asserts a link to them and cannot be checked from this file alone. Group 3 deliberately skips one task number; see its note below.

## Group 1: Scaffold the reversible costume token layer and daylight baseline

This group lays the reversible foundation everything else depends on: the three-tier token model with one-way dependency, the daylight values that make the app complete with no costume, the CostumeProvider's snapshot-and-restore swap, and the lint gate — both the import-boundary and the color-literal rule, owned by the boundary-lint task of this group so no later group is scheduled to invoke a rule before the task that creates it exists — that keeps core ignorant of costume/.

### T1.1 Scaffold the three token tiers and the semantic-name schema

- Verifies: Run `node scripts/check-token-tiers.mjs` (created by this task): it parses tokens/semantic, tokens/daylight, tokens/costume, asserts (a) every semantic name in tokens/semantic has a concrete value in tokens/daylight, (b) no file in tokens/semantic or tokens/daylight imports/references tokens/costume, and (c) tokens/costume contains the design.md §3.2 invariant slots — `candle-glow.*`, `baseline.luminance-ceiling`, `fog.opacity.min/max`, `transition.easing`, `transition.duration`, `shadow.direction`, `shadow.length` — as a required subset, with the documented costume surface/value tokens (needed later in group 4 for costume-token resolution onto root scope and for the baseline-ceiling enumeration) as the allowed remainder. Of the seven invariant slots, exactly four are "confirmed" (design.md §10 leaves the rest undecided): `candle-glow.*` (glow color) → resolved as `--glow-current`, `baseline.luminance-ceiling` → `--baseline-luminance-ceiling`, `transition.easing` → `--transition-easing`, `shadow.direction` → `--shadow-direction`; the mapping is enumerated in the later costume-resolution task. The remaining slots are not dropped: `transition.duration` is consumed by the glow shim's transition shorthand; `fog.opacity.min/max` and `shadow.length` belong to the undecided effects kept optional in group 4. Exit 0 with a printed tier inventory; exit 1 naming the offender on any violation.
- Traces to: FR-REV-001

### T1.2 Author the daylight token set and its declared contrast pairs as the default resolution

- Verifies: Run `node scripts/check-token-pairs.mjs --mode daylight`: it enumerates every declared (text, surface) pair in tokens/daylight, recomputes the WCAG 2.1 contrast ratio from the concrete values, and fails (exit 1) if any pair is below its floor — 4.5:1 for body text, 3:1 for the large-text tier (pairs used for text >= 24px, or >= 18.66px bold, classified per pair) — or if any semantic text/surface name lacks a daylight pair. The same script asserts every semantic name from the tier-scaffold task resolves to a concrete daylight value with none left unresolved.
- Traces to: FR-REV-002, FR-A11Y-001, FR-A11Y-002

### T1.3 Implement CostumeProvider resolve/snapshot/restore onto the root scope

- Verifies: Run `npm test -- --grep CostumeProvider`: the suite asserts (a) before activate() the root element's resolved semantic map equals the daylight map; (b) activate() then deactivate() restores the snapshot so the root inline-style map is byte-identical to pre-activate (deep-equal on every custom property, no extra or missing keys); (c) deactivate() twice and activate() twice are idempotent; (d) no stylesheet is injected and no core component class is touched — only root-scope custom properties change.
- Traces to: FR-REV-002, FR-REV-004, AC-04

### T1.4 Enforce the import boundary and the color-literal rule with lint gates that fail the build

- Verifies: This task owns both lint rules for the whole plan. Run `npm run lint:boundary` (created by this task, wiring both the import-boundary rule and the `no-color-literals` rule into one configured entry) on a seeded fixture containing a core component that imports tokens/costume and a core file with a hex color literal — the command must exit 1 citing both files by rule id and line number. Then run it on the real tree (fixture removed) and confirm exit 0. The rule config must exempt exactly one module (the CostumeProvider) as the sole costume reader; any other exemption fails review. The group-3 view tasks and the pre-merge lint task in group 6 invoke this same configured entry rather than ad-hoc `eslint --rulesdir` invocations.
- Traces to: FR-REV-001

### T1.5 Prove the app runs complete on daylight alone, with the costume layer absent

- Verifies: In a checkout where tokens/costume and the provider folder are temporarily renamed away, run `npm run build && npm test`: the build succeeds, the full daylight test suite passes with zero failures, and `node scripts/check-no-costume-residue.mjs` greps the built bundle for the strings 'costume' and 'candle' reporting zero matches, plus 'data-glow' reporting zero matches. This check runs at group-1 time only, before the group-3 views exist — once they do, `data-glow` is an expected attribute of the daylight build (the views carry it from group 2's glowOwner), so the zero-'data-glow' half is superseded by the daylight-completeness check in group 3, which greps only for `costume/`. Scope note: this folder-rename is a one-time early proof of independence, not the persistent switch; the canonical, persistent costume-exclusion mechanism is the `COSTUME_DISABLED` build flag delivered by the costume-disable switch task in this group. (This is the build-time half of AC-04 reversibility; the canonical gated AC-04 audit across both modes is owned by the single gated visual-audit entry point in group 6.)
- Traces to: FR-MODE-005, FR-REV-002

### T1.6 Add the documented costume-disable switch independent of the runtime mode toggle

- Verifies: Run `COSTUME_DISABLED=1 npm run build && npm test`: with the flag set the costume package is absent from the production bundle (checked with the bundle-analyzer step added by this task reporting 0 costume modules — and, since the rollup is over modules, 0 bytes of costume code follows from 0 modules; the check is module-exact by construction), the runtime mode toggle does not render, and the daylight suite passes; with the flag unset `npm run build` includes the provider as a lazy-loadable, self-contained chunk and the toggle renders. The switch is documented in README with the exact variable name and its FR-REV-003 mapping.
- Traces to: FR-REV-003, FR-MODE-005, NFR-03

## Group 2: Implement the single-glow focus manager (GlowDirector pure selector, design.md §5.1)

This group builds the pure GlowDirector selector that decides who glows from application state alone, plus its state-level reassignment protocol. It is deliberately restricted to logic that can be unit-tested with zero DOM dependency (this group's six selector/protocol tasks only), so it can be built and green before the demo app exists in group 3; all DOM/black-box assertions (the §11 [data-glow="active"] count matrix and the glow-budget instrumentation) are delegated to group 6, which depends on the app by design. Groups 3-5 then consume a single, already-proven glow-owner value, and AC-01 becomes verifiable by inspecting a function rather than auditing stylesheets (design.md:62).

### T2.1 Define the GlowOwner value model and the read-only AppState seam the GlowDirector selector depends on

- Verifies: Typecheck the GlowDirector module in isolation (e.g. `tsc --noEmit` over its directory) and run a unit test that constructs a minimal fake AppState implementing only the seam — the test file must import no component, DOM, or costume/* module (assert via the import-boundary lint delivered by the boundary-lint task in group 1) and pass.
- Traces to: AC-01, FR-GLOW-005

### T2.2 Implement the pure glowOwner selector with the design.md §5.1 precedence ladder and deterministic tie-break

- Verifies: Run the glowDirector unit suite and confirm every ladder case passes: critical alert outranks user focus; focus outranks non-critical alert; non-critical alert outranks the current workflow step; the ambient resting object is elected when nothing else is active; two equal-rank simultaneous candidates resolve deterministically (same winner across repeated runs) by (precedence, recency, stable id); a state with zero candidates returns null and no glow.
- Traces to: AC-01, FR-GLOW-003, FR-GLOW-005

### T2.3 Assert the selector-level one-glow invariant over the state-level twin of the AC-01 UI-state matrix, with no DOM

- Verifies: Run the invariant suite (e.g. `vitest run` filtered to the glowDirector invariant tests) and confirm: the suite runs under the node environment with the DOM disabled — this suite never imports or touches `document` or `window`, unlike the app suites elsewhere in the plan that run under jsdom; every sampled state in its inline state matrix (a set of AppState values this test defines itself as the state-level twin of the AC-01 matrix — not the group-6 DOM fixture, which cannot exist yet) yields exactly one GlowOwner (or the documented fail-safe null when no candidates exist); no state in the matrix ever yields two owners or an ambiguous result. The DOM-level counterpart (querySelectorAll('[data-glow="active"]').length <= 1) is explicitly NOT asserted here — it is owned by group 6's glow-budget audit over its own DOM-level fixture.
- Traces to: AC-01, FR-GLOW-001, FR-GLOW-003

### T2.4 Gate owner resolution through the Effect Register before a candidate is returned (design.md §5.4 step 7)

- Verifies: Run the unit tests with an injected fake Effect Register: deleting the entry for the currently focused candidate makes the selector return the next mapped candidate down the ladder instead; a state whose only candidate is unmapped returns null; and no test run ever returns an unmapped candidate as glowOwner. This is the selector-side half of the AC-03 render-time gate (design.md:190-192); the delete-an-entry-in-a-test-build black-box output assertion belongs to group 6.
- Traces to: AC-03, FR-BIND-002

### T2.5 Implement the state-side reassignment and decay protocol: one transition token for rise and decay, re-target without reset

- Verifies: Run the reassignment unit tests over owner sequences A->B and A->B->A and confirm: (a) per owner change, exactly two writes are emitted — one 'none' write targeting the outgoing element (A) and one 'active' write targeting the incoming element (B), never a second write to either, and this is counted per element, not globally over the sequence; (b) the emitted transition binding references the single shared transition token (costume.transition.duration / easing), never per-element duration values; (c) the A->B->A sequence emits no intermediate snap-to-baseline 'reset' write on the re-focused element, so the DOM transition can re-target from the interpolated value per design.md:158 (FR-MOTION-003). The measured <=200 ms transfer and luminance-return-to-baseline timing is delegated to group 6's glow-budget audit and is not asserted here.
- Traces to: AC-02, FR-GLOW-002, FR-MOTION-001, FR-MOTION-003

### T2.6 Memoize glow-owner recomputation so the selector stays off the hot path (design.md §9 risk R2)

- Verifies: Run the unit test that counts selector-body invocations across a state mutation sequence where unrelated slices change N times: the counter increments at most once per change of a relevant slice (alerts / focus / workflow step) and stays flat across unrelated changes, while results remain identical to a non-memoized reference implementation.
- Traces to: NFR-01, NFR-02

## Group 3: Implement 2-3 core workflow views that work fully in daylight mode

The costume is a token swap over an unchanged core (design.md §6.1), so the three workflow views must be built daylight-first and costume-agnostic: they read semantic tokens, carry data-glow set from group 2's glowOwner output (the GlowDirector lives exclusively in group 2; no view recomputes the §5.1 precedence ladder), and prove completeness in a build where the costume package is absent entirely. Numbering note: this group's numbering skips a slot — task 3.2 — and the gap is intentional. The planned task 3.2 duplicated the GlowDirector selector already owned by group 2; it was deleted rather than renumbered, its scope folded into group 2's selector tasks — group 3 runs task 3.1 then task 3.3 by design.

### T3.1 Scaffold the workflow domain model and mock state store for the three views

- Verifies: Run `npx tsc --noEmit` over the model/store modules and the store-shape unit test (`npm test -- --grep "store shape"`); both exit 0 and the snapshot lists every field group 2's glowOwner selector reads (activeNodeId, selection, alert list with severity and recency). This task is a prerequisite only: it supplies the typed fields the Effect Register (group 4's render-time-gate task) will bind to; the AC-03/FR-BIND-002 gate test itself lives in that task and in group 6's register-gate audit.
- Traces to: — (prerequisite scaffolding; no acceptance criterion is delivered by this task alone)

### T3.3 Implement the Workflow Step List view in daylight-complete, costume-agnostic form

- Verifies: Render the view in a harness where the costume package is mocked as unresolvable; assert `npm run lint:boundary` (the group-1 configured entry, covering both the costume-import and color-literal rules) passes on the view file, the emphasized step's computed styles reference only semantic token variables (no hex literals), and the `[data-glow="active"]` count is 1 with a mocked glowOwner naming a step and 0 with glowOwner = null. Dependency note: data-glow is set strictly from group 2's glowOwner value; this view never recomputes the precedence ladder (design.md §5.1 stays in group 2).
- Traces to: FR-GLOW-004, FR-REV-001, FR-MODE-005

### T3.4 Implement the Step Detail/Editor view with toggle-surviving scroll, selection, and undo state

- Verifies: Run the editor view suite that mounts the view, types, scrolls, and selects, then swaps the semantic token map as a mode toggle; assert scroll offset, selection range, and undo-stack length are identical before and after the swap, plus zero violations of `npm run lint:boundary` (costume-import and color-literal rules). Dependency note: data-glow comes from group 2's glowOwner output only, never from local logic.
- Traces to: FR-MODE-002, FR-MODE-005, FR-GLOW-004, FR-REV-001

### T3.5 Implement the Data Alerts panel view publishing typed severity and recency fields

- Verifies: Run the alerts panel suite with mocked glowOwner fixtures (alert owner vs null) asserting data-glow mirrors the selector value and every rendered alert's severity badge is populated from store data, then run `npm run lint:boundary` on the file — zero violations for both the costume-import and color-literal rules. Dependency note: severity/recency are published as typed fields for group 2's precedence ladder (FR-GLOW-005) and the Effect Register bound in group 4; any runner-up non-glow cue is the costume layer's job and is not implemented here.
- Traces to: FR-GLOW-004, FR-REV-001, FR-MODE-005

### T3.6 Verify all three views in a daylight-only build with the costume package excluded

- Verifies: Build with costume/* excluded from bundle resolution, run the full view test suite plus the daylight e2e flow (browse steps, open and edit a step, receive an alert), then run `grep -rc "costume/" dist/` — it must return 0 matches and every assertion must pass. Exclusion note: this build's costume/* bundle-resolution exclusion is the view-time equivalent of the group-1 folder-rename proof and of the `COSTUME_DISABLED` flag (the canonical persistent switch); all three exclude the same layer at different stages. (The canonical gated AC-04 audit across both modes is owned by the gated visual-audit entry point in group 6; this check is its daylight-only subset.)
- Traces to: FR-MODE-005, FR-REV-002

## Group 4: Apply the candlelight costume to the group-3 views — token binding, glow shim, and layout-neutral reversibility

This group dresses the group-3 views in candlelight purely through the CostumeProvider chokepoint (whose snapshot-and-restore mechanism is delivered and tested byte-identical by the provider task in group 1, per this plan's scheduling; this group's token-resolution task only resolves costume values through it) — resolving the four confirmed costume namespace tokens onto root scope and applying the attribute-bound glow shim — so the presentation is fully token-driven and provably reversible, while every effect design.md §10 left undecided stays registered-out and appears only as optional work.

### T4.1 Resolve the four confirmed costume namespace tokens through CostumeProvider onto the root scope

- Verifies: Run `npm test -- src/costume/__tests__/provider.test.ts`: after activate() the root element's inline style must contain resolved `--glow-current`, `--baseline-luminance-ceiling`, `--transition-easing`, and `--shadow-direction` matching tokens/costume, and after deactivate() the snapshot restore (the group-1 provider's mechanism) must return byte-identical daylight values; a separate assertion confirms no core component file outside the provider imports anything from costume/* (design.md §2/§4.2 import boundary). The slot-to-property map is fixed here: `candle-glow.*` (glow color) → `--glow-current`, `baseline.luminance-ceiling` → `--baseline-luminance-ceiling`, `transition.easing` → `--transition-easing`, `shadow.direction` → `--shadow-direction`. These four are the "confirmed" namespace tokens; of the remaining §3.2 slots, `transition.duration` is consumed by the glow shim's transition shorthand rather than projected as a root property, and `fog.opacity.min/max` and `shadow.length` stay unresolved pending the design.md §10 decisions (see the optional effect tasks in this group).
- Traces to: AC-04, FR-REV-001

### T4.2 Apply the glow presentation shim selecting only on data-glow attributes

- Verifies: Run `npm run lint:boundary` to assert the shim CSS block contains zero color literals and zero class selectors; then run `npm test -- src/costume/__tests__/shim.test.ts` asserting a `[data-glow="active"]` element's computed glow color/box-shadow equal the resolved tokens, the computed transition is exactly the 200ms costume.transition token, and a `[data-glow="none"]` element resolves to baseline luminance values (FR-BIND-004), with getBoundingClientRect of the element identical before and after the attribute flip.
- Traces to: AC-02, AC-04, FR-BIND-004

### T4.3 Enforce the Effect Register as the render-time gate for the glow presentation

- Verifies: Run `npm test -- src/costume/__tests__/effect-register.test.ts`: (a) the register contains a documented entry for the primary glow mapping to its driving state field (activeNode/glowOwner) satisfying FR-BIND-001; (b) deleting that entry in the test build and rendering must produce zero glow presentation in the output — the AC-03 gate test from requirements.md §11; (c) dispatching setActiveNode('build') must flip data-glow and finish the glow update within one requestAnimationFrame of the commit (FR-BIND-003).
- Traces to: AC-03, FR-BIND-001, FR-BIND-002, FR-BIND-003

### T4.4 Enforce the baseline luminance ceiling so every non-glow surface stays below it

- Verifies: Run `node scripts/check-baseline-luminance.mjs`, which enumerates every costume surface token, computes WCAG relative luminance, and exits non-zero if any token exceeds `costume.baseline.luminance-ceiling` (design.md §3.2 invariant); then run `npm test -- src/costume/__tests__/baseline-ceiling.test.ts` asserting the computed luminance of every non-glow surface in a rendered candlelit view is <= the ceiling and the single glow owner exceeds it.
- Traces to: AC-01, FR-A11Y-004

### T4.5 Prove the costume changes nothing else: snapshot layout geometry, data store, and workflow behavior before and after applying candlelit mode

- Verifies: Run `node scripts/snapshot-layout.mjs --diff` capturing getBoundingClientRect (and scroll position) of every group-3 view in daylight mode, then activate candlelit mode and diff — exit 0 only on an empty diff (AC-04); then run the group-3 workflow suite unchanged in candlelit mode (`npm run test:e2e -- --mode candlelit`) and assert the same pass/fail set as daylight, and that after deactivate() no costume class, variable, or transition remains in the DOM (FR-REV-004). (The canonical gated AC-04 audit that runs every check in one gate is the gated visual-audit entry point in group 6; this check is its candlelit-geometry subset.)
- Traces to: AC-04, FR-REV-004

### T4.6 Add the ambient fog layer and candle flicker animation, both behind registered data drivers

- Verifies: Run `npm test -- src/costume/__tests__/effect-register.test.ts` and confirm no register entry exists for fog or flicker, so the render-time-gate test in this group already proves neither effect renders; if this task is ever implemented, the same test inverted (entry added -> fog opacity interpolates within costume.fog.opacity.min/max driven by the registered field) must pass, and flicker must disable under prefers-reduced-motion (FR-A11Y-005) with its looping luminance variance confined to the glow owner within +/-10% (FR-MOTION-002). While this task stays unimplemented, this plan reads FR-MOTION-002 as vacuously satisfied because no looping ambient animation ships — with no looping animation instance, the requirement's condition has nothing to violate. That reading rests on FR-MOTION-002's wording in requirements.md, so it must be re-checked against that wording at sign-off; record the decision and its basis in `docs/decisions.md` (the decision log created by this task), alongside the §10 open questions that keep the effect unregistered.
- Traces to: AC-03, FR-BIND-002
- OPTIONAL: Purely decorative and currently blocked by design.md §10 open question 1: fog has no confirmed data field (the candidate 'session focus depth' is not exposed in the app state store) and candle flicker has no data field at all — pure decoration, which constraint C2/FR-BIND-002 forbid from rendering. It graduates to core when a real field (e.g. sessionFocusDepth) is added to the state store and registered per FR-BIND-001; FR-A11Y-005 would also have to disable flicker under prefers-reduced-motion. Why this task exists: it is a placeholder that gives the §10 undecided effects an owner; its passing condition is intentionally negative (proof the effect does not render) until the graduation condition is met.

### T4.7 Add glow-following shadows and any particle (ember) effects, both behind registered data drivers

- Verifies: Run `npm test -- src/costume/__tests__/effect-register.test.ts` and confirm no register entries exist for shadow-follow or particles, so the render-time-gate test in this group proves neither renders; if implemented later, a test must assert the shadow direction/length reads costume.shadow.direction/length only while its registered driver is active and that no particle work runs while the user is mid-interaction (FR-MOTION-003).
- Traces to: AC-03, FR-BIND-002
- OPTIONAL: Purely decorative and undecided: design.md §10 open question 2 leaves shadow direction static-vs-glow-following open, with the candidate driver (glow-owner screen position) not exposed as a data field, and no data field exists for particle embers at all — both would violate constraint C2 (AC-03/FR-BIND-002) if rendered now. Shadow-follow graduates to core if glow-owner screen position becomes a real state field and FR-MOTION-003 layout-thrash risk is resolved; particles graduate only when a registered data value drives their emission. As with the fog/flicker placeholder, this task exists to own the §10 undecided effects, and its passing condition is intentionally negative until a graduation condition is met.

## Group 5: Add a toggle between daylight and candlelit

This group wires the already-delivered CostumeProvider activate()/deactivate() mechanism (delivered and tested byte-identical by the provider task in group 1) into a user-facing daylight <-> candlelit toggle — this group's mode-toggle task is thin glue over that API, not a re-implementation of the snapshot-and-restore swap — plus the preference bootstrap, persistence, lossless-switch guarantees, independent off-switch, and the two cross-mode quality gates (contrast and effect registration) that make the toggle trustworthy.

### T5.1 Implement the mode-toggle control as thin glue over the group-1 CostumeProvider API

- Verifies: Unit test that renders the toggle with provider.activate/deactivate stubbed: one click toward candlelit asserts exactly one activate() call and zero direct CSSOM/token writes; a second click asserts exactly one deactivate() call. Paired boundary check (design.md §4.2/§2): the toggle module's import graph contains no tokens/costume import and no style mutation — enforced by the same lint rule as FR-REV-001 (`npm run lint:boundary` delivered in group 1). The snapshot-and-restore mechanism itself is NOT re-tested here; the group-1 provider task already delivers and asserts byte-identical restore.
- Traces to: FR-MODE-001, FR-MODE-006, AC-04

### T5.2 Resolve the initial mode at boot from preference, then media query, then daylight default

- Verifies: Table-driven unit test over mocked localStorage and window.matchMedia('prefers-color-scheme') with cases {preference=candlelit, daylight, absent} x {media=dark, light, no-preference}: assert the resolver returns candlelit only when the explicit preference says so or (no preference and media=dark), otherwise daylight; assert activate() is invoked exactly once in candlelit branches and never in daylight branches.
- Traces to: FR-MODE-003

### T5.3 Persist an explicitly chosen mode across sessions without persisting inferred modes

- Verifies: Session-simulation test: toggle to candlelit, destroy and recreate the provider against the same storage, assert the restored mode is candlelit; then a boot that resolved via media query only (no explicit choice) asserts no preference key was ever written, so inferred modes do not become sticky.
- Traces to: FR-MODE-004

### T5.4 Preserve scroll, focus, selection, and undo history across the sub-400ms mode transition

- Verifies: Integration test: set scrollY, focus an input, make a text selection, push undo entries; trigger the toggle and wait for the root transitionend; assert scrollY, document.activeElement, selection range, and the undo stack are byte-identical before/after; additionally measure wall time from the toggle click to transitionend over 10 runs and assert the max is <= 400 ms. (The full gated AC-04 audit including the toggle-removes-all-candlelight-tokens behaviour is owned by the gated visual-audit entry point in group 6.)
- Traces to: FR-MODE-002, FR-MODE-006, AC-04

### T5.5 Add the independent costume off-switch (config flag) that yields the full daylight interface

- Verifies: Two-branch build check: with the flag off, assert the built bundle contains no costume package entry (import-trace grep on the bundle manifest) and the root element's resolved variables equal the daylight defaults with no costume tokens ever applied, and the app's daylight test suite passes green; with the flag on, re-run this group's mode-toggle test and assert it still switches. Relationship to earlier work: the flag itself is delivered and documented by the costume-disable switch task in group 1, so this task does not re-deliver it — it re-verifies the flag at the runtime level (root variables and daylight suite) from the toggle's perspective.
- Traces to: FR-MODE-005, FR-REV-003, NFR-03

### T5.6 Enforce the contrast floor in both modes against the effective background, glow halo included

- Verifies: Automated contrast script over the declared token pairs (design.md §3.3): recompute every pair's ratio in daylight and candlelit and assert >= 4.5:1 for body text and >= 3:1 for the large-text tier (>= 24px, or >= 18.66px bold) with zero exceptions; then, with the primary glow active on the glow-bearing surface, recompute contrast against the effective background — surface blended with the halo contribution per FR-A11Y-003, which this task traces and which halos must never push below threshold — and assert the same floors still hold.
- Traces to: FR-A11Y-001, FR-A11Y-002, FR-A11Y-003, AC-05

### T5.7 Verify the Effect Register gate holds across the mode toggle — no unmapped effect ever renders

- Verifies: Primary automated check per the AC-03 acceptance test (requirements.md §11): in a test build, delete one register entry (e.g. fog) and assert the effect is absent from rendered output after toggling into candlelit; restore the entry and assert it renders. Secondary note only: a manual visual pass may be done for theatrical confirmation of the surviving effects, but the register-gate test above is the passing condition — visual inspection alone never satisfies this task.
- Traces to: FR-BIND-001, FR-BIND-002, AC-03

## Group 6: Visual-audit script and lint gate: the automated checks the entry is judged by (one-glow matrix, Effect Register gate, contrast in both modes, costume/ import boundary)

This group delivers the automated verdict layer NFR-04 promises: the state-matrix harness that feeds all three audits, the one-glow, effect-register-gate, and contrast audits that turn binding AC-01/AC-03/AC-05 into failing builds, the boundary lint plus single-gate wiring that makes the whole suite a pre-merge condition, the frame-budget profiling that backs NFR-01/NFR-02, and the judge-facing demo path (NFR-05) and usability protocol (NFR-06) that the entry's stated purpose requires. It is the canonical owner of the gated AC-04 audit; the earlier per-group reversibility checks (the daylight-only build, the daylight-completeness build, the layout snapshot diff, and the transition-preservation test) run subsets of its checks earlier in the build.

### T6.1 Build the shared visual-audit harness and the scripted UI-state matrix fixture for the candlelit build

- Verifies: Run `npm run audit:visual -- --dry-run --matrix` and confirm stdout lists all five matrix states (idle, focused, alert-active, mid-drag, mode-switched) with a PASS/FAIL placeholder row each, and exits 0; this fixture is the input every subsequent audit consumes, per requirements.md §11 AC-01's matrix definition.
- Traces to: AC-01, NFR-04

### T6.2 Implement the glow-budget audit: for every state in the shared matrix, assert at most one element holds the primary glow

- Verifies: Run `npm run audit:glow-budget` on the candlelit build; it must exit 0 when the matrix yields exactly 0 or 1 `[data-glow="active"]` elements per state (the DOM-level duplicate of the selector-level invariant check in group 2), and it must exit non-zero with the offending state and element count in the output — verify the failure path by temporarily forcing a second element to `data-glow="active"` and confirming the script reports that state as a violation (design.md §7). The audit also measures the <=200 ms glow-transfer and luminance-return-to-baseline budget that the reassignment task in group 2 deliberately defers to this task.
- Traces to: AC-01, NFR-04

### T6.3 Implement the Effect Register gate audit: enumerate every effect instance in the render tree and assert each resolves to a register entry

- Verifies: Run `npm run audit:effect-register` and confirm it exits 0 with a list of every effect instance (glow, fog, shadow, particle) mapped to its effectId and source; then run the built-in negative case `npm run audit:effect-register -- --mutate=drop-mapping` (or the documented equivalent that deletes one register entry in a test build) and confirm it exits non-zero and reports the unmapped effect as absent from the rendered output — the render-time-gate behaviour required by requirements.md §11 AC-03 and design.md §5.3.
- Traces to: AC-03, NFR-04

### T6.4 Implement the contrast audit over the closed token pairs, with a large-text tier and an increased-contrast override

- Verifies: Run `npm run audit:contrast` and confirm it recomputes every declared pair and exits 0 with per-pair ratios printed for candlelit and daylight, applying the tiered floors — >= 4.5:1 for body text and >= 3:1 for the large-text tier (text >= 24px, or >= 18.66px bold, per FR-A11Y-002), with contrast measured against the effective background including glow halo; run `npm run audit:contrast -- --prefers-contrast=more` and confirm the 7:1 floor is applied and passes; verify the failure path by lowering one pair's foreground luminance in a scratch token file and confirming the audit exits non-zero naming that pair and its computed ratio (per design.md §3.3, the pair closure makes this enumeration finite and exhaustive — an appeal to that section: if its pair list is incomplete, this audit's exhaustiveness claim fails with it).
- Traces to: AC-05, FR-A11Y-002, FR-A11Y-006, NFR-04

### T6.5 Enforce the import-boundary and color-literal rules as a pre-merge lint condition

- Verifies: Run `npm run lint` (the project's configured lint entry, which wires in the single `npm run lint:boundary` configuration delivered by the boundary-lint task in group 1) and confirm the import-boundary and color-literal rules fire with zero violations on the committed tree; verify the rules actually catch violations by adding a temporary `import ... from 'costume/tokens'` line to a core file and a hard-coded hex color to another, re-running `npm run lint`, and confirming both are reported by rule id and line number before reverting the scratch edits (design.md §7 specifies this static lint as the FR-REV-001 hook).
- Traces to: NFR-04, FR-REV-001

### T6.6 Wire all audit checks into one gated visual-audit entry point that fails the build on any non-zero sub-check

- Verifies: Run the single gate entry point (e.g. `npm run audit:visual`) on a clean checkout and confirm it runs this group's glow-budget, register-gate, contrast, and lint audits in sequence and exits 0 with a per-check summary; then seed a single failure (for example the scratch drop-mapping or low-contrast token produced by those audits) and confirm the same command exits non-zero and names the failing check, so the suite cannot pass while any binding criterion is violated. This task is the canonical owner of the gated AC-04 audit; the earlier per-group reversibility checks (daylight-only build, daylight-completeness build, layout snapshot diff, transition-preservation test) are its subsets and must not re-derive its verdict.
- Traces to: AC-01, AC-03, AC-04, AC-05, NFR-04

### T6.7 Add frame-budget profiling for glow and atmosphere animation (NFR-01/NFR-02)

- Verifies: Run `npm run audit:frame-budget` against the candlelit build: it drives the shared matrix-fixture states from this group's harness task while sampling PerformanceObserver long-animation-frame / paint timings, asserts a 30 FPS repaint floor (NFR-01) across every sampled state, and asserts the atmosphere layer (glow shim plus any registered ambient effect) stays within its <= 8 ms/frame budget (NFR-02); verify the failure path by temporarily seeding a style-recalculating animation that exceeds the budget and confirming the script exits non-zero naming the offending state and frame cost.
- Traces to: NFR-01, NFR-02, NFR-04

### T6.8 Deliver the live demo path script: daylight to costume applied to task in candlelit to costume removed (NFR-05)

- Verifies: Run `npm run demo:path` (created by this task) end to end in a real browser session: it boots the app in daylight, applies the candlelit costume via the mode toggle from group 5, completes one full workflow task in candlelit mode (browse a step, edit it, receive an alert), then removes the costume and asserts the app returns to daylight with scroll/selection/undo intact and no costume residue in the DOM; the script exits 0 only if every stage completed in order, and prints a stage-by-stage transcript suitable for the contest-judge walkthrough behind US-10/US-11.
- Traces to: NFR-05, FR-MODE-001, FR-MODE-002, AC-04

### T6.9 Run the >=5-user usability check for the candlelit mode and write the honest-results report (NFR-06)

- Verifies: Execute the usability protocol this task specifies (there is no pre-existing protocol document): at least 5 participants, each individually seated at the running app, first completing a 2-minute unsupervised exploration, then performing the demo-path stages — boot in daylight, switch to candlelit, complete one workflow task in candlelit, switch back — while an observer records per-stage task success (yes/no), time-on-task, and any spontaneous negative comment; finish with a single standardized satisfaction prompt, a 5-point Likert item ("Overall, using the candlelit mode was comfortable": 1 strongly disagree – 5 strongly agree) read aloud verbatim. Then write a report to `docs/usability-report.md` recording every result verbatim — including failures, negative comments, and individual Likert scores, unedited and unparaphrased — plus the participant count and the protocol used; the task passes when the report exists, covers >= 5 participants, and honestly states whichever outcome the data shows. A failing or mixed result does not block this task; hiding or paraphrasing away a negative result does.
- Traces to: NFR-06
