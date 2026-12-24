import type { Theme } from '..'
import { defineLook } from '../look'
import { FACE, STILL } from './still'

export const anchors = {
  'surface-0': '#090d16',
  'surface-1': '#101521',
  'surface-2': '#161c2c',
  'surface-3': '#1c2436',
  'text-primary': '#eceff6',
  'text-secondary': '#c6cbd7',
  'text-muted': '#9fa5b4',
}

export const { look, problems } = defineLook({
  name: 'bubbles',
  label: 'Bubbles',
  anchors,
  roles: { accent: '#7db8f5', danger: '#ea626a', success: '#6fcb8c', warning: '#e4af52', pro: '#c99cf2' },
  glass: 0.78,
  blur: 2,
  voice: { wave: 'bell', done: ['G5', 'C6', 'E6'], ask: ['E5', 'G5'], error: ['G4', 'D#4'] },
})

export const bubbles: Theme = {
  label: 'Bubbles',
  hint: 'soap bubbles riding the current',
  look,
  face: FACE,
  draw: ({ Shader, Svg }, signals) => (
    <Shader module="./scene.ts" values={signals}>
      <Svg source={STILL} alt="Soap bubbles over deep blue" />
    </Shader>
  ),
}
