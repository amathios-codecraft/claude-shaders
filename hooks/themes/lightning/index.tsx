import type { Theme } from '..'
import { defineLook } from '../look'
import { FACE, STILL } from './still'

export const anchors = {
  'surface-0': '#0b0a15',
  'surface-1': '#121120',
  'surface-2': '#18172a',
  'surface-3': '#1f1d34',
  'text-primary': '#edecf6',
  'text-secondary': '#c7c6d7',
  'text-muted': '#a19fb4',
}

export const { look, problems } = defineLook({
  name: 'lightning',
  label: 'Lightning',
  anchors,
  roles: { accent: '#9d94ff', danger: '#ea626a', success: '#6fcb8c', warning: '#e4af52', pro: '#d295f2' },
  glass: 0.82,
  voice: { wave: 'bell', done: ['B4', 'F#5', 'B5'], ask: ['F#4', 'B4'], error: ['B3', 'F3'] },
})

export const lightning: Theme = {
  label: 'Lightning',
  hint: 'slow lightning creeping through storm clouds',
  look,
  face: FACE,
  draw: ({ Shader, Svg }, signals) => (
    <Shader module="./scene.ts" values={signals}>
      <Svg source={STILL} alt="Branches of lightning in a dark cloud" />
    </Shader>
  ),
}
