import type { components } from './schema'

export type Problem = components['schemas']['Problem']

type ProblemKey = 'validation' | 'unauthorized' | 'csrf' | 'not_found' | 'unknown'

/** A non-2xx API answer; the server only sends a stable `code`, the client translates it. */
export class ApiError extends Error {
  readonly key: ProblemKey

  constructor(problem: unknown) {
    super('api error')
    const code = (problem as Problem | undefined)?.code
    this.key =
      code === 'validation' || code === 'unauthorized' || code === 'csrf' || code === 'not_found' ? code : 'unknown'
  }
}

/** The translation key for any thrown error: a problem code, or the network when fetch itself failed. */
export function errorKey(error: unknown): `errors.${ProblemKey | 'network'}` {
  if (error instanceof ApiError) return `errors.${error.key}`
  return error instanceof TypeError ? 'errors.network' : 'errors.unknown'
}
