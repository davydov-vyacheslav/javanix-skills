import type { BranchColor, Edge, Tree, TreeItem } from './queries'

type Status = NonNullable<TreeItem['status']>

/** Test data for the layout: items are created in the order they are declared, entry nodes get the entry edge of the real API. */
export function treeBuilder() {
  let n = 0
  const items: TreeItem[] = []
  const edges: Edge[] = []
  const colors = new Map<string, string | null>()
  const add = (parent: TreeItem | null, kind: 'group' | 'node', title: string, color: BranchColor | null = null) => {
    n++
    const effective = color ?? (parent ? (colors.get(parent.id) ?? null) : null)
    const item: TreeItem = {
      id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
      kind,
      parentId: parent?.id ?? null,
      title,
      color,
      effectiveColor: effective,
      createdAt: new Date(Date.UTC(2026, 0, 1) + n * 1000).toISOString(),
      version: 0,
      status: kind === 'node' ? 'not_started' : null,
      deadline: null,
      startedOn: null,
      completedOn: null,
      archivedOn: null,
      details: null,
    }
    colors.set(item.id, effective)
    items.push(item)
    return item
  }
  const link = (a: TreeItem, b: TreeItem) => edges.push({ predecessorId: a.id, successorId: b.id })
  const root = add(null, 'group', 'Root')
  const api = {
    root,
    branch: (title: string, color: BranchColor) => add(root, 'group', title, color),
    group: (parent: TreeItem, title: string) => add(parent, 'group', title),
    node: (parent: TreeItem, title: string, status: Status = 'not_started', ...preds: TreeItem[]) => {
      const node = add(parent, 'node', title)
      node.status = status
      if (preds.length === 0) link(parent, node)
      for (const p of preds) link(p, node)
      return node
    },
    link,
    /** A chain under `parent`: one letter per node, d done, a active, t not started, x archived. */
    seg: (parent: TreeItem, titles: string[], pred: TreeItem | null, st: string) => {
      let prev = pred
      return titles.map((t, i) => {
        const status = ({ d: 'done', a: 'active', x: 'archived' } as Record<string, Status>)[st[i]!] ?? 'not_started'
        const node = api.node(parent, t, status, ...(prev ? [prev] : []))
        prev = node
        return node
      })
    },
    find: (title: string) => items.find((i) => i.title === title && i.kind === 'node')!,
    tree: (): Tree => ({ items, edges }),
  }
  return api
}

/** The real sample tree plus two cross-branch links (prototype dataset "Demo"). */
export function demoTree(): Tree {
  const B = treeBuilder()
  const sport = B.branch('Sport', 'green')
  const aikido = B.group(sport, 'Aikido')
  B.seg(aikido, ['1 dan', '2 dan', '3 dan', '4 dan'], null, 'dda')
  const running = B.group(sport, 'Running')
  B.seg(running, ['5 km', '10 km', '21 km', '42 km'], null, 'dat')
  const soft = B.branch('Soft skills', 'blue')
  const lang = B.group(soft, 'Languages')
  const eng = B.group(lang, 'English')
  const [, b2] = B.seg(eng, ['B1', 'B2', 'C1'], null, 'dat')
  B.node(B.group(lang, 'Spanish'), 'A1', 'active')
  const diction = B.node(soft, 'Diction')
  const cert = B.branch('Certifications', 'amber')
  const cloud = B.group(cert, 'Cloud')
  const [, , pro] = B.seg(cloud, ['Foundations', 'Associate', 'Professional'], null, 'dat')
  const projects = B.branch('Projects', 'purple')
  const [, proto] = B.seg(projects, ['Plan a side project', 'Build a prototype'], null, 'da')
  B.node(projects, 'Old idea', 'archived')
  B.link(proto!, pro!)
  B.link(b2!, diction)
  return B.tree()
}

/** Groups in groups in groups, single-node and empty groups, long names, links across branches ("Nesting"). */
export function nestingTree(): Tree {
  const B = treeBuilder()
  const sport = B.branch('Sport', 'green')
  B.node(sport, 'Stretch daily', 'active')
  const train = B.group(sport, 'Training')
  const warm = B.node(train, 'Warm-up', 'done')
  const run = B.group(train, 'Running')
  const [, r10] = B.seg(run, ['5 km', '10 km'], null, 'da')
  B.seg(run, ['21 km', 'Half race'], r10!, 'tt')
  const trail = B.node(run, 'Trail 15k', 'not_started', r10!)
  const str = B.group(train, 'Strength & mobility')
  const push = B.group(B.group(str, 'Upper body'), 'Push-ups')
  const [wall] = B.seg(push, ['Wall', 'Knee', 'Full'], null, 'dat')
  const squat = B.node(B.group(str, 'Lower body'), 'Squat')
  const soft = B.branch('Soft skills', 'blue')
  B.node(soft, 'Diction')
  const lang = B.group(soft, 'Languages')
  const [b1] = B.seg(B.group(lang, 'English'), ['B1', 'B2', 'C1'], null, 'dat')
  B.node(B.group(lang, 'Spanish'), 'A1', 'active')
  B.node(B.group(lang, 'German'), 'A1 DE')
  B.group(lang, 'Idioms')
  B.node(B.group(soft, 'Public speaking club'), 'Prepare 5 min talk')
  const cert = B.branch('Certifications', 'amber')
  B.node(cert, 'Pick a vendor', 'done')
  const cloud = B.group(cert, 'Cloud certification')
  const assoc = B.group(B.group(cloud, 'AWS'), 'Associate')
  const [, exam] = B.seg(assoc, ['Practice test', 'Exam'], null, 'at')
  B.node(B.group(cloud, 'Azure'), 'Fundamentals')
  B.group(cert, 'Security')
  const pr = B.branch('Projects', 'purple')
  B.node(pr, 'Tidy desk')
  B.node(pr, 'Emergency fund plan')
  B.node(pr, 'Idea list', 'done')
  const side = B.group(pr, 'Side projects')
  B.node(side, 'Brainstorm', 'done')
  const app = B.group(side, 'App')
  const [plan] = B.seg(app, ['Plan', 'Prototype', 'Ship'], null, 'dat')
  const landing = B.node(app, 'Landing page', 'not_started', plan!)
  B.node(B.group(side, 'Blog'), 'First post')
  const health = B.branch('Health', 'red')
  const checkup = B.node(health, 'Check-up', 'done')
  B.node(health, 'Annual blood tests')
  B.seg(B.group(B.group(health, 'Sleep'), 'Routine'), ['Fixed hour', 'No screens', '7 hours'], null, 'dat')
  B.link(warm, exam!)
  B.link(b1!, landing)
  B.link(checkup, trail)
  B.link(wall!, squat)
  return B.tree()
}

/** Six branches, a 12-node chain, a 20-book reading list in nested groups ("Worst case"). */
export function worstTree(): Tree {
  const B = treeBuilder()
  const sport = B.branch('Sport', 'green')
  B.seg(
    B.group(sport, 'Marathon plan'),
    [
      'Walk 30 min',
      'Run 1 km',
      'Run 3 km',
      'Run 5 km',
      'Run 8 km',
      'Run 10 km',
      'Run 13 km',
      'Run 16 km',
      'Run 21 km',
      'Run 30 km',
      'Run 36 km',
      'Marathon',
    ],
    null,
    'ddddda' + 'tttttt',
  )
  const trail = B.group(sport, 'Trail running')
  const t = B.seg(trail, ['Trail 5 km', 'Trail 10 km'], null, 'da')
  B.seg(trail, ['Trail 21 km', 'Trail 30 km'], t[1]!, 'tt')
  B.seg(trail, ['Night trail', 'Ultra'], t[1]!, 'tt')
  B.seg(B.group(sport, 'Aikido'), ['6 kyu', '5 kyu', '4 kyu', '3 kyu'], null, 'ddat')
  const gym = B.group(sport, 'Gym')
  B.seg(B.group(gym, 'Strength'), ['Squat', 'Squat 60 kg', 'Squat 100 kg'], null, 'dat')
  B.seg(B.group(gym, 'Mobility'), ['Splits', 'Full split'], null, 'tt')
  B.node(sport, 'Stretch daily', 'active')
  const soft = B.branch('Soft skills', 'blue')
  const lang = B.group(soft, 'Languages')
  const eng = B.group(lang, 'English')
  const [, e2] = B.seg(eng, ['A2', 'B1'], null, 'dd')
  B.seg(eng, ['B2', 'C1', 'C2'], e2!, 'att')
  B.seg(eng, ['Business', 'Legal'], e2!, 'tt')
  B.seg(B.group(lang, 'Spanish'), ['A1', 'A2', 'B1'], null, 'dat')
  B.seg(B.group(lang, 'German'), ['A1', 'A2', 'B1'], null, 'att')
  const diction = B.node(soft, 'Diction')
  B.seg(B.group(B.group(soft, 'Speaking'), 'Pitching'), ['Outline', 'Rehearse', 'Deliver'], null, 'dat')
  const reading = B.branch('Reading', 'teal')
  const list = B.group(reading, 'Reading list')
  const sts: Status[] = [
    'done',
    'done',
    'active',
    'not_started',
    'not_started',
    'archived',
    'done',
    'not_started',
    'not_started',
    'active',
    'not_started',
    'not_started',
    'done',
    'not_started',
    'not_started',
    'not_started',
    'archived',
    'not_started',
    'not_started',
    'not_started',
  ]
  const book = (g: ReturnType<typeof B.group>, i: number) => B.node(g, `Book ${i + 1}`, sts[i % 20])
  const fic = B.group(list, 'Fiction')
  for (let i = 0; i < 5; i++) book(fic, i)
  B.seg(fic, ['Saga 1', 'Saga 2', 'Saga 3'], null, 'dat')
  const nf = B.group(list, 'Non-fiction')
  B.seg(nf, ['Intro', 'Core', 'Advanced'], null, 'dat')
  B.seg(nf, ['Hist 1', 'Hist 2', 'Hist 3'], null, 'ttt')
  const classics = B.group(list, 'Classics')
  for (let i = 5; i < 11; i++) book(classics, i)
  const cert = B.branch('Certifications', 'amber')
  B.seg(B.group(B.group(cert, 'Cloud'), 'AWS'), ['Foundations', 'Associate', 'Professional'], null, 'dat')
  B.seg(B.group(cert, 'Security'), ['Basics', 'Analyst', 'Engineer', 'Architect'], null, 'attt')
  const pr = B.branch('Projects', 'purple')
  B.seg(pr, ['Plan a side project', 'Build a prototype', 'Ship it'], null, 'dat')
  B.node(pr, 'Write a blog post')
  B.node(pr, 'Old idea', 'archived')
  B.node(pr, 'Open source patch')
  const fin = B.branch('Finance', 'pink')
  B.seg(
    B.group(fin, 'Savings'),
    ['Budget', 'Emergency fund', '1 year buffer', 'House deposit', 'Mortgage'],
    null,
    'ddatt',
  )
  B.seg(B.group(fin, 'Investing'), ['Read basics', 'Open account', 'First ETF'], null, 'ttt')
  B.link(B.find('C2'), B.find('Architect'))
  B.link(B.find('Marathon'), diction)
  B.link(B.find('Build a prototype'), B.find('Open account'))
  return B.tree()
}
