import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const toDataUri = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`

/**
 * Loads LikeC4 icons as data URIs, because an SVG shown as an image can't load other files.
 * Handles bundled icons (such as `tech:angular`) and the SVG files in /icons.
 */
export async function loadIcons(names: Iterable<string>): Promise<Map<string, string>> {
  const icons = new Map<string, string>()
  for (const name of new Set(names)) {
    if (name.startsWith('file:')) {
      icons.set(name, toDataUri(readFileSync(fileURLToPath(name), 'utf8')))
      continue
    }
    const [, group, icon] = /^(aws|azure|bootstrap|gcp|tech):([\w-]+)$/.exec(name) ?? []
    if (!group) throw new Error(`Unsupported icon: ${name}`)
    const { default: Icon } = await import(`@likec4/icons/${group}/${icon}`)
    icons.set(name, toDataUri(renderToStaticMarkup(createElement(Icon))))
  }
  return icons
}
