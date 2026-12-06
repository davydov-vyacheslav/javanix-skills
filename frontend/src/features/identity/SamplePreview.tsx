import { useMemo } from 'react'
import { fitCam } from '../tree/camera'
import { visibleLabels } from '../tree/declutter'
import { BranchList } from '../tree/BranchList'
import { layoutRadial } from '../tree/layout'
import { MapScene } from '../tree/MapScene'
import { buildModel } from '../tree/model'
import { SAMPLE_TREE } from '../tree/sampleTree'

/** The map is laid out and fitted for this size once; the svg scales it to the viewport (`slice`: it always covers). */
const SIZE = { w: 1200, h: 760 }
const NONE: ReadonlySet<string> = new Set()
const NO_STOP = ''

/**
 * A faded, read-only picture of the sample tree behind the sign-in card, from the static fixture: the real
 * `MapScene` and `BranchList`, no camera, no handlers, no network. Hidden from assistive technology and from focus.
 */
export default function SamplePreview() {
  const { model, layout, cam, today } = useMemo(() => {
    const model = buildModel(SAMPLE_TREE)
    const layout = layoutRadial(model)
    return { model, layout, cam: fitCam(layout, SIZE), today: new Date().toISOString().slice(0, 10) }
  }, [])
  const shown = useMemo(() => visibleLabels(layout, cam.k, NONE), [layout, cam.k])

  return (
    <div
      aria-hidden="true"
      inert
      className="bg-bg pointer-events-none fixed inset-0 flex overflow-hidden opacity-30 blur-[2px] select-none motion-reduce:blur-none [@media(prefers-reduced-transparency:reduce)]:hidden"
    >
      <div className="border-line bg-surface hidden w-56 shrink-0 border-r lg:block">
        <BranchList model={model} today={today} currentId={undefined} onGo={() => undefined} />
      </div>
      <svg
        viewBox={`0 0 ${SIZE.w} ${SIZE.h}`}
        preserveAspectRatio="xMidYMid slice"
        className="block min-w-0 flex-1"
        focusable="false"
      >
        <g transform={`translate(${cam.x} ${cam.y}) scale(${cam.k})`}>
          <MapScene
            layout={layout}
            model={model}
            today={today}
            k={cam.k}
            selectedId={null}
            selectedEdge={null}
            armedId={null}
            currentId={NO_STOP}
            shown={shown}
            debug={false}
            connect={null}
          />
        </g>
      </svg>
    </div>
  )
}
