import type { Theme } from '..'
import { defineLook } from '../look'
import { FACE, STILL } from './still'

export const anchors = {
  'surface-0': '#0f0f11',
  'surface-1': '#16181a',
  'surface-2': '#1e2023',
  'surface-3': '#26282b',
  'text-primary': '#eceff6',
  'text-secondary': '#c6ccd7',
  'text-muted': '#9fa6b4',
}

export const { look, problems } = defineLook({
  name: 'ferrofluid',
  label: 'Ferrofluid',
  anchors,
  roles: { accent: '#a9b8d0', danger: '#ea626a', success: '#6fcb8c', warning: '#e4af52', pro: '#b0a0f0' },
  glass: 0.76,
  voice: { wave: 'triangle', done: ['C4', 'G4', 'C5'], ask: ['G3', 'C4'], error: ['C3', 'F#2'] },
})

export const ferrofluid: Theme = {
  label: 'Ferrofluid',
  hint: 'a black magnetic liquid that stands up in spikes',
  look,
  face: FACE,
  draw: ({ Shader, Svg }, signals) => (
    <Shader module="./scene.ts" values={signals}>
      <Svg source={STILL} alt="A black liquid with spikes" />
    </Shader>
  ),
}
