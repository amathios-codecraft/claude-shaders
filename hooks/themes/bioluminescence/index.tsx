import type { Theme } from '..'
import { defineLook } from '../look'
import { FACE, STILL } from './still'

export const anchors = {
  'surface-0': '#071319',
  'surface-1': '#0c1c24',
  'surface-2': '#112630',
  'surface-3': '#172f3b',
  'text-primary': '#ecf3f6',
  'text-secondary': '#c6d1d7',
  'text-muted': '#9fadb4',
}

export const { look, problems } = defineLook({
  name: 'bioluminescence',
  label: 'Bioluminescence',
  anchors,
  roles: { accent: '#3fc0de', danger: '#ea626a', success: '#6fcb8c', warning: '#e4af52', pro: '#8f9df5' },
  glass: 0.81,
  blur: 2,
  voice: { wave: 'sine', done: ['B4', 'E5', 'G#5'], ask: ['E4', 'B4'], error: ['B3', 'G3'] },
})

export const bioluminescence: Theme = {
  label: 'Bioluminescence',
  hint: 'a night sea that glows where it is stirred',
  look,
  face: FACE,
  draw: ({ Shader, Svg }, signals) => (
    <Shader module="./scene.ts" values={signals}>
      <Svg source={STILL} alt="A dark sea glowing where it moves" />
    </Shader>
  ),
}
