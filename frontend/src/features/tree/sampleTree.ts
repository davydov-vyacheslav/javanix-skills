import type { BranchColor, Edge, Tree, TreeItem } from './queries'

/**
 * The sample tree a new user gets, as static data for the login page background (there is no API before sign-in).
 * It mirrors `backend/src/main/java/com/javanix/skill/tree/sample/SampleTreeListener.java`: same titles, structure,
 * statuses and edges, in the same creation order. Keep the two in step by hand; this is not generated. Dates are left
 * out on purpose (the backend's are relative to the sign-up day and nothing here shows them).
 */
type Status = NonNullable<TreeItem['status']>

function build(): Tree {
  const items: TreeItem[] = []
  const edges: Edge[] = []
  const add = (
    parent: TreeItem | null,
    kind: TreeItem['kind'],
    title: string,
    status: Status | null,
    color: BranchColor | null,
  ) => {
    const n = items.length + 1
    items.push({
      id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
      kind,
      parentId: parent?.id ?? null,
      title,
      color,
      effectiveColor: color ?? parent?.effectiveColor ?? null,
      createdAt: new Date(Date.UTC(2026, 0, 1) + n * 1000).toISOString(),
      version: 0,
      status,
      deadline: null,
      startedOn: null,
      completedOn: null,
      archivedOn: null,
      details: null,
    })
    return items[n - 1]!
  }
  const branch = (parent: TreeItem, title: string, color: BranchColor) => add(parent, 'group', title, null, color)
  const group = (parent: TreeItem, title: string) => add(parent, 'group', title, null, null)
  /** A task; without predecessors it hangs on the entry edge from its parent group, like the API does. */
  const task = (parent: TreeItem, title: string, status: Status, ...predecessors: TreeItem[]) => {
    const node = add(parent, 'node', title, status, null)
    for (const p of predecessors.length > 0 ? predecessors : [parent])
      edges.push({ predecessorId: p.id, successorId: node.id })
    return node
  }

  const root = add(null, 'group', 'Root', null, null)

  const sport = branch(root, 'Sport', 'green')
  const aikido = group(sport, 'Aikido')
  const dan1 = task(aikido, '1 dan', 'done')
  const dan2 = task(aikido, '2 dan', 'done', dan1)
  const dan3 = task(aikido, '3 dan', 'active', dan2)
  task(aikido, '4 dan', 'not_started', dan3)
  const running = group(sport, 'Running')
  const km5 = task(running, '5 km', 'done')
  const km10 = task(running, '10 km', 'active', km5)
  const km21 = task(running, '21 km', 'not_started', km10)
  task(running, '42 km', 'not_started', km21)

  const soft = branch(root, 'Soft skills', 'blue')
  const languages = group(soft, 'Languages')
  const english = group(languages, 'English')
  const b1 = task(english, 'B1', 'done')
  const b2 = task(english, 'B2', 'active', b1)
  task(english, 'C1', 'not_started', b2)
  task(group(languages, 'Spanish'), 'A1', 'active')
  task(soft, 'Diction', 'not_started')

  const certifications = branch(root, 'Certifications', 'amber')
  const cloud = group(certifications, 'Cloud')
  const foundations = task(cloud, 'Foundations', 'done')
  const associate = task(cloud, 'Associate', 'active', foundations)
  task(cloud, 'Professional', 'not_started', associate)

  const projects = branch(root, 'Projects', 'purple')
  const plan = task(projects, 'Plan a side project', 'done')
  task(projects, 'Build a prototype', 'active', plan)
  task(projects, 'Old idea', 'archived')

  return { items, edges }
}

export const SAMPLE_TREE: Tree = build()
