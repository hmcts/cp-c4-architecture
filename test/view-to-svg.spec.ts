import { test } from 'vitest'
import { viewToSvg } from '../generators/view-to-svg'
import { likec4model } from './likec4-model'

test.for(
  [...likec4model.views()].map(v => [v.id, v.$layouted as any] as const)
)('View %s can be drawn as an SVG', ([, view], { expect }) => {
  const svg = viewToSvg(view, {
    colors: name => likec4model.$styles.colors(name) as any,
    icon: () => undefined
  })
  expect(svg.match(/<g>/g)).toHaveLength(view.nodes.length)
  expect(svg.match(/stroke-width="2.5"/g) ?? []).toHaveLength(view.edges.length)
  expect(svg).not.toMatch(/NaN|undefined|Infinity/)
})
