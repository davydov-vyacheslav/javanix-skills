/** How many open modals made each element inert; an element someone else made inert is never touched. */
const holds = new Map<Element, number>()

/**
 * Makes everything in `body` except `overlay` and live status regions inert (focus and assistive technology cannot
 * leave a modal; `aria-modal` alone does not stop Tab). Reference-counted, so overlapping modals are safe: an element
 * becomes interactive again only when every modal that covered it has closed. Returns the release function.
 */
export function inertOutside(overlay: Element | null): () => void {
  const covered = [...document.body.children].filter(
    (el) => el !== overlay && !el.matches('[role="status"]') && (holds.has(el) || !el.hasAttribute('inert')),
  )
  covered.forEach((el) => {
    holds.set(el, (holds.get(el) ?? 0) + 1)
    el.setAttribute('inert', '')
  })
  return () =>
    covered.forEach((el) => {
      const left = (holds.get(el) ?? 1) - 1
      if (left > 0) return holds.set(el, left)
      holds.delete(el)
      el.removeAttribute('inert')
    })
}
