# Design research for a web SaaS design guide

Researched 3 December 2026. Target: a social media management web app used in desktop and phone browsers.

How to read this file:
- Every number or rule is followed by its source URL.
- "confirmed (opened page)" means the page was opened and the text read.
- "from search snippet only" means the claim came from a search result summary and the page itself was not read.
- "our inference" marks a conclusion we drew that no source states directly.

Apple HIG pages were read through Apple's JSON feed for the same page (for example `developer.apple.com/tutorials/data/design/human-interface-guidelines/typography.json`), because the HTML page renders with JavaScript. The URLs below are the public page addresses. w3.org timed out from this network, so the WCAG text was read from W3C's own editor's draft mirror on w3c.github.io (dated 16 November 2026). Treat those as "confirmed (opened page)" for wording. The normative text matches the published WCAG 2.2 Recommendation, but that match is our inference: we did not open w3.org itself.


## Part 1: Apple Human Interface Guidelines (current)

### 1.1 What changed and when

- The HIG reintroduced a "Design principles" page on 8 June 2026 (WWDC26), alongside a "Principles of great design" video. https://developer.apple.com/design/whats-new/ (confirmed (opened page))
- Liquid Glass arrived on 9 June 2025 across iOS 26, iPadOS 26, macOS Tahoe 26, watchOS 26 and tvOS 26. Apple's press release calls it a translucent material that "behaves like glass in the real world", takes its colour from surrounding content and adapts between light and dark. https://www.apple.com/newsroom/2025/06/apple-introduces-a-delightful-and-elegant-new-software-design/ (confirmed (opened page))
- Later updates for Liquid Glass: Materials and Motion (9 Sep 2025), Color, Buttons, Toolbars, Tab bars (16 Dec 2025), Sheets button placement (24 Mar 2026), Sidebars, Tab bars, Scroll views (8 Jun 2026), Layout "updated to reflect current best practices" (9 Sep 2026). https://developer.apple.com/design/whats-new/ (confirmed (opened page))
- The 2026 cycle (iOS 27) added iPhone Duo (a folding iPhone) guidance and touch input on Mac. It did not replace Liquid Glass. https://developer.apple.com/design/whats-new/ (confirmed (opened page))

### 1.2 Core principles (current HIG)

The HIG lists eight principles. https://developer.apple.com/design/human-interface-guidelines/design-principles (confirmed (opened page))

| Principle | One-line rule (Apple's wording) |
|-|-|
| Purpose | Make something meaningful. Identify what matters most and make those things great. |
| Agency | Let people do things their own way. Keep them informed and make it easy to recover from mistakes. |
| Responsibility | Act in people's best interest. Prioritise safety and privacy; be transparent about what the product does. |
| Familiarity | Build on what people know. Use established patterns and apply them consistently. |
| Flexibility | Adapt to diverse contexts and needs. Support as many devices, interaction types and perspectives as possible. |
| Simplicity | Be clear and direct. Every element earns its place. |
| Craft | Care about every detail. |
| Delight | Make it human. Aim for the right emotions. |

Note: the older "clarity, deference, depth" trio does not appear on the current HIG home page. https://developer.apple.com/design/human-interface-guidelines/ (confirmed (opened page))

### 1.3 Liquid Glass: what it changes

All confirmed (opened page) unless marked.

- Two layers. Liquid Glass "forms a distinct functional layer for controls and navigation elements, like tab bars and sidebars, that floats above the content layer." https://developer.apple.com/design/human-interface-guidelines/materials
- "Don't use Liquid Glass in the content layer." Use standard materials for content such as app backgrounds. Exception: sliders and toggles take on glass only while being dragged. https://developer.apple.com/design/human-interface-guidelines/materials
- "Use Liquid Glass effects sparingly." Limit to the most important functional elements. https://developer.apple.com/design/human-interface-guidelines/materials
- Two variants. Regular blurs and adjusts luminosity for legibility and suits text-heavy parts (alerts, sidebars, popovers). Clear is highly translucent and only for components over photos and video. https://developer.apple.com/design/human-interface-guidelines/materials
- Clear glass over bright content: "consider adding a dark dimming layer of 35% opacity." https://developer.apple.com/design/human-interface-guidelines/materials
- "Always avoid glass on glass." Elements on top of glass use fills, transparency and vibrancy, not a second glass layer. Regular and clear "should never be mixed." https://developer.apple.com/videos/play/wwdc2025/219/
- Tint only primary actions: "Tinting should only be used to bring emphasis to primary elements and actions." "If you want to imbue color into your app, do it in the content layer instead." https://developer.apple.com/videos/play/wwdc2025/219/
- Hierarchy comes from layout, not decoration: "Instead of relying on decoration, hierarchy should be expressed through layout and grouping." https://developer.apple.com/videos/play/wwdc2025/356/
- Instead of a solid or semi-opaque bar background, use a scroll edge effect (a blur at the edge where content scrolls under a bar). Extend full-bleed backgrounds under sidebars, toolbars and tab bars. https://developer.apple.com/design/human-interface-guidelines/layout
- Scroll edge effects: two styles, soft (default on iOS and iPadOS) and hard (mostly macOS). "Apply one scroll edge effect per view." They "replace hard dividers with subtle blur." https://developer.apple.com/videos/play/wwdc2025/356/
- Tab bars float above content and shrink as people scroll down, expanding on scroll up. https://developer.apple.com/documentation/TechnologyOverviews/adopting-liquid-glass
- Action sheets now spring from the control that opened them, not from the bottom edge. https://developer.apple.com/documentation/TechnologyOverviews/adopting-liquid-glass
- Typography is "now bolder and left-aligned to improve readability in key moments like alerts and onboarding." https://developer.apple.com/videos/play/wwdc2025/356/
- Even a single-appearance app should define light and dark colours "to support Liquid Glass adaptivity." https://developer.apple.com/design/human-interface-guidelines/color

What this means for a web product (our inference, no Apple page covers the web):
- Copy the structure, not the effect. A floating, translucent navigation layer over content is the idea; frosted CSS everywhere is not.
- Keep glass-like translucency to at most the top bar, bottom tab bar and popovers, never on cards, tables or the post composer.
- Always ship a solid fallback surface. Safari does not support `prefers-reduced-transparency` (see 1.6), so Apple users with Reduce Transparency on cannot be detected from the web.
- Colour belongs in content and in the one primary button, not in the chrome.

### 1.4 The numbers

#### Hit targets

| Platform | Default control size | Minimum control size |
|-|-|-|
| iOS, iPadOS | 44x44 pt | 28x28 pt |
| macOS | 28x28 pt | 20x20 pt |
| visionOS | 60x60 pt | 28x28 pt |
| watchOS | 44x44 pt | 28x28 pt |
| tvOS | 66x66 pt | 56x56 pt |

Source: https://developer.apple.com/design/human-interface-guidelines/accessibility (confirmed (opened page))

- "A button needs a hit region of at least 44x44 pt (in visionOS, 60x60 pt)." https://developer.apple.com/design/human-interface-guidelines/buttons (confirmed (opened page))
- Spacing between controls: "about 12 points of padding around elements that include a bezel" and "about 24 points of padding" around elements without a bezel. https://developer.apple.com/design/human-interface-guidelines/accessibility (confirmed (opened page))
- Web translation: 1 pt on iOS renders as 1 CSS px in Safari, so 44 pt is 44 CSS px (our inference, not stated by Apple).

#### Type scale (iOS and iPadOS, default "Large" Dynamic Type size)

| Style | Weight | Size (pt) | Line height (pt) | Emphasised weight |
|-|-|-|-|-|
| Large Title | Regular | 34 | 41 | Bold |
| Title 1 | Regular | 28 | 34 | Bold |
| Title 2 | Regular | 22 | 28 | Bold |
| Title 3 | Regular | 20 | 25 | Semibold |
| Headline | Semibold | 17 | 22 | Semibold |
| Body | Regular | 17 | 22 | Semibold |
| Callout | Regular | 16 | 21 | Semibold |
| Subhead | Regular | 15 | 20 | Semibold |
| Footnote | Regular | 13 | 18 | Semibold |
| Caption 1 | Regular | 12 | 16 | Semibold |
| Caption 2 | Regular | 11 | 13 | Semibold |

Source: https://developer.apple.com/design/human-interface-guidelines/typography (confirmed (opened page)). Emphasised weights were added 16 Dec 2025.

Default and minimum text sizes:

| Platform | Default | Minimum |
|-|-|-|
| iOS, iPadOS | 17 pt | 11 pt |
| macOS | 13 pt | 10 pt |
| visionOS | 17 pt | 12 pt |
| watchOS | 16 pt | 12 pt |
| tvOS | 29 pt | 23 pt |

Source: https://developer.apple.com/design/human-interface-guidelines/typography and https://developer.apple.com/design/human-interface-guidelines/accessibility (confirmed (opened page))

- "Avoid Ultralight, Thin, and Light weights, especially at small sizes." https://developer.apple.com/design/human-interface-guidelines/typography (confirmed (opened page))
- "Give people the option to enlarge text by at least 200 percent." https://developer.apple.com/design/human-interface-guidelines/accessibility (confirmed (opened page))
- macOS does not support Dynamic Type. https://developer.apple.com/design/human-interface-guidelines/typography (confirmed (opened page))
- For a web app used on desktop and phone, the iOS scale (17 pt body) and the macOS default (13 pt) give a sensible range. A 16 px web body with 14 px secondary text sits between them (our inference).

#### Spacing grid and layout margins

- The HIG Layout page gives no numeric layout margins for iOS, iPadOS or macOS and no 8 pt spacing grid. It asks you to respect "system-defined safe areas, margins, and guides." https://developer.apple.com/design/human-interface-guidelines/layout (confirmed (opened page))
- UIKit documents that a root view has enforced "minimum layout margins" but the page gives no number. https://developer.apple.com/documentation/uikit/positioning-content-within-layout-margins (confirmed (opened page))
- The only numeric margins on the Layout page are tvOS (60 pt top and bottom, 80 pt sides) and visionOS (button centres at least 60 pt apart). https://developer.apple.com/design/human-interface-guidelines/layout (confirmed (opened page))
- Commonly quoted 16 pt and 20 pt iPhone margins: could not confirm from an Apple page. A 4 or 8 px grid is an industry convention, not an Apple rule.
- Layout rules that are published: place the most important items top and leading; align to aid scanning; group with negative space, containers or separators; base layout on size classes (compact or regular), not device type; switch "from a tab bar to a sidebar" when wider; stack side-by-side views vertically when text is large. https://developer.apple.com/design/human-interface-guidelines/layout (confirmed (opened page))

#### Corner radius and concentric corners

- Three shape types: "fixed shapes have a constant corner radius. Capsules use a radius that's half the height of the container. And concentric shapes calculate their radius by subtracting padding from the parent's." So inner radius = outer radius minus padding. https://developer.apple.com/videos/play/wwdc2025/356/ (confirmed (opened page))
- Use "a concentric shape with a fallback radius. The concentric value adapts when nested, and the fallback kicks in when the component stands alone." https://developer.apple.com/videos/play/wwdc2025/356/ (confirmed (opened page))
- Capsules suit touch layouts; "in dense desktop environments, they're best used for standout actions." On macOS, mini, small and medium controls stay rounded rectangles; large and extra-large use capsules. https://developer.apple.com/videos/play/wwdc2025/356/ (confirmed (opened page))
- Phone: capsule with extra margin near the screen edge. iPad and Mac: concentric shape aligned to the window edge. https://developer.apple.com/videos/play/wwdc2025/356/ (confirmed (opened page))
- "Prefer the rounded-rectangle shape in a vertical stack of buttons and prefer the capsule shape in a horizontal row of buttons." https://developer.apple.com/design/human-interface-guidelines/buttons (confirmed (opened page))
- Sheets, sections and windows got larger corner radii in 2025. Apple publishes no numeric radius values. https://developer.apple.com/documentation/TechnologyOverviews/adopting-liquid-glass (confirmed (opened page))
- Vercel's guidelines state the same rule for the web: child radius no larger than the parent's and concentric with it. https://vercel.com/design/guidelines (confirmed (opened page))

#### Contrast

| Text size | Weight | Minimum ratio |
|-|-|-|
| Up to 17 pt | All | 4.5:1 |
| 18 pt and up | All | 3:1 |
| All | Bold | 3:1 |

Source: https://developer.apple.com/design/human-interface-guidelines/accessibility (confirmed (opened page)). Apple says these come from WCAG Level AA.

- Dark Mode page: "no lower than 4.5:1. For custom foreground and background colors, strive for a contrast ratio of 7:1, especially in small text." https://developer.apple.com/design/human-interface-guidelines/dark-mode (confirmed (opened page))
- Check contrast in both light and dark. If default contrast is below minimum, at least provide a higher-contrast scheme when Increase Contrast is on. https://developer.apple.com/design/human-interface-guidelines/accessibility (confirmed (opened page))
- Do not use colour alone: "Offer visual indicators, like distinct shapes or icons, in addition to color." https://developer.apple.com/design/human-interface-guidelines/accessibility (confirmed (opened page))

#### Icons and SF Symbols

- Nine weights from ultralight to black, each matching a San Francisco font weight. Three scales (small, medium default, large) defined relative to the font's cap height. https://developer.apple.com/design/human-interface-guidelines/sf-symbols (confirmed (opened page))
- "Match the weights of interface icons and adjacent text." Use a consistent size, detail, stroke and perspective across all icons; centre asymmetric icons optically. https://developer.apple.com/design/human-interface-guidelines/icons (confirmed (opened page))
- No point-size grid for interface icons is published on the Icons or SF Symbols pages. Tab bar icon sizes are deferred to Apple Design Resources. https://developer.apple.com/design/human-interface-guidelines/icons, https://developer.apple.com/design/human-interface-guidelines/tab-bars (confirmed (opened page))
- Common action symbols: Delete `trash`, Share `square.and.arrow.up`, Search `magnifyingglass`, Add `plus`, Done `checkmark`, Cancel `xmark`, Undo `arrow.uturn.backward`. https://developer.apple.com/design/human-interface-guidelines/icons (confirmed (opened page))

### 1.5 Modes and accessibility settings

#### Light and dark

- Dark Mode uses "dimmer background colors and brighter foreground colors"; they are "not necessarily inversions." https://developer.apple.com/design/human-interface-guidelines/dark-mode (confirmed (opened page))
- Base and elevated backgrounds: base is dimmer so background UI recedes; elevated is brighter so foreground UI (popover, sheet) advances. The system switches to elevated automatically for foreground layers. https://developer.apple.com/design/human-interface-guidelines/dark-mode (confirmed (opened page))
- "Avoid offering an app-specific appearance setting." Follow the system. https://developer.apple.com/design/human-interface-guidelines/dark-mode (confirmed (opened page))
- Darken images with white backgrounds slightly in dark mode so they do not glow. https://developer.apple.com/design/human-interface-guidelines/dark-mode (confirmed (opened page))
- Semantic colours are named by purpose, not value. Backgrounds come in primary (whole view), secondary (groups inside it), tertiary (groups inside groups). Labels come in label, secondary, tertiary, quaternary. "Don't use the separator color as a text color, or secondaryLabel color as a background color." https://developer.apple.com/design/human-interface-guidelines/color (confirmed (opened page))
- "Avoid hard-coding system color values"; Apple's values change between releases. https://developer.apple.com/design/human-interface-guidelines/color (confirmed (opened page))
- Every custom colour needs light and dark variants plus an increased-contrast option for each. https://developer.apple.com/design/human-interface-guidelines/color (confirmed (opened page))

#### Accessibility settings

- Increase Contrast: with Liquid Glass it makes elements "predominantly black or white" with "a contrasting border." https://developer.apple.com/videos/play/wwdc2025/219/ (confirmed (opened page))
- Reduce Transparency: makes Liquid Glass "frostier" and hides more of what is behind it. https://developer.apple.com/videos/play/wwdc2025/219/ (confirmed (opened page))
- Reduce Motion: reduce "automatic and repetitive animations, including zooming, scaling, and peripheral motion"; tighten springs; replace x, y and z transitions with fades; avoid animating into and out of blurs. https://developer.apple.com/design/human-interface-guidelines/accessibility (confirmed (opened page))
- Motion in general: purposeful, brief, precise; "generally avoid adding motion to UI interactions that occur frequently"; "Let people cancel motion"; never the only carrier of information. No durations are published. https://developer.apple.com/design/human-interface-guidelines/motion (confirmed (opened page))
- Test Dark Mode with Increase Contrast and Reduce Transparency on, separately and together. https://developer.apple.com/design/human-interface-guidelines/dark-mode (confirmed (opened page))
- Dynamic Type: use the built-in text styles; keep hierarchy at every size; test with Larger Accessibility Text Sizes; reduce columns and allow wrapping at large sizes; titles of tabs need not grow. https://developer.apple.com/design/human-interface-guidelines/typography (confirmed (opened page))
- Bold Text: no HIG page we opened gives guidance on it by name. Could not confirm.
- Full Keyboard Access: "Let people use the keyboard alone to navigate and interact with your app" and do not override system shortcuts. https://developer.apple.com/design/human-interface-guidelines/accessibility (confirmed (opened page))

#### How a web app maps each one

| Apple setting | Web hook | Status | Source |
|-|-|-|-|
| Light / Dark | `@media (prefers-color-scheme: dark)` | Baseline widely available since Jan 2020 | https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-color-scheme (confirmed (opened page)) |
| Dark scrollbars and form controls | `color-scheme: dark` on `html` | Recommended | https://vercel.com/design/guidelines (confirmed (opened page)) |
| Increase Contrast | `@media (prefers-contrast: more)`; `custom` matches `forced-colors: active` | Baseline widely available since May 2022 | https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-contrast (confirmed (opened page)) |
| Reduce Motion | `@media (prefers-reduced-motion: reduce)`; maps to iOS Settings > Accessibility > Motion and macOS Reduce motion | Baseline widely available since Jan 2020 | https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion (confirmed (opened page)) |
| Reduce Transparency | `@media (prefers-reduced-transparency: reduce)` | Experimental, not Baseline (confirmed). Chrome and Edge 118+ only; no Safari or Firefox (from search snippet only) | https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-transparency (confirmed (opened page)); https://caniuse.com/wf-prefers-reduced-transparency (from search snippet only) |
| Dynamic Type / text size | Size all text in `rem` or `em`, never `px`. Chrome's guide adds `<meta name="text-scale" content="scale">` to follow the OS text scale | Chrome guide does not list browsers | https://developer.chrome.com/docs/modern-web-guidance/guides/accessibility/respect-os-text-scale (confirmed (opened page)) |
| Dynamic Type on iOS Safari | `font: -apple-system-body` on the root; WebKit bug 260880 says rem does not follow system size otherwise | Unverified | https://bugs.webkit.org/show_bug.cgi?id=260880 (from search snippet only) |
| Bold Text | No web media query found | Could not confirm | none |

### 1.6 Patterns

#### Navigation: tab bars and sidebars
All confirmed (opened page).
- Tab bars are for navigation, never actions; actions go in a toolbar. https://developer.apple.com/design/human-interface-guidelines/tab-bars
- Label every tab, one word where possible; prefer filled icons. https://developer.apple.com/design/human-interface-guidelines/tab-bars
- Avoid overflow "More" tabs. If people pick their own tabs, default to "five or fewer." https://developer.apple.com/design/human-interface-guidelines/tab-bars
- Keep the tab bar visible across sections; never hide or disable a tab, explain an empty section instead. https://developer.apple.com/design/human-interface-guidelines/tab-bars
- Badges only for critical information. https://developer.apple.com/design/human-interface-guidelines/tab-bars
- Search can be a dedicated tab at the trailing end. https://developer.apple.com/design/human-interface-guidelines/tab-bars
- Do not put screen-specific actions (for example a checkout button) in the tab bar. https://developer.apple.com/videos/play/wwdc2025/356/
- Sidebars: at most two levels of hierarchy; let people hide them but do not hide by default; let people customise contents; avoid critical items at the bottom; fixed icon colours only where they carry meaning. https://developer.apple.com/design/human-interface-guidelines/sidebars
- Consider a tab bar first; convert to a sidebar when the window is wide or the app is complex. https://developer.apple.com/design/human-interface-guidelines/sidebars

#### Modality and sheets
All confirmed (opened page).
- Present modally "only when there's a clear benefit"; keep modal tasks "simple, short, and streamlined." https://developer.apple.com/design/human-interface-guidelines/modality
- Always provide an obvious way to dismiss. Confirm before closing if user content would be lost. https://developer.apple.com/design/human-interface-guidelines/modality
- Never stack modals; never show more than one alert at a time. https://developer.apple.com/design/human-interface-guidelines/modality
- Title the modal with its task. Avoid an "app within an app." https://developer.apple.com/design/human-interface-guidelines/modality
- Sheets: one at a time; Cancel on the leading edge of the top bar, Done on the trailing edge; always pair Done with Cancel or Back; never show Cancel, Done and Back together. https://developer.apple.com/design/human-interface-guidelines/sheets
- Support swipe to dismiss; if unsaved changes exist, ask first. Include a grabber on resizable sheets. https://developer.apple.com/design/human-interface-guidelines/sheets
- Half-height (medium) sheets suit progressive disclosure; compose screens (like Mail) stay full height. https://developer.apple.com/design/human-interface-guidelines/sheets
- Modal sheets that interrupt use a dimming layer; parallel tasks do not. https://developer.apple.com/videos/play/wwdc2025/356/

#### Feedback and loading
- "The best content-loading experience finishes before people become aware of it." Show placeholders as soon as possible; let people do other things while waiting; determinate progress when duration is known, indeterminate when not. No millisecond thresholds published. https://developer.apple.com/design/human-interface-guidelines/loading (confirmed (opened page))
- Match the interruption to the importance: passive status for status, interruption only for data-loss risk. https://developer.apple.com/design/human-interface-guidelines/feedback (confirmed (opened page))
- Put status next to the thing it describes. https://developer.apple.com/design/human-interface-guidelines/feedback (confirmed (opened page))
- Alerts only for critical, ideally actionable information. https://developer.apple.com/design/human-interface-guidelines/feedback (confirmed (opened page))
- Do not warn when data loss is the expected result (deleting a file). Do warn when it is unexpected and irreversible. https://developer.apple.com/design/human-interface-guidelines/feedback (confirmed (opened page))
- Confirm only significant completions; people expect success and need to know about failure. https://developer.apple.com/design/human-interface-guidelines/feedback (confirmed (opened page))
- Every custom button needs a press state. https://developer.apple.com/design/human-interface-guidelines/buttons (confirmed (opened page))
- One or two prominent buttons per view at most; never give a destructive action the primary role. https://developer.apple.com/design/human-interface-guidelines/buttons (confirmed (opened page))

#### Onboarding
All confirmed (opened page), https://developer.apple.com/design/human-interface-guidelines/onboarding
- Brief and enjoyable; do not make people memorise much.
- Teach by doing; prefer context-specific tips over one long flow.
- Make tutorials optional; if skipped, do not show again, but keep them findable in help or settings.
- Ask for permissions when the feature that needs them is first used, unless the app cannot work without them.
- No licence text in onboarding.
- The page does not cover deferring sign-up or "what's new" screens.

#### Empty states and writing
All confirmed (opened page), https://developer.apple.com/design/human-interface-guidelines/writing
- Empty screens: "guide people on actions they can take, and give them a button or link to do so." Do not put crucial information in an empty state, because it disappears.
- Buttons and links: use a verb ("Send" beats "Let's do it!"); never "Click here."
- Pick title case or sentence case per element type and apply it everywhere.
- Multi-step flows: start with "Get Started," use "Continue" or "Next" consistently, finish with "Done."
- Possessives sparingly ("Favorites", not "Your Favorites"). Avoid "we": "Unable to load content" beats "We're having trouble loading this content."
- Errors: show next to the problem, no blame, say how to fix it ("Choose a password with at least 8 characters"), no "oops."
- Field errors sit right next to the field and instruct, not scold ("Use only letters for your name", not "Invalid name").
- Settings labels describe the on state. Link straight to a setting rather than describing its location.
- Say "tap" on touch devices and "click" with a pointer.
- Write plainly, avoid jargon and gendered terms; keep a glossary of product terms.


## Part 2: Best-in-class web app UI to study

### Recommendation

Study **Linear** for the app shell and **Stripe** for the dashboard, data and status patterns. Use **Vercel's Web Interface Guidelines** as a line-by-line checklist, because it is the most concrete published rule set for web apps.

Why, based on published evidence:
- Linear has published two detailed redesign write-ups (March 2024 and March 2026) covering an LCH theme generator, density, chrome dimming and icon reduction. It also wrote up its own take on Liquid Glass (October 2025). That is the closest public match to a dense, all-day productivity tool like ours. https://linear.app/now/how-we-redesigned-the-linear-ui, https://linear.app/now/behind-the-latest-design-refresh, https://linear.app/blog/linear-liquid-glass (confirmed (opened page))
- Stripe publishes its Dashboard patterns as public docs (loading, empty state, toasts vs banners, charts, lists), with numbers. It also wrote the reference post on building an accessible colour scale in a perceptual colour space. https://docs.stripe.com/stripe-apps/patterns, https://stripe.com/blog/accessible-color-systems (confirmed (opened page))
- Both heads of design were put side by side by Figma on a Stripe Sessions panel on craft and quality (May 2024). Katie Dill (Stripe): "The quality and details become the differentiation." Karri Saarinen (Linear): "Product quality is the ultimate moat." https://www.figma.com/blog/stripe-sessions-linear-figma/ (confirmed (opened page))
- Third-party design roundups name Linear as the reference for dense, keyboard-driven, dark-first tools and Stripe for data tables. https://adminlte.io/blog/25-best-dashboard-design-examples-for-2026-real-products-principles/, https://www.saasui.design/b2b-saas-ui-design (from search snippet only; these are opinion pieces)
- Not picked: Figma and Notion are canvas or document editors rather than dashboards; Airbnb is consumer booking. We did not research their published material in depth, so this is a fit judgement, not a quality judgement.

### Linear: transferable rules

**Density and hierarchy** (confirmed (opened page), https://linear.app/now/behind-the-latest-design-refresh, 12 Mar 2026)
- Elements "that support orientation and navigation should recede"; the work area leads.
- Keep "rich density of information without letting the interface feel overwhelming."
- Sidebar made "a few notches dimmer"; tabs made compact instead of full width.
- Fewer and smaller icons in dense views; removed coloured icon backgrounds.
- Separators only where they clarify a relationship; softer, lower-contrast dividers.
- Recurring actions (share, copy link) always in the same place.
- Quality test: "If most people don't immediately notice what changed, that's probably a good sign."

**Colour** (confirmed (opened page), https://linear.app/now/how-we-redesigned-the-linear-ui, 28 Mar 2024)
- Moved from HSL to LCH so equal lightness values look equally light.
- A whole theme is generated from three inputs: base colour, accent colour, contrast. The old system needed 98 variables per theme.
- Contrast is a user-adjustable input, which gives high-contrast themes for accessibility.
- Limited how much brand blue bleeds into neutrals; darkened text in light mode and lightened it in dark mode.
- 2026: neutrals shifted to a warmer, less saturated grey; "too warm" looks muddy; tokens tuned by hue, chroma and lightness. https://linear.app/now/behind-the-latest-design-refresh (confirmed (opened page))

**Typography** (confirmed (opened page), https://linear.app/now/how-we-redesigned-the-linear-ui)
- Inter Display for headings, Inter for everything else.

**Keyboard-first**
- Command menu on Cmd+K / Ctrl+K opens any page or runs any action; `?` shows all shortcuts; two-key sequences such as G then I (Inbox), G then M (My Issues). https://linear.app/enablement/guides/navigating-linear (confirmed (opened page))
- "The command menu is one of the core components of Linear and lets you execute any command with just a few keystrokes"; commands are grouped and ranked by the current view. https://linear.app/changelog/2019-12-18-new-command-menu (confirmed (opened page))

**Speed**
- Linear keeps a local copy of workspace data, applies changes locally first and syncs after. This is described by third parties, not in a Linear page we opened. https://github.com/Aslam97/reverse-linear-sync-engine (from search snippet only). Linear's own sync-engine post did not discuss UX. https://linear.app/now/scaling-the-linear-sync-engine (confirmed (opened page))

**Liquid Glass, Linear's take** (confirmed (opened page), https://linear.app/blog/linear-liquid-glass, 21 Oct 2025)
- Built its own glass on iOS rather than Apple's API; skipped refraction because it "can make dense professional interfaces harder to read."
- Used it on the tab bar and on blurred scroll edges only; respects Increase Contrast.
- The post covers iOS only, not the web app.

**Motion**: none of the Linear pages we opened discuss motion.

### Stripe: transferable rules

**Colour system** (confirmed (opened page), https://stripe.com/blog/accessible-color-systems, 15 Oct 2019)
- Audit found none of the small-text colours except black met contrast.
- Built the palette in CIELAB so lightness is perceptually even across hues.
- Result: any two colours five or more levels apart pass 4.5:1 for small text; four levels apart pass for icons and large text.
- Badges moved background and text up one level together to keep contrast everywhere.
- "Accessible doesn't mean vibrant": contrast and vibrancy are separate problems. Build a tool to see both.

**Custom styling is limited on purpose** to keep contrast safe; brand colour appears only in a small indicator. https://docs.stripe.com/stripe-apps/design (confirmed (opened page))

**Loading** (confirmed (opened page), https://docs.stripe.com/stripe-apps/patterns/loading)
- Show an indicator as soon as a fetch starts; match its scope (full page, section, inline).
- Delay before showing a spinner: 200 to 300 ms for most fetches, 0 ms for known-slow operations, 100 ms for view transitions.
- Load sections independently so available content shows at once.
- Never replace tabs with a spinner; keep navigation visible.
- Buttons show a pending state and disable themselves to block double submits.

**Empty states** (confirmed (opened page), https://docs.stripe.com/stripe-apps/patterns/empty-state)
- Say why it is empty: "No transactions yet." beats "No transactions".
- Title states what is missing, short, with a period; no promotion in the title.
- Description under 14 words, active voice, says when data will appear.
- Action text mirrors the title: "No customers yet." with "Add customer", not "Get started".
- A filtered-to-zero view says "No customers match your filters." with Clear filters, never "create your first".
- Render order: loading, then error, then empty, then content. Empty and error look different; errors offer retry.

**Toasts vs banners** (confirmed (opened page), https://docs.stripe.com/stripe-apps/patterns/communicating-state)
- Toast: temporary, triggered by the user's action, fewer than four words, 30 characters maximum, bottom of screen, optional action.
- Banner: persistent, title plus body, requires action to dismiss, placed above the content it relates to.

**Dashboard and charts** (confirmed (opened page), https://docs.stripe.com/stripe-apps/patterns/chart-layout)
- Pick the chart from the user's question: line for "up or down?", bar for "how much per category?", meter for "what's the breakdown?", sparkline for "quick trend".
- Put the headline number above the chart; the chart explains the number.
- Fix chart height (180 px in overview cards, 320 px for featured charts) so nothing shifts when data arrives; loading, error and empty states use the same height.
- Charts in one row share a height; at most three per row; charts get hard to read below about 200 px wide.

**Lists** (confirmed (opened page), https://docs.stripe.com/stripe-apps/patterns/lists)
- Compact list for few attributes in narrow panels; data table for many columns, pagination and batch selection.

**Keyboard**: `?` on any Dashboard page lists shortcuts. https://docs.stripe.com/dashboard/basics (from search snippet only)

### Vercel Web Interface Guidelines: the web checklist

All confirmed (opened page), https://vercel.com/design/guidelines (page undated).

- Keyboard: every flow keyboard-operable per WAI-ARIA patterns; visible focus with `:focus-visible`.
- Targets: expand any target under 24 px to 24 px; 44 px on mobile.
- Mobile inputs at least 16 px font size; never disable zoom or paste.
- Loading: show delay about 150 to 300 ms, minimum visible time about 300 to 500 ms; loading buttons keep their label.
- State in the URL so refresh, share and Back work.
- Optimistic updates: show immediately, reconcile, on failure show an error and roll back or offer Undo.
- Destructive actions need confirmation or an Undo window.
- Real links for navigation so Cmd-click and middle-click work.
- Motion: honour `prefers-reduced-motion`; animate only `transform` and `opacity`; never `transition: all`; animations interruptible; motion over 5 seconds needs pause.
- Forms: every control labelled; do not pre-disable submit; disable only during the request; errors next to fields and focus the first one on submit; correct `type`, `inputmode`, `autocomplete`; warn before leaving with unsaved data; trim whitespace.
- Content: skeletons mirror final layout; every screen has a next step; design empty, sparse, dense and error states; tabular numbers for comparisons; locale-aware dates and numbers; handle very long user content.
- Performance: mutations (POST, PATCH, DELETE) under 500 ms; virtualise long lists; set image dimensions.
- Dark mode: `color-scheme: dark` on `html`; `theme-color` meta matches the background.
- Hover, active and focus states have more contrast than rest.
- Live regions (polite) for toasts and inline validation.
- Vercel prefers APCA over WCAG 2 contrast but gives no ratio. For a compliance target, use WCAG 2.2 (Part 3).


## Part 3: WCAG 2.2 AA essentials

Read from W3C's editor's draft mirror dated 16 November 2026, because w3.org timed out. Published pages are at https://www.w3.org/TR/WCAG22/ and https://www.w3.org/WAI/WCAG22/Understanding/.

| SC | Level | Rule | Source |
|-|-|-|-|
| 1.4.3 Contrast (Minimum) | AA | Text at least 4.5:1; large text (18 pt, or 14 pt bold) at least 3:1 | https://w3c.github.io/wcag/guidelines/22/ (confirmed (opened page)) |
| 1.4.3 notes | | Do not round: 4.499:1 fails. 18 pt is about 24 px, 14 pt about 18.5 px. Applies to hover and focus text too | https://w3c.github.io/wcag/understanding/contrast-minimum.html (confirmed (opened page)) |
| 1.4.11 Non-text Contrast | AA | UI component boundaries, states and meaningful graphics at least 3:1 against adjacent colours | https://w3c.github.io/wcag/guidelines/22/ (confirmed (opened page)) |
| 1.4.4 Resize Text | AA | Text resizes to 200% without loss of content or function | https://w3c.github.io/wcag/guidelines/22/ (confirmed (opened page)) |
| 1.4.10 Reflow | AA | No two-direction scrolling at 320 CSS px wide (vertical content) or 256 CSS px tall (horizontal content) | https://w3c.github.io/wcag/guidelines/22/ (confirmed (opened page)) |
| 1.4.12 Text Spacing | AA | Nothing breaks with line height 1.5x, paragraph spacing 2x, letter spacing 0.12x, word spacing 0.16x | https://w3c.github.io/wcag/guidelines/22/ (confirmed (opened page)) |
| 2.2.2 Pause, Stop, Hide | A | Auto-moving content over 5 s, and auto-updating content, shown alongside other content needs pause, stop or hide | https://w3c.github.io/wcag/guidelines/22/ (confirmed (opened page)) |
| 2.3.3 Animation from Interactions | AAA | Interaction-triggered motion can be turned off unless essential | https://w3c.github.io/wcag/guidelines/22/ (confirmed (opened page)) |
| 2.4.7 Focus Visible | AA | Keyboard focus indicator is visible | https://w3c.github.io/wcag/guidelines/22/ (confirmed (opened page)) |
| 2.4.11 Focus Not Obscured (Minimum) | AA | A focused component is not entirely hidden by author content | https://w3c.github.io/wcag/guidelines/22/ (confirmed (opened page)) |
| 2.4.11 notes | | Typical offenders: sticky headers, sticky footers, non-modal dialogs, cookie banners. Fix with CSS `scroll-padding` (technique C43) | https://w3c.github.io/wcag/understanding/focus-not-obscured-minimum.html (confirmed (opened page)) |
| 2.4.13 Focus Appearance | AAA | Indicator area at least a 2 CSS px perimeter, 3:1 change between focused and unfocused | https://w3c.github.io/wcag/guidelines/22/ (confirmed (opened page)) |
| 2.5.8 Target Size (Minimum) | AA | Pointer targets at least 24 by 24 CSS px, unless spaced so a 24 px circle centred on each does not touch another target; or an equivalent control exists; or inline in text; or browser-controlled; or essential | https://w3c.github.io/wcag/understanding/target-size-minimum.html (confirmed (opened page)) |
| 2.5.5 Target Size (Enhanced) | AAA | 44 by 44 CSS px; the Understanding page suggests aiming for it on important controls | https://w3c.github.io/wcag/understanding/target-size-minimum.html (confirmed (opened page)) |

Where Apple and WCAG line up: both use 4.5:1 and 3:1 (Apple cites WCAG AA), both want 200% text enlargement, and Apple's 44 pt touch target equals WCAG's AAA 44 CSS px. WCAG's AA floor is 24 px; Apple's is stricter for touch.


## Rules we can adopt

1. Body text is 16 px (1rem) or larger on every screen; secondary text is never under 12 px (0.75rem).
2. All font sizes, line heights and text spacing use rem or em, never px.
3. The layout still works with no horizontal scroll at 320 px wide and at 200% browser zoom.
4. Normal text meets 4.5:1 contrast and large text (24 px, or 18.5 px bold) meets 3:1, checked in both light and dark themes, without rounding.
5. Borders of inputs, focus rings, chart lines and icon-only controls meet 3:1 against what is next to them.
6. Every touch target is at least 44 by 44 px on phones; every pointer target is at least 24 by 24 px on desktop.
7. Every focusable element shows a visible focus ring via `:focus-visible`, and sticky headers or bottom bars never fully cover the focused element (use `scroll-padding`).
8. The theme follows `prefers-color-scheme` by default, and `html` sets `color-scheme` to match.
9. Under `prefers-contrast: more`, secondary text uses primary text colour and surfaces gain visible borders.
10. Under `prefers-reduced-motion: reduce`, slides, zooms and parallax become fades or nothing.
11. Translucent or blurred surfaces appear only on the floating top bar, bottom tab bar, menus and popovers, and each has an opaque fallback; content cards are always solid.
12. Colour tokens are named by role (background, surface, elevated, text primary, text secondary, border, accent, danger), never by value, and components only use role tokens.
13. Each colour role has light, dark and high-contrast values, generated in a perceptual space (OKLCH or LCH).
14. Dark mode uses a dimmer base surface and a lighter elevated surface for menus, popovers and sheets.
15. Colour is never the only signal: every status (scheduled, published, failed) also has text or an icon.
16. The accent colour is used for the single primary action per view and for selection, and nowhere decorative.
17. A view has at most one primary button; destructive actions are never the primary button.
18. Inner corner radius equals outer radius minus the padding between them.
19. Icons share one stroke weight that matches adjacent text, and icon-only buttons have an `aria-label`.
20. Navigation is a bottom tab bar with at most five labelled tabs on phones and a collapsible sidebar with at most two levels on desktop.
21. Tabs are never hidden or disabled; an empty section explains why and offers the next step.
22. Cmd+K / Ctrl+K opens a command menu that can reach every page and run every common action.
23. Pressing `?` shows all keyboard shortcuts, and menus and tooltips show each action's shortcut.
24. Filters, sorts, tabs and selected items live in the URL so refresh, share and Back restore them.
25. Edits, reorders, likes and schedule changes update the UI immediately and roll back with an error and Retry if the server fails.
26. Loaders appear only after about 200 ms and stay at least 300 ms once shown; skeletons match the final layout exactly.
27. Each section loads independently; navigation and tabs stay visible while content loads.
28. Charts, cards and tables keep a fixed height across loading, error, empty and loaded states, so nothing jumps.
29. Each view renders in this order: loading, then error (with Retry), then empty, then content; error and empty look different.
30. Empty states have a short title ending in a period, one sentence under 14 words, and an action whose label mirrors the title.
31. A filter that returns nothing says so and offers Clear filters, never "create your first".
32. Toasts confirm the user's own action in 30 characters or fewer and are announced politely to screen readers; anything that needs action is a banner above the related content.
33. Deleting or disconnecting shows an Undo toast when reversible and a confirm dialog only when it is not.
34. Modals are for short, single tasks, never stack, close on Escape, and ask before discarding unsaved text.
35. On phones, the post composer is a full-height sheet with Cancel at top left and the primary action at top right.
36. Form fields always have visible labels; submit stays enabled until clicked; errors appear next to the field, focus moves to the first error, and the message says how to fix it.
37. Button and link labels start with a verb ("Schedule post", "Connect account"); no "Click here", no "Oops", no "we".
38. One capitalisation style (sentence case) is used for every button, title and menu item.
39. Numbers in tables and analytics use tabular figures, and dates, numbers and currency use the viewer's locale.
40. Saves and updates (POST, PATCH, DELETE) complete in under 500 ms at the 75th percentile, measured in production.


## What we could not confirm

- Numeric layout margins (the oft-quoted 16 pt and 20 pt) and any 8 pt grid: not on any Apple page we opened.
- Numeric corner radii for the 2025 design: Apple gives the concentric formula but no values.
- Apple guidance on Bold Text by name, and any web equivalent for Bold Text.
- Point sizes for interface icons and tab bar icons (deferred to Apple Design Resources).
- Exact browser support for `prefers-reduced-transparency` (search snippets only: Chrome and Edge 118+, not Safari or Firefox).
- How iOS Safari maps Dynamic Type to rem today (WebKit bug 260880 seen only in a snippet), and which browsers support the `text-scale` meta tag.
- Linear's optimistic, local-first UI: described only by third parties; Linear's own pages we opened do not discuss it.
- Linear's and Stripe's guidance on motion and on forms: not found in their published pages we opened (Vercel's guidelines fill this gap).
- The published w3.org WCAG pages: w3.org timed out; wording comes from W3C's editor's draft mirror on w3c.github.io.
- Stripe Dashboard keyboard shortcut list (`?`): search snippet only.
