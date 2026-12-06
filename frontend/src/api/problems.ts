import type { components } from './schema'

export type Problem = components['schemas']['Problem']

const CODES = [
  'validation',
  'unauthorized',
  'csrf',
  'not_found',
  'invalid_transition',
  'predecessors_not_done',
  'has_successors',
  'edge_violates_invariant',
  'would_create_cycle',
  'last_incoming_edge',
  'recursive_required',
  'subtree_has_outside_edges',
  'root_not_deletable',
  'invalid_date',
  'reopen_blocked_by_successors',
  'terminal_node_frozen',
  'version_conflict',
  'id_conflict',
  'limit_reached',
  'payload_too_large',
] as const

export type ProblemKey = (typeof CODES)[number] | 'unknown'

/** A non-2xx API answer; the server only sends a stable `code`, the client translates it. */
export class ApiError extends Error {
  readonly key: ProblemKey
  /** The problem body, so flows can read `itemIds`, `edges` and field `errors`. */
  readonly problem: Problem | undefined

  constructor(problem: unknown) {
    super('api error')
    this.problem = problem as Problem | undefined
    const code = this.problem?.code
    this.key = CODES.find((c) => c === code) ?? 'unknown'
  }
}

/** The translation key for any thrown error: a problem code (a rejected name has its own text), or the network when fetch itself failed. */
export function errorKey(error: unknown): `errors.${ProblemKey | 'network' | 'validation_title'}` {
  if (error instanceof ApiError)
    return error.key === 'validation' && error.problem?.errors?.some((e) => e.field === 'title')
      ? 'errors.validation_title'
      : `errors.${error.key}`
  return error instanceof TypeError ? 'errors.network' : 'errors.unknown'
}
