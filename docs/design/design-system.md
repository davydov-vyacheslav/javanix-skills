# Design system

Mobile-first PWA-style UI; phase 1 has two screens, login and settings; phase 2 adds the tree screen, a radial map (last section). Later screens reuse these tokens.

## Tokens
Colours are CSS variables on `:root`, redefined under `prefers-color-scheme: dark`, exposed to Tailwind v4 through `@theme inline` (`bg-bg`, `bg-surface`, `text-fg`, `text-muted`, `border-line`, `bg-accent text-accent-fg`, `bg-danger text-danger-fg`). All text/background pairs meet WCAG AA (4.5:1); filled buttons use a dedicated foreground token because the dark accent is light.

| token | light | dark |
|---|---|---|
| bg | #f2f2f7 | #000000 |
| surface | #ffffff | #1c1c1e |
| fg | #111114 | #f5f5f7 |
| muted | #5c5c66 | #a1a1aa |
| line | #d4d4dc | #38383a |
| accent / accent-fg | #0a5cd6 / #ffffff | #5aa9ff / #00162e |
| danger / danger-fg | #c0201a / #ffffff | #ff6b61 / #2a0000 |
| success | #166534 | #4ade80 |
| surface-2, accent-soft | #e9e9ee, #dde8f9 | #2c2c2e, #25303e |

`success` is the green of adding (text, border and a 10% tint on hover, never a fill): 7.1:1 on `surface` in light and 9.8:1 in dark, and 6.1:1 and 8.0:1 on its own 10% tint. `danger` is used the same way for deleting (5.2:1 and 5.3:1 on its tint). Colour is never the only cue: the icon and the label stay. `surface-2` and `accent-soft` are exposed to Tailwind as `bg-surface-2` and `bg-accent-soft`.

Hover and pressed: a button, row or link changes its background only, to `surface-2` (neutral and menu rows), `accent-soft` (accent links) or the 10% tint of its tone, with Tailwind's `hover:` (which is already gated by `@media (hover: hover)`, like the widgets' rows) and `active:` for the finger. Nothing depends on hover and it never sticks on touch; the focus ring stays as is. Disabled buttons do not react (`enabled:`).

Typography: system font stack, 16px base (inputs never below 16px, so iOS does not zoom), headings 1.25-1.5rem semibold. Radius 12px for groups and buttons, 1px `line` borders, no shadows.

## Layout
- One column, `max-w-xl` centered from 640px up, 16px side padding plus `env(safe-area-inset-*)`.
- Interactive targets at least 44px high.
- Focus: visible 2px accent outline (`:focus-visible`), never removed.
- Respect reduced motion; there are no animations beyond opacity.

## Login page
Centered vertically: app title, one sentence of explanation, one full-width primary "Sign in with GitHub" link-button (min 48px). On `/login?error` a single `role="alert"` message sits above the button; there is never a reason.

## Settings screen
Page title, then grouped sections (surface cards with `line` borders), in order:
1. Account: avatar (40px circle; initials on a muted circle when missing or failing to load), display name, "Sign out" secondary button.
2. Language and timezone: one group with two rows (label left; right, a borderless native select showing the value in `muted` ink with a chevron, component `SelectRow`, no box around it; after a mouse pick focus is dropped, the keyboard keeps the focus ring); a "Use this device's timezone" row appears when the device zone differs from the stored one.
3. About: two rows, "App" (frontend version) and "Server" (version and commit); a plain note when they differ.
4. Account data: "Export my data" secondary row; "Delete account" danger row.

Delete account opens a modal dialog (`role="dialog"`, `aria-modal`, focus on Cancel): permanent-deletion text, Cancel and a danger "Delete" button; a failure shows an inline `role="alert"` message and leaves the dialog open.

Languages are shown in their own language (English, Русский, Українська). Strings are system text only; nothing the user entered is translated.

## Tree screen (phase 2, `tree-ui` and `tree-map`)
Not a single column: the tree screen is full width. Header (56px, `surface`, bottom `line` border): title and the Settings link; nothing else. Below it the map fills the screen. The reference for behaviour and numbers is `docs/design/prototypes/tree-radial.md` with the runnable `docs/design/prototypes/tree-radial.html`; the implementation follows it except where `docs/openspec/specs/tree-ui/spec.md` (Known gaps) says otherwise.

Branch colours: eight tokens `branch-red|orange|amber|green|teal|blue|purple|pink` (CSS variables in `index.css`, `@theme inline` like the others, light and dark values). Colour belongs to the branch: its pill border, frame border and tint, node rings, glyph fills, structure lines and in-group dependency arrows use it; groups and nodes have no colour of their own. Text on a tint is always `fg`. Decoration only, never the sole signal.

| token | light | dark |
|---|---|---|
| red | #c62828 | #ff8a80 |
| orange | #c2410c | #fb923c |
| amber | #a16207 | #fbbf24 |
| green | #15803d | #4ade80 |
| teal | #0f766e | #2dd4bf |
| blue | #1d4ed8 | #60a5fa |
| purple | #7e22ce | #c084fc |
| pink | #be185d | #f472b6 |

Light values are at least 4.5:1 on `surface` (#fff), dark values at least 4.5:1 on `surface` (#1c1c1e). These extend the token table above; no existing token changes.

### Map
Inline SVG, one camera transform (pan by drag, zoom 0.12 to 3 by wheel, pinch and buttons, fit on load, glide 220 ms unless reduced motion). Sizes below are px at zoom 1; pills, labels and hit areas keep their size on screen. There are no counters, no collapse and no Outline.

- Root: the only circle in the centre, r28, `surface` fill, 2.5px `fg` ring, bold 12px text "Root" (translated system label). Selectable (its panel offers Add branch).
- Branch pill: one line, 18px high rounded rect (26px with its selection ring), `surface` fill, 1.5px border in the branch colour, 11px semibold `fg` text, always shown by the declutter priority. Joined to the root by a plain line.
- Group frame: rounded rectangle (radius 8), 1px dashed (3 3) border in 55% of the branch colour over `bg`, tint of the branch colour at 3% plus 2.5% per nesting level (capped at 6 levels) over `bg`, caption pill on the top-left edge (same pill as a branch). Frames nest to any depth and never overlap a frame that is not an ancestor or descendant. Selected: solid 2.5px `fg` border.
- Node glyphs (status by shape and glyph, never colour alone; the same glyphs are the legend swatches):

| state | look |
|---|---|
| done | r16 disc filled in the branch colour, `surface` check mark |
| active | r15 `surface` disc with a 4.5px branch-colour ring plus a 1.5px halo ring at r21 |
| startable (not started, every predecessor done) | r16 hollow ring 2px in the branch colour, play triangle |
| locked (not started, a predecessor not done) | r16 thin 1.5px `muted` ring, padlock, `muted` label |
| archived | r16 dashed (4 3) `muted` ring, cross, `muted` label |

Locked and startable are derived on the client, never stored.
- Overdue badge: on a not-started or active node whose deadline is before today (user's timezone), at the upper right (offset 13, -13): r7 `danger` disc with a `surface` outline and a white-ish `danger-fg` exclamation mark. Closed nodes never carry it.
- Node label: full name under the node, 11px (constant on screen) semibold `fg` (500 and `muted` for locked and archived), wrapped at a space into at most two lines, halo in `bg`, never truncated. Hidden by the declutter when it would overlap another label or a node body (priority: selected or focused, branch, active, group, startable, done, locked or archived); the item keeps its accessible name.
- Selection ring: 2.5px `fg` ring around the node (8px outside its body), root and pill likewise; focus is a 3.5px `accent` ring in the same place.
- Connectors, all straight and trimmed at node rings:
  - structure: plain 1.6px line in the branch colour at 70% opacity, no arrow, root to pill and pill to its first-level nodes and frames; nothing is drawn from a group frame to its members; dropped when it would run through another frame or node;
  - dependency inside a group: 3px arrow in the branch colour, solid when the predecessor is done, dotted (round dots) when not;
  - dependency across groups or branches: 2.25px `fg` dashed (10 6) arrow with a neutral arrowhead; it hops over every segment it crosses with an 8px semicircle;
  - parallel overlapping segments are shifted sideways into lanes of 6, -6, 12, -12, 18, -18px.
- Branch chips (top overlay, the row scrolls horizontally, hidden scrollbar): `All` plus one chip per branch with a 12px colour swatch. Chip: pill, 44px high, 16px side padding, `surface` fill and `line` border; pressed: `accent` fill, `accent-fg` text, semibold, check mark. They filter (one branch only, other branches and their cross links hidden, view re-fitted), they do not collapse.
- Zoom buttons (+, -, fit): 44px squares, `surface`, `line` border, radius 12, bottom right.
- Legend: a "Legend and help" button, 44px high, bottom left, toggles a surface card listing the root, the five node states, the overdue badge, the group frame, the branch pill, the structure line, the solid and dotted dependency and the cross dependency, plus a line of keyboard help.
- Detail panel: from 1024px a 340px side panel at the right (`surface`, left `line` border, scrolls on its own); below 1024px the modal bottom sheet (up to 85dvh; no peek detent yet). Opened by selecting a node, a pill, the empty area of a frame or the root. Content: name (inline edit), path, status block with the legal actions as buttons (min 44px), dates rows (with Edit on closed nodes), deadline (with "overdue" in `danger` ink), description textarea, `Depends on` and `Unlocks` lists (rows 44px, branch dot, status glyph, Remove; a row jumps to the item), Delete as a danger row at the end. Name field has maxlength 20 and a live counter. Dialogs follow the settings dialog pattern; the dependency picker and the delete report are lists of 44px rows inside the same dialog shell. Colour picker: row of eight 44px circular swatches, `radiogroup`, selected shows a check, names translated.
- Empty tree: a 72px root circle, the text and an "Add branch" button instead of the map.
- Developer aid: `?debug` draws red rings (r27, 3px `danger`) on nodes involved in layout collisions.

## App shell (change `portal-integration`, task F1)

Status: design only, not built. Reference: `docs/design/prototypes/shell-tree.html` (gallery at 390, 844x390, 768, 1024, 1280; flags in its header comment; written but not run in a browser by the author, so every pixel number below is arithmetic from the CSS, to be confirmed with its "map W x H" readout). Supersedes `portal-integration/design.md` 5.3 and 5.4 where they differ: the collapsible rail settles decision C. Login page text still says GitHub above; the fold task D1 rewrites it ("Sign in", no provider).

### What exists in `@javanix-portal/widgets` today (read from `ui-widgets/src`)
`AppShell` already has `sidebarCollapsible`, `sidebarCollapsed`/`onSidebarCollapsedChange`/`defaultSidebarCollapsed`, a toggle at the sidebar top, and a rail of `--pw-sidebar-rail-w` 3rem that holds only the toggle (items `hidden`). `layout="wide"` forces the sidebar. `NavItem.icon` exists but the rail never shows it. Defects against the owner's rail requirements (to be fixed in the separate ui-widgets change, requirements R1 to R12 below):
- the rail has `padding-inline: .125rem` and a 1px border, so its content box is 43px and a 44px button overflows by 1px;
- the sidebar is `align-self: flex-start` with a `max-height`, so its height is its content height, not the region height; the border and surface stop under the last item;
- `overflow: hidden` on the rail would clip a flyout; the sidebar applies no left or bottom safe-area inset (the header does);
- the toggle sits right-aligned expanded and centred collapsed, so it jumps.

### Decisions
| # | Decision |
|---|---|
| 1 | Phones: no widgets chrome. The gate is one constant, `(min-width: 48rem) and (min-height: 30rem)` (768px and 480px), used by both the app's `useShell()` (`matchMedia`) and Tailwind (`@custom-variant shell`). Below it: `hideChrome`, the phone tree screen with its own header, exactly as today. The height clause keeps a phone in landscape (844x390, 932x430) on the phone layout: 844px wide would otherwise get a 56px header plus a rail and leave 320px of map height. When the gate is true the app passes `layout="wide"` so the package never picks the drawer. |
| 2 | Wide: header, rail or sidebar, region. The sidebar is collapsible (`sidebarCollapsible`), controlled by the app. |
| 3 | Default state, no stored choice: rail below 1280px window width, expanded from 1280px (`matchMedia('(min-width: 80rem)')`, follows resizes until the user chooses). The first explicit toggle stores the choice and it then wins at every width. |
| 4 | Persistence: the app, not the package. `localStorage` key `skills.sidebar`, values `rail` or `expanded`, read and written inside `try/catch` (private mode, storage disabled, quota); on failure the choice lives in memory for the session. Per device, not per user, not sent to the server, not cleared on sign-out. |
| 5 | Side-panel threshold stays 1024px (tree-ui unchanged). With the rail default the map never drops below 636px beside the panel; the 460px case remains only for a user who chose "expanded" at 1024 to 1099px, which is their explicit choice and is bounded by the fallback below. |
| 6 | App switcher: `appsUrl` from `GET /portal`; sits in the header, see below. |
| 7 | Header height: the app reads `var(--pw-header-h, 3.5rem)` (as rwx does). The widgets change documents `--pw-header-h`, `--pw-sidebar-w`, `--pw-sidebar-rail-w` as public API; the fallback keeps the app working if it does not. |
| 8 | Remount on crossing the gate: accepted. Selection survives in the URL (`?node=`), filter and camera reset. Collapsing or expanding the sidebar does NOT remount (same parent), see camera rule. |

### Tokens added for the shell
The widgets read `--surface-2`, `--accent-soft` and `--scrim` and fall back to their own values; skills defines them so the two never drift:

| token | light | dark | use |
|---|---|---|---|
| surface-2 | #e9e9ee | #2c2c2e | pressed and hover rows, switcher current app |
| accent-soft | accent 14% over surface (#dde8f9) | accent 14% over surface (#25303e) | current nav item |
| scrim | rgba(0,0,0,.40) | rgba(0,0,0,.60) | sheet and drawer scrim |

Contrast, computed by hand (recheck with a tool): `muted` on surface-2 5.5:1 light, 5.4:1 dark; `accent` text on accent-soft 4.8:1 light, 5.4:1 dark; both at or above 4.5:1. Rail icons are non-text (3:1 needed): `muted` on `surface` is 6.6:1 light.

Tailwind theme snippet (extends the existing `@theme inline`):
```css
@theme inline {
  --color-surface-2: var(--surface-2);
  --color-accent-soft: var(--accent-soft);
  --spacing-header: var(--pw-header-h, 3.5rem);   /* 56px */
  --spacing-sidebar: var(--pw-sidebar-w, 14rem);  /* 224px */
  --spacing-rail: var(--pw-sidebar-rail-w, 3rem); /* 48px */
  --breakpoint-panel: 64rem;                      /* 1024px: tree detail as side panel */
  --breakpoint-roomy: 80rem;                      /* 1280px: sidebar expanded by default */
  --ease-shell: cubic-bezier(0.32, 0.72, 0, 1);
  --duration-rail: 150ms;                         /* sidebar width, camera re-centre */
  --duration-pop: 120ms;                          /* flyout, popovers */
}
@custom-variant shell (@media (min-width: 48rem) and (min-height: 30rem));
```
Z-index scale (no Tailwind namespace, use `z-[n]`): map overlays 3, header 20, sidebar 25, flyout and popovers 30, widgets drawer scrim 40, drawer 50, skip link 60, tree sheet scrim 70, tree sheet 71, dialogs 80. The sheet moves to a portal on `body` (F4) so it stacks above the shell; the sidebar is 25 so the rail's flyout is never under the header shadow.

### Wide frame, anatomy at 768 and up
```
+--------------------------------------------------------------+  header: 56px + safe-area-top, surface, 1px line below
| [logo 28] Skill Tree                          [apps 44][me 44]|  padding 12px + safe-area left and right; sticky, z 20
+------+-------------------------------------------------------+
| rail |  region: fixed height, overflow hidden                |  region = 100dvh - 56px - safe-area-top; padding-bottom safe-area-bottom,
| 48px |  [chips row]                          (side panel 340)|  padding-right safe-area-right
|      |                                       [zoom +/-/fit]  |
+------+-------------------------------------------------------+
```
- Header end cluster, right to left: profile menu button (44px, 32px avatar, initials tile when no picture), app switcher button (44px, 3x3 dot glyph, `aria-label` "Apps"), gap 4px. The switcher appears only when `appsUrl` is non-null; while `GET /portal` loads or fails it is absent and the profile button does not move (it is right-aligned; the switcher is added to its left). Header `actions` slot is reserved for the later offline and sync indicator (phase 4), 44px.
- Phones (below the gate): none of this exists, no menu button, no switcher; the phone header is the screen's own (56px, title, Settings link).
- Brand: inline SVG mark 28px (root ring r5 in `accent` 2px stroke, three spokes ending in r1.8 filled dots; the glyph the empty tree state draws), then the name "Skill Tree" 17px semibold, not translated (a product name). The phase 4 icon file replaces the mark. The title never wraps (ellipsis), so no string can break the header.
- Skip link: widgets' own, first tab stop, targets `main`.
- Sidebar and rail height equal the region height: `calc(100dvh - var(--pw-header-h) - env(safe-area-inset-top))`, in both states, so the border runs the full height and the width change does not move anything vertically.

### Sidebar and rail
Expanded (224px, `--pw-sidebar-w`): padding 4px 8px; row 1 the toggle (44px row: chevron-left icon, label "Hide navigation"), a 1px `line` separator, then the entries. Rail (48px, `--pw-sidebar-rail-w`, 47px content box beside the 1px border, `padding-inline: 0`): the same rows as 44x44 icon buttons centred (1.5px each side), the separator 32px wide. The icon column is the same in both states: icon centre at x = 24px (expanded: sidebar padding 8 + item padding-start 6 + icon margin 2 + half of 20), so a click on the toggle does not move the icons horizontally.
- Row: 44px high, radius 8, gap 8, icon 20px, label 15px; text ellipsis after about 157px (207px content minus 6, 24, 8, 12).
- Toggle: always first, always at the inline start, `aria-expanded`, `aria-controls` the nav region, accessible name "Hide navigation" / "Show navigation" (existing labels, en/ru/uk). Expanded it also shows its label; in the rail it is icon only (chevron-right).
- Current item (leaf): `accent-soft` fill, `accent` icon and text, 600 weight, 3px inset bar at the inline start, `aria-current="page"`. Shape (the bar) plus fill plus weight, never colour alone. In the rail the same fill and bar on the 44px button.
- Section that contains the current item: a group entry in the rail carries the same fill and bar, `aria-current="true"` on the trigger; the open flyout marks the leaf with `aria-current="page"`. Expanded, the group is open with the leaf current (existing behaviour).
- Pressed: `surface-2`. Hover (only under `@media (hover: hover)`): `surface-2`. Nothing depends on hover.
- Tooltip (rail, supplementary): label bubble to the right of the icon, 13px semibold, `fg` fill with `bg` text, 8px radius, 4px 8px padding, shown on keyboard focus and on hover for mouse; never on touch (no hover on iOS: the toggle is the way to read the labels). Not shown while that entry's flyout is open. Names are always in the accessible name (`aria-label`/visually hidden text), the bubble is `aria-hidden`.

Icons for skills (24 viewBox, 2px stroke, `currentColor`, rounded caps and joins, rendered at 20px; same drawing language as the widgets icons and rwx):
| entry | glyph | path |
|---|---|---|
| Skill tree (`/`) | a root circle above two child circles joined by an elbow | `<circle cx="12" cy="5.5" r="2.5"/><circle cx="6" cy="18.5" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="M12 8v3.5M12 11.5H6V16M12 11.5h6V16"/>` |
| Settings (`/settings`) | the gear rwx already uses (`GearIcon`): ring r3 with eight ticks, same on every portal app | `<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>` |

The tree glyph differs from the brand mark on purpose (outline elbow versus ring and spokes) so the header and the first rail icon are not read as the same thing.

Fallback when `NavItem.icon` is missing: a 24px tile, radius 6, 1.5px `muted` border, the first letter of the label in 12px bold `muted` (first grapheme, upper case, `aria-hidden`; the visible and accessible name stay the label). It works for any script but two entries can share a letter (here "Skill tree" and "Settings" are both "S"), which is why skills supplies both icons. A group with a missing icon gets its own letter tile plus the chevron expanded.

Flyout (rail only; expanded shows the children inline as today):
- An entry with children is a disclosure button in the rail (`aria-expanded`, `aria-controls`, no `role="menu"`: the children are links inside a navigation landmark). Activate (click, tap, Enter, Space) or ArrowRight or ArrowDown: opens and moves focus to the first child. It never opens on hover (hover-open is hostile to touch and to small pointer errors).
- Popover: 12px radius, `surface`, 1px `line`, shadow, padding 8; to the right of the rail (4px gap), top aligned with its trigger, `min-width` 12rem (192px), `max-width` min(18rem, 100vw - rail - 1rem); title row (13px `muted`, the group label, `aria-hidden`) then 44px child rows; positioned `fixed` from the trigger rect (the rail may scroll and must not clip it) and clamped to the viewport minus the safe areas, flipping its top up when it would run past the bottom. Opens with a 120ms fade and 4px slide (none under reduced motion).
- Keyboard: ArrowDown and ArrowUp move between children (wrapping), ArrowLeft or Escape close and return focus to the trigger, Tab moves through the children and then on, closing the flyout when focus leaves it; Home and End first and last; choosing a child navigates, closes, and focus follows the route change to `main`. Outside pointerdown closes. Only one flyout is open at a time. One tab stop per rail entry (the rail has few entries); arrow-key roving between entries is not added.
- Touch: tap opens, tap outside or the trigger again closes; children are 44px rows.
Skills has two leaves and no groups, so the flyout is not exercised in the app; it is specified for the package and demoed in the prototype with `?fly=1` (a hypothetical "Reports" group, not shipped).

Requirements for the ui-widgets change (R1 to R12), with the status of the package as reconciled on 2026-12-03 (read from `ui-widgets/src/styles.css`, `RailNav.tsx`, `AppShell.tsx` and checked by its tests; "verified" means CSS and jsdom only, nothing was seen in a browser):
- R1 Rail keeps the sidebar's height (full region height both states). Status: met; `.pw-sidebar` has `height: calc(100dvh - var(--pw-header-h) - env(safe-area-inset-top))` for both states (it was a `max-height`, so the rail was shorter than the content-sized sidebar).
- R2 Rail width 3rem including the border, content 47px, `padding-inline: 0`. Status: met; `--pw-sidebar-rail-w` is `3rem` (the first rework used 3.25rem, reverted: 44px buttons fit in 47px), padding 0 except the left safe-area inset. The figures in "Measured map widths" stay valid (rail 48px).
- R3 `NavItem.icon` renders in the rail as the only visible content; leaf rows are links with accessible names. Status: met (`aria-label`, icon `aria-hidden`).
- R4 Group entries open a flyout as specified. Status: partly. Deviations kept in the package: menu button pattern (`aria-haspopup="menu"`, `role="menu"` and `menuitem`, not a disclosure of links); no title row; nested groups are flattened; Tab returns focus to the group icon and closes the flyout instead of walking through the children; the flyout closes on scroll or resize instead of following the trigger; size clamps are `min-width: 12rem` and `max-height: calc(100dvh - 1rem)`; 120ms pop animation off under reduced motion.
- R5 Current leaf or containing section highlighted in the rail (fill plus bar, `aria-current`). Status: met (`aria-current="page"` on a leaf, `"true"` on the group trigger; `accent-soft` fill plus 3px inset bar).
- R6 Toggle first, same column in both states, visible label expanded, icon only in the rail. Status: met after the rework (the toggle was icon only and right-aligned; now a row with the label, icon centre at 24px in both states: 8 sidebar padding + 4 item padding + 2 icon margin + 10, rail 23.5). Not done: the 1px separator under the toggle. Note: the arithmetic in the paragraph above (8 + 6 + 2 + 10) gives 26; the package uses item padding 4 so that the centre is 24.
- R7 Letter-tile fallback. Status: met (24px tile, radius 6, 1.5px `muted` border, 12px bold letter, `aria-hidden`; the current entry uses the `accent` colour).
- R8 Sidebar and rail apply `env(safe-area-inset-left)` (width grows by it) and `env(safe-area-inset-bottom)`. Status: met (verified by CSS only; needs a device with insets).
- R9 Flyout and tooltip use `position: fixed`, rail not `overflow: hidden`. Status: met after the rework (the flyout was absolute with `overflow: visible`; now fixed from the trigger's rect, clamped to the viewport bottom, and the rail scrolls with `overflow-y: auto`).
- R10 Tooltip on focus and hover only, `aria-hidden`. Status: met after the rework (the package used the native `title`; now one custom bubble, shown on mouse hover and on `:focus-visible`, hidden on leave, blur, click and Escape, not on touch, no animation).
- R11 Width transition 150ms `--pw-ease`, off under `prefers-reduced-motion`; the toggle never blocks on it. Status: met (nothing waits for `transitionend`).
- R12 Public CSS variables documented (`--pw-header-h`, `--pw-sidebar-w`, `--pw-sidebar-rail-w`); labels `showNavigation`/`hideNavigation` unchanged. Status: met (README, "Public CSS variables"; labels unchanged).

### Tree region and the camera
- Region: `h-[calc(100dvh-var(--pw-header-h,3.5rem)-env(safe-area-inset-top))] pb-[env(safe-area-inset-bottom)] pr-[env(safe-area-inset-right)] box-border overflow-hidden`; header plus region equal exactly `100dvh`, so the document never scrolls and wheel events belong to the map (add `overscroll-behavior: none` on the region). The bottom padding keeps the zoom buttons and the Legend button above the iPad home indicator.
- Safe-area ownership: below the gate the app frame (and the login page) pads all four insets, as `body` does today. At the gate and above the widgets header owns top, left and right, the sidebar owns left and bottom (R8), the region owns bottom and right; `body` padding is removed there. Desktop insets are 0; the cases that matter are an installed iPad PWA (about 24px top, 20px bottom) and an iPad or tablet with a side notch.
- The screen's own header (title, Settings link) exists below the gate only; from the gate up an `sr-only` `h1` "Skill tree" keeps the heading.
- Toggling the sidebar resizes the region, not the layout: the map's layout never depends on the viewport. The camera keeps the world point at the region's centre fixed (so the content moves by half the width change, 88px, not by all 176px), applied each frame during the 150ms width transition from the region's `ResizeObserver` (a transform update only); no re-fit, no filter reset; a selected item stays selected. Under reduced motion the width change is instant and so is the camera update. The Fit button is the way to re-fit.
- Opening the side panel (1024px and up) resizes the region the same way and follows the same rule.

### Measured map widths (CSS px, window minus sidebar minus panel; borders included in the sidebar width)
| window | expanded | rail (default below 1280) | expanded + panel | rail + panel |
|---|---|---|---|---|
| 768 | 544 | 720 | sheet | sheet |
| 820 (iPad portrait) | 596 | 772 | sheet | sheet |
| 1023 | 799 | 975 | sheet | sheet |
| 1024 | 800 | 976 | 460 | 636 |
| 1180 (iPad landscape) | 956 | 1132 | 616 | 792 |
| 1279 | 1055 | 1231 | 715 | 891 |
| 1280 (default expanded) | 1056 | 1232 | 716 | 892 |
| 1440 | 1216 | 1392 | 876 | 1052 |
Without the shell the map beside the panel at 1024 was 684. Effect of the default: at 768 to 1279 the user starts with 720 to 1231 (no panel) or 636 to 891 (panel); the worst default is 636 at 1024. The only way to see 460 is choosing expanded at exactly 1024 to 1099. Bound: if `ux-reviewer` rejects 460, the fallback (separate change, one constant in `useWide` of the tree state) is to show the side panel only when the region is at least 840px wide before the panel (map at least 500), i.e. window 1064px expanded or 888px rail; below that the sheet applies. Not adopted now (tree-ui stays as is).
Also measured at 390: the phone layout has no sidebar, map 390 wide as before; at 844x390 the phone layout applies (gate), map 844 wide by 334 high under the 56px header.

### Sheet and chrome
Below 1024px the detail is the modal sheet (tree-ui). With the shell the sheet and its scrim render through a portal to `body` (scrim z 70, sheet z 71, scrim `scrim` token), and every other `body` child is `inert` (the technique of `components/Dialog.tsx`), so Tab and VoiceOver cannot reach the header, the rail, a flyout (closed on open) or the map. Escape and the scrim close; focus returns to the item. Sheet bottom padding adds `env(safe-area-inset-bottom)`. Visual size unchanged (up to 85dvh; at 768 it is full width, at most 85% of the height).

### Strings: ru and uk at 768
System strings: nav "Дерево навыков" / "Дерево навичок" (14 characters, about 116px at 15px against 157px available), "Настройки" / "Налаштування" (9, 12 characters, about 75 to 100px), toggle "Скрыть навигацию" / "Сховати навігацію" (16 to 17, about 135px in the expanded row; the label is the whole row), "Показать навигацию" / "Показати навігацію" (18, rail tooltip at 13px about 125px, one line, `white-space: nowrap`), skip link "Перейти к содержимому" (21, a button-sized chip on focus, fits), profile menu "Вы вошли как" / "Ви увійшли як" and "Обліковий запис" (menu min 224px, name ellipsis), switcher "Нет доступных приложений" / "Немає доступних застосунків" (wraps in the 200px content, `pw-empty` has no nowrap). Header: the brand takes the rest (768 - 24 - 92 = 652px) and cannot wrap, so no locale can break it. Cyrillic is estimated at 8.3px per character at 15px; labels longer than about 19 Russian characters would ellipsize in the expanded sidebar (none today) and always have the title attribute equal to the full label; the rail never truncates (icons). User data (branch, group and node names) is not translated and not part of this check.

### States of the shell
| state | behaviour |
|---|---|
| loading `/me` | existing app loading screen (no chrome yet); no layout shift when the shell appears: header and region heights are fixed |
| loading `GET /portal` | switcher absent, profile button stays at the right edge |
| `apps.json` slow, failing or offline | the widgets' cached or fallback list ("Skill Tree" only, current marked); never blocks the shell |
| offline (phase 4) | the shell is static; the indicator goes into the header `actions` slot (44px, glyph plus text from md, never colour alone); until then the tree screen's own banner |
| sync pending and sync error (phase 4) | same slot: pending is a spinner glyph with text "Syncing", error a `danger` glyph and a tap target that opens the retry sheet; not designed further here |
| push denied | Settings only (phase 4), never the shell |
| tree empty | root circle and "Add branch" inside the region; rail and header unchanged |
| sidebar toggle failing to persist | works for the session, no message |
| sign-out | profile menu runs the logout flow; full navigation to the IdP; the shell is gone with the document |
| gate crossing (rotation of a tablet at 768) | remount: camera and filter reset, selection from URL kept |

### Dark mode and reduced motion
Header, rail, flyout and tooltip use the dark tokens through the widgets' own variables (no light flash: the tokens are on `:root` before first paint, and `color-scheme` follows). Tooltip inverts (`fg` fill, `bg` text) in both modes: 14:1 or better. Branch colours on the map are unchanged. Reduced motion: no sidebar width transition, no flyout fade, no chevron rotation, no sheet slide, camera updates instant; opacity-only fades remain allowed.

### About rows (Settings)
Order: App (version), Server (version and commit), Source code, Licence. "Source code": a 44px row, label left, a trailing external-link glyph, link to the repository constant, `target="_blank" rel="noopener noreferrer"`, accessible name "Source code, opens in a new tab" (ru "Исходный код, откроется в новой вкладке"; uk "Вихідний код, відкриється в новій вкладці"). "Licence": row with the value "AGPL-3.0-or-later" in `muted` ink (not interactive; ru "Лицензия", uk "Ліцензія"). At 390px both fit on one line (label about 90px, value about 140px in 326px); on wrapping the value moves under the label.

### Open points for ux-reviewer
1. Default rail below 1280 and expanded from it: right, or rail everywhere until chosen? Auto-follow before a choice may surprise on window resize.
2. Gate height clause 480px: does it send phones in landscape to the right layout, and is a tablet at 768x480 or a desktop window of that height acceptable on the phone layout?
3. 460px map for an explicit "expanded" at 1024 to 1099: accept, or adopt the region-width rule for the side panel.
4. Rail icons without text on touch: is the toggle label enough, or should a long-press show the label? (Currently no.)
5. Camera rule on toggle (keep the centre point): confirm over keeping the left edge or re-fitting.
6. Remount on a gate crossing (camera and filter reset), and phone landscape never showing the shell.
7. The gear for Settings follows rwx; the tree glyph is new. Check recognisability next to the brand mark.
8. Persistence per device and not per user on a shared device.
9. VoiceOver and keyboard checks of the flyout (not exercised by skills' own nav, only by the package demo), the tooltip not announced twice.
10. The prototype measurements (map W x H) in a real browser at 768, 1024, 1280, with `?inset=1`, and the ru and uk strings in the expanded sidebar.
