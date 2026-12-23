import type { Theme } from '..'
import { defineLook } from '../look'
import { STILL } from './still'

export const anchors = {
  'surface-0': '#efe9dc',
  'surface-1': '#f5f0e6',
  'surface-2': '#faf7f0',
  'surface-3': '#faf7f0',
  'text-primary': '#1f232c',
  'text-secondary': '#434956',
  'text-muted': '#515765',
}

// Paper is white, so this one is light.
export const { look, problems } = defineLook({
  name: 'ink',
  label: 'Ink',
  mode: 'light',
  anchors,
  roles: { accent: '#34508f', danger: '#b3352a', success: '#3f7a4c', warning: '#9a6512', pro: '#6b4a9a' },
  glass: 0.82,
  voice: { wave: 'triangle', done: ['D5', 'A5'], ask: ['A4', 'D5'], error: ['D4', 'A#3'] },
})

export const ink: Theme = {
  label: 'Ink',
  hint: 'ink swirling on wet paper, a light theme',
  look,
  draw: ({ Shader, Svg }, signals) => (
    <Shader module="./scene.ts" values={signals}>
      <Svg source={STILL} alt="Ink swirling on pale paper" />
    </Shader>
  ),
}
