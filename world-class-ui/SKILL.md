---
name: world-class-ui
description: The quality bar for designing and reviewing web app screens, built from Apple's current Human Interface Guidelines (including the 2025 Liquid Glass design language), Linear's and Stripe's published design work, Vercel's Web Interface Guidelines and WCAG 2.2 AA. Covers the numbers (targets, type, contrast, radii, timing), light, dark, contrast and motion modes and their CSS hooks, navigation, loading, empty, error and form patterns, UI copy, and a 40-point review checklist. Load before designing a screen or prototype, before extending a design system, and when reviewing UI for quality. Use with the project's own design system, not instead of it.
---

# World-class UI

A screen is world class when nobody notices the design, everything they need is where they look, it answers before they wait, and it works the same in light, dark, on a phone and with a keyboard. This skill is the bar we hold screens to. It was researched in December 2026; the sources, with every number, are in `references/research-2026-12.md`.

## How to use it

1. **Start from the project's design system.** Never invent a new look. Make what exists meet this bar. If the system lacks a token or component, add it there first, then use it.
2. **Design every state:** loading, error, empty, filtered to nothing, a little data, a lot of data, very long text.
3. **Check light and dark, phone and desktop,** and run the checklist at the end before anyone else sees it.
4. **Write the copy with the `plain-voice` skill.**

## What to learn from whom

- **Apple** for principles, the numbers, modes and accessibility. Apple's eight current principles are Purpose, Agency, Responsibility, Familiarity, Flexibility, Simplicity, Craft and Delight. The old "clarity, deference, depth" is retired.
- **Linear** for the app shell. Navigation recedes so the work leads. It keeps information dense without crowding, uses fewer and smaller icons and softer dividers, and puts a command menu on Cmd+K that reaches everything. Its themes are generated in LCH from three inputs: base colour, accent colour and contrast.
- **Stripe** for dashboards, data, money and status. Its colour scale is built in a perceptual space so contrast is predictable, and its Dashboard patterns publish exact numbers for loading, empty states, toasts and charts.
- **Vercel's Web Interface Guidelines** as the line-by-line web checklist: forms, focus, motion, URLs and optimistic updates.

## Apple's 2025 design language, translated for the web

Liquid Glass puts controls and navigation on a floating layer above the content. Copy the structure, not the effect:
- Translucency only on the top bar, the bottom tab bar, menus and popovers. Never on cards, tables or editors. Never glass on glass.
- Every translucent surface has a solid fallback, shown by default. Safari cannot report Reduce Transparency to a web page.
- Hierarchy comes from layout and grouping, not decoration. Colour lives in the content and the one primary action, not in the chrome.
- Replace hard dividers under sticky bars with a soft fade where content scrolls under them.

## The numbers

| Thing | Rule |
| --- | --- |
| Touch target | 44 x 44 px on phones (Apple). Pointer target at least 24 x 24 px on desktop (WCAG 2.5.8) |
| Space between controls | About 12 px around bordered controls, about 24 px around unbordered ones (Apple) |
| Text on phones | Body 16 px or larger. Inputs 16 px or larger, or iOS zooms on focus |
| Text on desktop | Dense app UI can use 13 to 14 px body (Apple's macOS default is 13 pt). Nothing under 11 px. Never Ultralight, Thin or Light weights |
| Type scale reference | Apple iOS: 34/41, 28/34, 22/28, 20/25, 17/22 body, 16/21, 15/20, 13/18, 12/16, 11/13 (size/line height) |
| Text resize | Everything still works at 200% zoom and at 320 px wide with no sideways scroll |
| Contrast | Text 4.5:1, large text (24 px, or 18.5 px bold) 3:1, borders, focus rings and icons 3:1. Aim for 7:1 on small text in dark mode. Never round: 4.49 fails |
| Corners | Inner radius = outer radius minus the padding between them. Capsules for standalone actions in a row, rounded rectangles in stacks and dense desktop UI |
| Loading | Show a loader only after 150 to 300 ms, keep it at least 300 ms once shown, and show it at once for known-slow work |
| Saves | Mutations finish under 500 ms at p75, or update optimistically |
| Toasts | 30 characters or fewer, and only to confirm the person's own action |
| Charts | Fixed height (Stripe: 180 px in cards, 320 px featured) across loading, empty, error and loaded; at most three per row |

Apple publishes no numeric layout margins, 8 pt grid or corner radii. Do not quote them as Apple's. A 4 or 8 px spacing grid is a fine convention, but say it is ours.

## Modes

| Mode | Web hook | What changes |
| --- | --- | --- |
| Light and dark | `prefers-color-scheme`, plus `color-scheme` on `html` | Follow the system by default. Dark is dimmer surfaces and brighter text, not an inversion. Raised surfaces (menus, sheets) get lighter in dark mode |
| Increase Contrast | `prefers-contrast: more` (and `forced-colors: active`) | Secondary text takes the primary colour, surfaces gain visible borders, translucency goes solid |
| Reduce Motion | `prefers-reduced-motion: reduce` | Slides, zooms and parallax become fades or nothing |
| Reduce Transparency | `prefers-reduced-transparency` (Chrome and Edge only) | Solid surfaces. Since Safari can't report it, solid is the default anyway |
| Larger text | Sizes in `rem` | Layout reflows. Fewer columns at large sizes |

Every colour role needs a light, a dark and a high-contrast value. Generate them in a perceptual space (OKLCH or LCH) so equal lightness looks equal across hues. Name colours by role (surface, raised, text, muted text, border, accent, danger), never by value.

## Patterns

**Navigation.** On phones, a bottom tab bar with at most five labelled tabs. Tabs are for navigation, never actions. On desktop, a sidebar with at most two levels, which people can collapse. Never hide or disable a tab: explain the empty section instead. Add a Cmd+K command menu that reaches every page and common action, and make `?` show the shortcuts.

**State in the URL.** Filters, sorts, tabs and the open item live in the URL, so refresh, share and Back all work. Navigation uses real links, so Cmd-click works.

**Speed.** Update the screen at once and reconcile after. On failure, roll back and offer Retry. Load each section on its own and keep navigation visible while content loads. Skeletons match the final layout exactly, so nothing jumps.

**States.** Render in this order: loading, error (with Retry), empty, content. Error and empty look different.

**Empty states.** A short title ending in a period ("No posts scheduled yet."), one line under 14 words saying when data will appear, and an action whose label mirrors the title ("Schedule a post"). A filter that matches nothing says so and offers Clear filters.

**Feedback.** Status sits next to the thing it describes. Toasts confirm the person's own action, and banners sit above the content they concern when action is needed. Alerts are only for something critical and actionable. Reversible actions get an Undo toast, not a confirm dialog. Irreversible ones get a confirm dialog.

**Buttons.** At most one primary button per view, and a destructive action is never the primary. Every control has rest, hover, pressed, focus, busy and disabled states. Hover, pressed and focus have more contrast than rest. Busy buttons keep their label and block a double submit.

**Modals and sheets.** Only for short, single tasks. Never stacked. They close on Escape, and ask before throwing away typed work. On phones, compose screens are full-height sheets with Cancel at top left and the action at top right.

**Forms.** Visible labels always. Keep submit enabled until clicked, then show busy. Errors sit next to the field and say how to fix it ("Use at least 8 characters"), and focus moves to the first error. Use the right `type`, `inputmode` and `autocomplete`. Never block paste or zoom.

**Motion.** Purposeful, short, and interruptible. Animate only `transform` and `opacity`, never `transition: all`. No motion on actions people repeat all day. Motion never carries information alone.

**Data.** Tabular figures for numbers people compare. Dates, numbers and currency in the viewer's locale. The headline number sits above its chart, and the chart type answers the question: a line for trend, bars for comparison, a meter for breakdown.

**Copy.** Buttons start with a verb ("Connect account"). One capitalisation style (sentence case) everywhere. No "Click here", no "Oops", no blame. Say "Unable to load posts", not "We're having trouble". Possessives sparingly. "Tap" on touch, "click" with a pointer.

## Review checklist

Run this before a design is shown and before a screen ships. A "no" is fixed or written down with a reason.

1. Built from the project's design system, with new pieces added to the system first.
2. Every state designed: loading, error, empty, filtered empty, sparse, dense, long text.
3. Checked at 1440, 1024, 768 and 390 wide, with nothing scrolling sideways at 320.
4. Light and dark both checked, following the system by default.
5. Contrast: text 4.5:1, large text 3:1, borders, focus and icons 3:1, in both themes.
6. Targets: 44 px on touch, 24 px minimum with a pointer.
7. Visible focus on everything, never hidden under sticky bars (`scroll-padding`).
8. The whole flow works by keyboard alone. Cmd+K and `?` work where the app has them.
9. Reduced motion and increased contrast both respected.
10. Translucency only on floating navigation, with a solid fallback.
11. One primary action per view. Destructive actions are never primary.
12. Inner radii are concentric with their containers.
13. State is in the URL, and links are real links.
14. Optimistic where safe, with rollback and Retry.
15. Loader delay and minimum time respected. Skeletons match the layout.
16. Empty states follow the title, line and action rule.
17. Toasts are under 30 characters. Banners are used where action is needed.
18. Forms: labels, inline errors, focus to the first error, the right input types.
19. Numbers are tabular and locale-aware.
20. Copy passes the `plain-voice` checklist.

## Traps

- Quoting "Apple's 16 pt margins" or "Apple's 8 pt grid". Neither is in Apple's guidelines.
- Frosted glass everywhere because it looks modern. Apple restricts it to the navigation layer, and Linear skipped refraction because it hurts dense interfaces.
- A greyed-out submit button with no reason. Keep it clickable, then show what is missing.
- A spinner the moment a request starts. A sub-200 ms flash reads as flicker.
- Dark mode made by inverting light colours. Build both from the same roles, in a perceptual colour space.
