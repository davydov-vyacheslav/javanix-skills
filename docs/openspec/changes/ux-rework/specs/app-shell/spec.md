# app-shell specification (delta: ux-rework, package 4)

## ADDED Requirements

### Requirement: Login background
The login page SHALL show behind the sign-in card a faded, read-only preview of the default sample tree, drawn by the same map scene and branch list as the tree screen from a static English client fixture that mirrors the backend sample dataset (no API call, no translation). The preview SHALL be semi-transparent (about 0.3 opacity), SHALL NOT be interactive, focusable, selectable or exposed to assistive technology (`aria-hidden`, `inert`, no pointer events), SHALL NOT animate, SHALL be hidden under `prefers-reduced-transparency`, and SHALL fit the viewport without horizontal scroll (the branch list from 1024px, the map alone below). It SHALL load lazily so the first paint of the login page does not wait for it, and the page SHALL be the plain background until it is ready. The sign-in text and button SHALL sit on an opaque card so their contrast meets the design tokens in both themes.

#### Scenario: Screen reader
- WHEN a signed-out visitor opens the login page
- THEN the accessibility tree holds only the sign-in card and its link, and the page makes no request except `GET /me`

#### Scenario: Slow load
- WHEN the preview chunk is not yet loaded
- THEN the login page shows the card on the plain background

## MODIFIED Requirements

### Requirement: Shared shell from md up
The sentence on the navigation entries of the base requirement now reads: the left navigation holds the root as the topmost entry (flat, no nesting), then one entry per branch of the tree (see tree-ui, "Branch list"), then Settings (`/settings`); there is no "Skill Tree" entry. The branch entries are built from the tree query cache, activating one asks the tree screen to move the camera (opening the tree screen first from settings). The root entry moves the camera to the whole map (opening the tree screen first from settings).

#### Scenario: Navigation entries
- WHEN the signed-in app is shown from 768 by 480
- THEN the navigation lists the root first, then the branches and Settings, and no "Skill Tree" entry

## Known gaps
- A failed load of the preview chunk is not caught (no error boundary exists in the app, the same as for the lazy tree screen).
- The faded look, the blur cost on older phones and the card over the picture in light and dark are unchecked on a real device; contrast is by design tokens only.
- The fixture is kept in step with `SampleTreeListener` by hand; its test guards the shape, not equality with the backend.
