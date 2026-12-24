import type { Theme } from '..'
import { defineLook } from '../look'
import { FACE, STILL } from './still'

export const anchors = {
  'surface-0': '#06121a',
  'surface-1': '#0b1b25',
  'surface-2': '#102430',
  'surface-3': '#152c39',
  'text-primary': '#e6f4f6',
  'text-secondary': '#b9d0d6',
  'text-muted': '#8caab3',
}

// No daylight reaches this deep.
export const { look, problems } = defineLook({
  name: 'abyss',
  label: 'Abyss',
  anchors,
  roles: { accent: '#3cc0c6', danger: '#e8616a', success: '#5fcf98', warning: '#e3ab50', pro: '#9a90f2' },
  glass: 0.78,
  voice: { wave: 'sine', done: ['A4', 'E5', 'A5'], ask: ['E4', 'A4'], error: ['A3', 'F3'] },
})

export const abyss: Theme = {
  label: 'Abyss',
  hint: 'light from above, fading into black water',
  look,
  face: FACE,
  draw: ({ Shader, Svg }, signals) => (
    <Shader module="./scene.ts" values={signals}>
      <Svg source={STILL} alt="Faint light falling into a deep sea" />
    </Shader>
  ),
}
