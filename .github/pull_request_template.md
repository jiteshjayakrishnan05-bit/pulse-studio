## What

<!-- One or two sentences. The PR title must reference the FR ID, for example: feat(FR-04): add low-shelf filter -->

## Why

<!-- The requirement or problem this solves. -->

## How to test

1. 
2. 
3. 

## Screenshots

<!-- Attach screenshots or a short recording of the change. -->

## AI assistance

<!-- Note significant AI help, for example: "Used an assistant to draft the BPM autocorrelation; rewrote and tested it myself." Write "None" if none. -->

## Checklist (PRD section 7.2 and Appendix A)

**Architecture**
- [ ] State is changed only through `dispatch()`; no component writes to the store directly
- [ ] Each module has one job; no file over about 300 lines without a reason
- [ ] Public functions and component APIs have JSDoc with parameter and return types

**Performance**
- [ ] No layout reads (`offsetWidth`, `getBoundingClientRect`) inside animation loops
- [ ] No new objects or arrays created per frame in the visualiser
- [ ] Heavy work (decode, peaks, BPM, OPFS writes) happens in a Worker; data is transferred, not copied
- [ ] `pointermove` and `input` handlers are throttled to rAF

**Memory**
- [ ] Every `connectedCallback` addition has a matching cleanup via `AbortController` in `disconnectedCallback`
- [ ] Object URLs are revoked; finished `AudioBufferSourceNode`s are disconnected

**CSS**
- [ ] New styles live in the correct `@layer`; components use semantic tokens only
- [ ] Components use `@container`; `@media` is only for page-level layout and user preferences

**Accessibility**
- [ ] New controls are keyboard-reachable and operable; focus order matches visual order
- [ ] Custom sliders have correct ARIA values and readable `aria-valuetext`
- [ ] Status changes are announced; nothing important is communicated by colour alone

**Errors and security**
- [ ] Every `await` that can fail is handled with a user-facing message
- [ ] No `innerHTML` with user input; no inline scripts; CSP still passes
- [ ] The Network panel shows no requests carrying prompts, transcripts or audio

**Definition of done**
- [ ] Acceptance criteria in PRD section 3.1 pass, and a reviewer can reproduce them in under 2 minutes
- [ ] Unit tests added or updated; one Playwright smoke test per P0 journey
- [ ] Keyboard and axe checks pass for the changed area
- [ ] No new long tasks; bundle stays within budget
- [ ] README or ADR updated if behaviour or architecture changed
