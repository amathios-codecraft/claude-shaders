import type { Theme } from '..'
import { defineLook } from '../look'
import { FACE, STILL } from './still'

export const anchors = {
  'surface-0': '#120c14',
  'surface-1': '#1c131e',
  'surface-2': '#251a28',
  'surface-3': '#2e2131',
  'text-primary': '#f4ecf6',
  'text-secondary': '#d4c6d7',
  'text-muted': '#b09fb4',
}

export const { look, problems } = defineLook({
  name: 'smoke',
  label: 'Smoke',
  anchors,
  roles: { accent: '#c987ee', danger: '#ea626a', success: '#6fcb8c', warning: '#e4af52', pro: '#e88fc0' },
  glass: 0.78,
  voice: { wave: 'sine', done: ['E4', 'B4', 'G5'], ask: ['E4', 'A4'], error: ['E3', 'C3'] },
})

export const smoke: Theme = {
  label: 'Smoke',
  hint: 'soft plumes of colored smoke',
  look,
  face: FACE,
  draw: ({ Shader, Svg }, signals) => (
    <Shader module="./scene.ts" values={signals}>
      <Svg source={STILL} alt="Violet smoke curling" />
    </Shader>
  ),
}
