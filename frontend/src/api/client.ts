import { createCsrfMiddleware, readCookie } from '@davydov-vyacheslav/widgets'
import createClient from 'openapi-fetch'
import type { paths } from './schema'

export { readCookie }

/** Called when any API call answers 401; the identity gate turns it into the signed-out state. */
let unauthorizedHandler: () => void = () => {}
export function onUnauthorized(handler: () => void): void {
  unauthorizedHandler = handler
}

export const api = createClient<paths>({
  // an absolute origin keeps Request construction valid outside a browser page too
  baseUrl: window.location.origin,
  // looked up per call so tests can replace global fetch
  fetch: (request) => globalThis.fetch(request),
})
// the CSRF header on unsafe requests and the 401 hook come from the widgets package
api.use(createCsrfMiddleware({ onUnauthorized: () => unauthorizedHandler() }))
