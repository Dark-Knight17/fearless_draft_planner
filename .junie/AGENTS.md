# Fearless Draft Planner: agent guidelines

## What this is
Frontend-only React + TypeScript + Vite app. A League of Legends coach plans a best-of-1/3/5 series under Fearless Draft rules. No backend.

## Domain rules (do not guess)
- After each game, every champion PICKED by either team is locked for all later games in that series, for both teams.
- Bans are per-game and never create locks.
- Each game has 5 picks per side. No champion is picked twice in one game.
- A series ends when a team reaches the wins needed (Bo1: 1, Bo3: 2, Bo5: 3).

## Data licence
- A licensed dataset lives in a sibling folder outside this project. Read it (read-only) only when a task explicitly asks.
- Never copy any of its files or contents into this project, in any form (samples, extracts, caches). Tests and fixtures use invented data only.
- Champion IDs are Riot Data Dragon keys. The champion list and icons come from Data Dragon, never from the dataset.
- Imported data may show team names and champion picks only. No player names, team logos or photos. Team names and picks from the dataset must never appear in code, tests, comments, README or committed files. The one exception is src/ui/demoScenario.ts, which may use public Data Dragon champion ids in an invented scenario that was not copied from any real series.

## How to work
- Only edit files inside this project folder.
- For non-trivial tasks, show a short plan and wait for approval.
- Ask before adding any dependency. No backend, state library, UI kit or router without asking.

## Code
- src/engine holds the rules as pure functions with immutable state. It imports nothing from src/data or src/ui and uses no React or browser APIs. src/data loads and parses files. src/ui is React.
- Expected failures (such as an illegal pick) return a typed result. Exceptions are for programmer errors only.
- Do the simplest thing that works and build only what the current task needs. Extract shared code only on the third repetition, and only when the copies encode the same rule.
- Named exports only, except where Vite's template requires a default. Tests sit beside the code as name.test.ts.
- Before every commit: make sure npm run build and npm run lint pass, and npm test once tests exist.
- Styling uses Tailwind CSS utility classes. No component libraries or CSS-in-JS.
- UI wording: Pick, Ban, Locked and Pool. Roles are Top, Jungle, Mid, Bot and Support. Priority levels are High Prio, Semi Prio and Fearless Prio; never call them "tiers".
- Token vocabulary: for radius, type, shadow, easing, duration and breakpoints, use only the M3-named Tailwind classes (rounded-small, text-body-large, shadow-level-1, ease-standard, duration-short2, medium:). Never use Tailwind's raw equivalents (rounded-lg, text-sm, shadow-md, duration-200, md:). Spacing, sizing and everything else use Tailwind's default scale. Do not define M3 spacing tokens.
- Colour vocabulary: use only M3 role classes (bg-surface-container-high, text-on-surface-variant, bg-team1-container, and so on). Never use Tailwind's raw palette (slate, emerald, amber...) or hex values in components. Roles change with the theme, so never write dark: or light: variants.
- Boundaries that must be noticed (empty versus filled slot, selected cell, focus) use the outline role or an icon and label. Surface tone steps and outline-variant are too faint to carry meaning alone.
- Team identity is never shown by colour alone: pair the team colour with the team name or a "1" or "2" marker.
- Restyling a component: first read its Material 3 spec page (Overview and Specs) in the browser tool. Put the values you will use in the plan, each labelled VERIFIED, INFERRED or UNSURE. Never invent a value. Use only token classes (colour roles, type, shape, shadow, easing, duration, state-layer and focus-ring utilities). Keep the component's behaviour and accessibility semantics unchanged. In the report, list every deviation from the spec and why.
- Icons: use only the Icon component (src/ui/Icon.tsx), which renders inline Material Symbols SVGs (Outlined style, weight 400, 24px source) in currentColor. No other icon source, no icon font, no emoji or text characters as icons. Icons are decorative (aria-hidden) unless they carry meaning on their own, in which case they get an accessible label.
- The app is dark theme only. Do not add light-theme styles, theme toggles or dark:/light: variants. All colours come from the M3 roles defined in src/theme/dark.css.
- src/ui/tokenVocabulary.test.ts enforces the colour and token vocabulary on every source file. Never loosen its patterns or add exceptions without asking me first.
- Layout works from 360px wide with no horizontal page scroll. Never hide overflow on html or body to mask a problem. Wide content wraps, or scrolls inside its own container only where it is genuinely tabular. Whenever an element shows visible text, its accessible name must contain that exact text.
- Click handlers: Button, IconButton and ExtendedFab call onClick() with no arguments, never the DOM event. A handler that needs a parameter is wrapped in an arrow function at the call site, for example onClick={() => undoLastGame()}. Never pass a function with optional parameters directly as onClick.
- Exception: while a modal dialog or sheet is open, the page behind may be scroll-locked (overflow hidden on html, scroll position restored on close). Hiding overflow to mask a layout problem is still never allowed.

## Git
- Atomic commits: one logical change each, passing build, lint and tests on its own, with its tests included. Commit after each planned step, not once at the end.
- Imperative messages, such as "Add Fearless lockout calculation".
- Never push or rewrite history. I review and push manually.