import { vi } from 'vitest'
import type { components } from '../api/schema'

type Me = components['schemas']['Me']
type UserSettings = components['schemas']['UserSettings']

export interface Call {
  method: string
  path: string
  body: unknown
  headers: Headers
}

export interface MockOptions {
  me?: Me | null
  settings?: Partial<UserSettings>
  info?: { version: string; commit: string }
  settingsStatus?: number
  deleteStatus?: number
  exportStatus?: number
}

export interface MockApi {
  calls: Call[]
  me: Me | null
  settings: UserSettings
  count: (method: string, path: string) => number
  patches: () => unknown[]
}

const problem = (status: number, code: string) =>
  new Response(JSON.stringify({ title: code, status, code }), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  })

const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } })

export const ADA: Me = { id: '11111111-1111-4111-8111-111111111111', displayName: 'Ada Lovelace', avatarUrl: null }

/** A stateful stand-in for the server; replaces global fetch for the test. */
export function mockApi(options: MockOptions = {}): MockApi {
  const state: MockApi = {
    calls: [],
    me: options.me === undefined ? ADA : options.me,
    settings: {
      userId: ADA.id,
      timezone: 'UTC',
      locale: 'en',
      createdAt: '2026-11-22T10:00:00Z',
      updatedAt: '2026-11-22T10:00:00Z',
      ...options.settings,
    },
    count: (method, path) => state.calls.filter((c) => c.method === method && c.path === path).length,
    patches: () => state.calls.filter((c) => c.method === 'PATCH').map((c) => c.body),
  }

  vi.stubGlobal('fetch', async (request: Request) => {
    const path = new URL(request.url).pathname
    const body = request.method === 'PATCH' ? await request.clone().json() : undefined
    state.calls.push({ method: request.method, path, body, headers: request.headers })
    const route = `${request.method} ${path}`

    switch (route) {
      case 'GET /api/v1/me':
        return state.me ? json(state.me) : problem(401, 'unauthorized')
      case 'GET /api/v1/settings':
        return options.settingsStatus ? problem(options.settingsStatus, 'unknown') : json(state.settings)
      case 'PATCH /api/v1/settings':
        state.settings = { ...state.settings, ...(body as Partial<UserSettings>) }
        return json(state.settings)
      case 'GET /api/v1/info':
        return json(options.info ?? { version: 'dev', commit: 'unknown' })
      case 'POST /api/v1/auth/logout':
        state.me = null
        return new Response(null, { status: 204 })
      case 'DELETE /api/v1/me':
        if (options.deleteStatus && options.deleteStatus !== 204) return problem(options.deleteStatus, 'unknown')
        state.me = null
        return new Response(null, { status: 204 })
      case 'GET /api/v1/me/export':
        if (options.exportStatus) return problem(options.exportStatus, 'unknown')
        return new Response('{"user":{}}', {
          headers: {
            'Content-Type': 'application/json',
            'Content-Disposition': 'attachment; filename="export-2026-11-22.json"',
          },
        })
      default:
        return problem(404, 'not_found')
    }
  })
  return state
}

/** The device the app runs on: preferred languages and IANA zone. */
export function setDevice(languages: string[], timeZone: string): void {
  Object.defineProperty(navigator, 'languages', { value: languages, configurable: true })
  Object.defineProperty(navigator, 'language', { value: languages[0], configurable: true })
  const original = Intl.DateTimeFormat.prototype.resolvedOptions
  vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockImplementation(function (this: Intl.DateTimeFormat) {
    return { ...original.call(this), timeZone }
  })
}
