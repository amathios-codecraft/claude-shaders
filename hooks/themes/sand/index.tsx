import type { Theme } from '..'
import { defineLook } from '../look'
import { FACE, STILL } from './still'

export const anchors = {
  'surface-0': '#12100d',
  'surface-1': '#1b1915',
  'surface-2': '#25211c',
  'surface-3': '#2e2924',
  'text-primary': '#f6f2ec',
  'text-secondary': '#d7d0c6',
  'text-muted': '#b4ab9f',
}

export const { look, problems } = defineLook({
  name: 'sand',
  label: 'Sand',
  anchors,
  roles: { accent: '#dcae74', danger: '#ea626a', success: '#6fcb8c', warning: '#e4af52', pro: '#b6a0ea' },
  glass: 0.78,
  voice: { wave: 'triangle', done: ['E4', 'A4', 'B4'], ask: ['B3', 'E4'], error: ['E3', 'A#2'] },
})

export const sand: Theme = {
  label: 'Sand',
  hint: 'fifty thousand grains blowing by',
  look,
  face: FACE,
  draw: ({ Shader, Svg }, signals) => (
    <Shader module="./scene.ts" values={signals}>
      <Svg source={STILL} alt="Fine sand drifting in the dark" />
    </Shader>
  ),
}
