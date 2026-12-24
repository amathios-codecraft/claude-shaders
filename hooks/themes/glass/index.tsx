import type { Theme } from '..'
import { defineLook } from '../look'
import { FACE, STILL } from './still'

export const anchors = {
  'surface-0': '#0a0e15',
  'surface-1': '#111520',
  'surface-2': '#171d2a',
  'surface-3': '#1d2434',
  'text-primary': '#eceff6',
  'text-secondary': '#c6cbd7',
  'text-muted': '#9fa5b4',
}

// Glass shows best against night blue.
export const { look, problems } = defineLook({
  name: 'glass',
  label: 'Liquid Glass',
  anchors,
  roles: { accent: '#6aa5f7', danger: '#ea626a', success: '#6fcb8c', warning: '#e4af52', pro: '#b78bf5' },
  glass: 0.78,
  voice: { wave: 'bell', done: ['D5', 'F#5', 'A5'], ask: ['A4', 'D5'], error: ['D4', 'A#3'] },
})

export const glass: Theme = {
  label: 'Liquid Glass',
  hint: 'thick, glossy glass that flows and melts together',
  look,
  face: FACE,
  draw: ({ Shader, Svg }, signals) => (
    <Shader module="./scene.ts" values={signals}>
      <Svg source={STILL} alt="Blue glass flowing through the dark" />
    </Shader>
  ),
}
