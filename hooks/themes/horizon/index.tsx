import type { Theme } from '..'
import { defineLook } from '../look'
import { FACE, STILL } from './still'

export const anchors = {
  'surface-0': '#090b14',
  'surface-1': '#10131f',
  'surface-2': '#171b29',
  'surface-3': '#1d2232',
  'text-primary': '#eceef8',
  'text-secondary': '#c3c8db',
  'text-muted': '#98a0b8',
}

// Space.
export const { look, problems } = defineLook({
  name: 'horizon',
  label: 'Event Horizon',
  anchors,
  roles: { accent: '#7fa6f2', danger: '#ea626b', success: '#69c992', warning: '#e0a94f', pro: '#b08cf2' },
  glass: 0.76,
  voice: { wave: 'bell', done: ['C5', 'G5', 'D6'], ask: ['G4', 'C5'], error: ['C4', 'G#3'] },
})

export const horizon: Theme = {
  label: 'Event Horizon',
  hint: 'a black hole, its disk and the stars it bends',
  look,
  face: FACE,
  draw: ({ Shader, Svg }, signals) => (
    <Shader module="./scene.ts" values={signals}>
      <Svg source={STILL} alt="A black hole with a bright disk" />
    </Shader>
  ),
}
