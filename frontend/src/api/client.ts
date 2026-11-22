import createClient, { type Middleware } from 'openapi-fetch'
import type { paths } from './schema'

/** Called when any API call answers 401; the identity gate turns it into the signed-out state. */
let unauthorizedHandler: () => void = () => {}
export function onUnauthorized(handler: () => void): void {
  unauthorizedHandler = handler
}

export function readCookie(name: string): string | undefined {
  const match = document.cookie.split('; ').find((c) => c.startsWith(`${name}=`))
  return match ? decodeURIComponent(match.slice(name.length + 1)) : undefined
}

const csrf: Middleware = {
  onRequest({ request }) {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      const token = readCookie('XSRF-TOKEN')
      if (token) request.headers.set('X-XSRF-TOKEN', token)
    }
    return request
  },
  onResponse({ response }) {
    if (response.status === 401) unauthorizedHandler()
    return response
  },
}

export const api = createClient<paths>({
  // an absolute origin keeps Request construction valid outside a browser page too
  baseUrl: window.location.origin,
  // looked up per call so tests can replace global fetch
  fetch: (request) => globalThis.fetch(request),
})
api.use(csrf)
