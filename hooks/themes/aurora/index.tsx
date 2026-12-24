import type { Theme } from '..'
import { defineLook } from '../look'
import { FACE, STILL } from './still'

export const anchors = {
  'surface-0': '#0a101c',
  'surface-1': '#101828',
  'surface-2': '#162032',
  'surface-3': '#1b263a',
  'text-primary': '#eaf1f8',
  'text-secondary': '#c0ccda',
  'text-muted': '#95a5b8',
}

// Night only: the lights need the dark.
export const { look, problems } = defineLook({
  name: 'aurora',
  label: 'Aurora',
  anchors,
  roles: { accent: '#4fc3a1', danger: '#e5616a', success: '#6fcf8a', warning: '#e0a84e', pro: '#a58bf0' },
  glass: 0.78,
  voice: { wave: 'bell', done: ['E5', 'G#5', 'B5'], ask: ['B4', 'E5'], error: ['E4', 'C4'] },
})

export const aurora: Theme = {
  label: 'Aurora',
  hint: 'northern lights in a dark sky',
  look,
  face: FACE,
  draw: ({ Shader, Svg }, signals) => (
    <Shader module="./scene.ts" values={signals}>
      <Svg source={STILL} alt="Green northern lights in a dark sky" />
    </Shader>
  ),
}
