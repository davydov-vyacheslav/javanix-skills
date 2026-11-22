# Design system (phase 1)

Mobile-first PWA-style UI; phase 1 has two screens: login and settings. Later screens reuse these tokens.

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
