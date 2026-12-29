/**
 * Draws a laid-out LikeC4 view as a standalone SVG.
 *
 * LikeC4 has no SVG export of its own (https://github.com/likec4/likec4/issues/3617),
 * so this uses the positions it has already worked out and draws plain shapes and text.
 */

type Point = [number, number]
type Box = { x: number, y: number, width: number, height: number }

export interface SvgOptions {
  /** Colours for a LikeC4 colour name */
  colors: (name: string) => {
    elements: { fill: string, stroke: string, hiContrast: string, loContrast: string }
    relationships: { line: string }
  }
  /** Data URI for a LikeC4 icon, or undefined to draw the element without one */
  icon: (name: string) => string | undefined
}

const PADDING = 24
const FONT = "'IBM Plex Sans', -apple-system, 'Segoe UI', Arial, sans-serif"
const TITLE = { size: 20, line: 24 }
const TECHNOLOGY = { size: 12, line: 18 }
const DESCRIPTION = { size: 14, line: 18 }
const ICON_SIZE = 36
const ARROW_LENGTH = 11
// Average character width as a share of the font size, used to wrap text
const CHARACTER_WIDTH = 0.52
const BOLD_CAPITAL_WIDTH = 0.74

const round = (n: number) => Math.round(n * 10) / 10

const escape = (s: string) => s
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')

const plainText = (value: any): string =>
  (typeof value === 'string' ? value : value?.txt ?? value?.md ?? '').trim()

function wrap(text: string, width: number, fontSize: number): string[] {
  const max = Math.max(8, Math.floor(width / (fontSize * CHARACTER_WIDTH)))
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (line && line.length + 1 + word.length > max) {
      lines.push(line)
      line = word
    } else {
      line = line ? `${line} ${word}` : word
    }
  }
  return line ? [...lines, line] : lines
}

function text(x: number, y: number, value: string, size: number, fill: string, weight = 400, anchor = 'middle') {
  return `<text x="${round(x)}" y="${round(y)}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${escape(value)}</text>`
}

function shape(node: any, fill: string, stroke: string): string {
  const { x, y, width: w, height: h } = node as Box
  const paint = `fill="${fill}" stroke="${stroke}" stroke-width="2"`
  switch (node.shape) {
    case 'storage':
    case 'cylinder': {
      const r = 16
      return `<path d="M${x},${y + r} v${h - 2 * r} a${w / 2},${r} 0 0 0 ${w},0 v${2 * r - h}" ${paint}/>`
        + `<ellipse cx="${x + w / 2}" cy="${y + r}" rx="${w / 2}" ry="${r}" fill="${stroke}"/>`
    }
    case 'person': {
      // Head and shoulders in the bottom right corner, behind the text
      const cx = x + w - 48
      const bottom = y + h - 1
      return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" ${paint}/>`
        + `<circle cx="${cx}" cy="${bottom - 66}" r="22" fill="${stroke}"/>`
        + `<path d="M${cx - 38},${bottom} v-8 a38,30 0 0 1 76,0 v8 z" fill="${stroke}"/>`
    }
    case 'browser':
      return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" ${paint}/>`
        + `<path d="M${x},${y + 24} h${w}" stroke="${stroke}" stroke-width="2"/>`
        + [16, 32, 48].map(dx => `<circle cx="${x + dx}" cy="${y + 12}" r="5" fill="${stroke}"/>`).join('')
    default:
      return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" ${paint}/>`
  }
}

function drawContainer(node: any, options: SvgOptions): string {
  const { fill, stroke } = options.colors(node.color).elements
  const opacity = (node.style?.opacity ?? 20) / 100
  // Shrink long titles to fit
  const size = Math.min(14, round((node.width - 24) / (node.title.length * BOLD_CAPITAL_WIDTH)))
  return `<rect x="${node.x}" y="${node.y}" width="${node.width}" height="${node.height}" rx="6" fill="${fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="3" stroke-dasharray="8 5"/>`
    + text(node.x + 14, node.y + 24, node.title.toUpperCase(), size, '#1f2937', 700, 'start')
}

function drawElement(node: any, options: SvgOptions): string {
  const { fill, stroke, hiContrast, loContrast } = options.colors(node.color).elements
  const { x, y, width, height } = node as Box
  const icon = node.icon && node.icon !== 'none' ? options.icon(node.icon) : undefined
  const headerHeight = node.shape === 'browser' ? 24 : node.shape === 'storage' || node.shape === 'cylinder' ? 28 : 0

  const textLeft = icon ? 12 + ICON_SIZE + 10 : 18
  const textWidth = width - textLeft - 16
  const title = wrap(node.title, textWidth, TITLE.size)
  const technology = node.technology ? wrap(node.technology, textWidth, TECHNOLOGY.size) : []
  let description = wrap(plainText(node.description), textWidth, DESCRIPTION.size)

  // Shorten the description if it wouldn't fit inside the shape
  const headingHeight = title.length * TITLE.line + technology.length * TECHNOLOGY.line
  const room = Math.max(0, Math.floor((height - headerHeight - headingHeight - 20) / DESCRIPTION.line))
  if (description.length > room) {
    description = description.slice(0, room)
    if (room > 0) description[room - 1] = description[room - 1].replace(/[\s.,;]*\S*$/, '') + '…'
  }

  const contentHeight = headingHeight + (description.length ? 6 + description.length * DESCRIPTION.line : 0)
  const middle = y + headerHeight + (height - headerHeight) / 2
  const anchor = icon ? 'start' : 'middle'
  const textX = icon ? x + textLeft : x + width / 2
  const out = [shape(node, fill, stroke)]
  // A second shape behind shows that the element stands for several
  if (node.style?.multiple) out.unshift(shape({ ...node, x: x + 12, y: y + 12 }, stroke, stroke))
  if (icon) {
    out.push(`<image x="${x + 12}" y="${round(middle - ICON_SIZE / 2)}" width="${ICON_SIZE}" height="${ICON_SIZE}" href="${icon}"/>`)
  }
  let top = middle - contentHeight / 2
  const add = (lines: string[], font: { size: number, line: number }, colour: string, weight = 400) => {
    for (const line of lines) {
      out.push(text(textX, top + font.line * 0.75, line, font.size, colour, weight, anchor))
      top += font.line
    }
  }
  add(title, TITLE, hiContrast, 500)
  add(technology, TECHNOLOGY, loContrast)
  top += 6
  add(description, DESCRIPTION, loContrast)
  return out.join('')
}

/** Where a line from the centre of the box towards `to` leaves the box, plus a gap */
function leaveBox(box: Box, to: Point, gap: number): Point {
  const cx = box.x + box.width / 2
  const cy = box.y + box.height / 2
  const dx = to[0] - cx
  const dy = to[1] - cy
  if (!dx && !dy) return [cx, cy]
  const scale = Math.min(
    dx ? (box.width / 2 + gap) / Math.abs(dx) : Infinity,
    dy ? (box.height / 2 + gap) / Math.abs(dy) : Infinity
  )
  return [cx + dx * scale, cy + dy * scale]
}

/**
 * Turns points into a smooth curve, returned as cubic bezier points. This is the curve
 * LikeC4 uses for lines moved by hand: an open Catmull-Rom spline with alpha 0.7,
 * where the first and last points only set the direction.
 */
function smooth(points: Point[]): Point[] {
  const power = (a: Point, b: Point) => Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]) ** 0.7, 1e-6)
  const out: Point[] = [points[1]]
  for (let i = 1; i < points.length - 2; i++) {
    const [p0, p1, p2, p3] = points.slice(i - 1, i + 3)
    const a = power(p0, p1)
    const b = power(p1, p2)
    const c = power(p2, p3)
    const control = (near: Point, before: Point, after: Point, s: number): Point => {
      const k = 2 * s * s + 3 * s * b + b * b
      const n = 3 * s * (s + b)
      return [0, 1].map(j => (near[j] * k - before[j] * b * b + after[j] * s * s) / n) as Point
    }
    out.push(control(p1, p0, p2, a), control(p2, p3, p1, c), p2)
  }
  return out
}

function edgePoints(edge: any, nodes: Map<string, Box>): Point[] {
  const source = nodes.get(edge.source)
  const target = nodes.get(edge.target)
  if (!edge.controlPoints?.length || !source || !target) return edge.points
  const [from, to] = edge.dir === 'back' ? [target, source] : [source, target]
  const centre = (b: Box): Point => [b.x + b.width / 2, b.y + b.height / 2]
  const moved: Point[] = edge.controlPoints.map((p: any) => [p.x, p.y])
  return smooth([
    centre(from),
    leaveBox(from, moved[0], ARROW_LENGTH),
    ...moved,
    leaveBox(to, moved[moved.length - 1], ARROW_LENGTH),
    centre(to)
  ])
}

function arrow(from: Point, tip: Point, colour: string): string {
  const angle = Math.atan2(tip[1] - from[1], tip[0] - from[0])
  const corner = (along: number, across: number) =>
    `${round(tip[0] + along * Math.cos(angle) - across * Math.sin(angle))},${round(tip[1] + along * Math.sin(angle) + across * Math.cos(angle))}`
  return `<polygon points="${corner(ARROW_LENGTH, 0)} ${corner(-1, 5.5)} ${corner(-1, -5.5)}" fill="${colour}"/>`
}

function drawEdge(edge: any, nodes: Map<string, Box>, options: SvgOptions): string {
  const points = edgePoints(edge, nodes)
  const colour = options.colors(edge.color ?? 'gray').relationships.line
  const dash = { dashed: ' stroke-dasharray="8 6"', dotted: ' stroke-dasharray="2 5"' }[edge.line as string] ?? ''
  const path = `M${points[0].map(round)} C${points.slice(1).map(p => p.map(round).join(',')).join(' ')}`
  const out = [`<path d="${path}" fill="none" stroke="${colour}" stroke-width="2.5"${dash}/>`]
  const head = edge.head !== 'none'
  const tail = !!edge.tail && edge.tail !== 'none'
  const [atEnd, atStart] = edge.dir === 'back' ? [tail, head] : [head, tail]
  if (atEnd) out.push(arrow(points[points.length - 2], points[points.length - 1], colour))
  if (atStart) out.push(arrow(points[1], points[0], colour))
  return out.join('')
}

function drawEdgeLabel(edge: any): string {
  const box = edge.labelBBox as Box | undefined
  if (!box || !edge.label) return ''
  const lines = (edge.label as string).split('\n').map(line => ({ value: line.trim(), size: 14, fill: '#374151' }))
  if (edge.technology) lines.push({ value: `[ ${edge.technology} ]`, size: 11, fill: '#6b7280' })
  const height = Math.max(box.height, 18 * lines.length) + 8
  const width = Math.max(box.width, ...lines.map(l => l.value.length * l.size * CHARACTER_WIDTH)) + 16
  return `<rect x="${round(box.x + (box.width - width) / 2)}" y="${box.y - 4}" width="${round(width)}" height="${height}" rx="4" fill="#f3f4f6" fill-opacity="0.95"/>`
    + lines.map((l, i) => text(box.x + box.width / 2, box.y + 14 + 18 * i, l.value, l.size, l.fill)).join('')
}

export function viewToSvg(view: any, options: SvgOptions): string {
  const { bounds } = view as { bounds: Box }
  const x = bounds.x - PADDING
  const y = bounds.y - PADDING
  const width = bounds.width + 2 * PADDING
  const height = bounds.height + 2 * PADDING
  const nodes = new Map<string, Box>(view.nodes.map((n: any) => [n.id, n]))
  // Containers first, outermost to innermost, so their contents are drawn on top
  const ordered = [...view.nodes].sort((a, b) => (a.level ?? 0) - (b.level ?? 0))
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${width} ${height}" width="${width}" height="${height}" font-family="${escape(FONT)}" role="img">`,
    `<title>${escape(view.title ?? view.id)}</title>`,
    // A solid background keeps the diagram readable on dark pages
    `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="#ffffff"/>`,
    ...ordered.map(n => `<g>${n.children?.length ? drawContainer(n, options) : drawElement(n, options)}</g>`),
    ...view.edges.map((e: any) => drawEdge(e, nodes, options)),
    ...view.edges.map(drawEdgeLabel).filter(Boolean),
    '</svg>'
  ].join('\n') + '\n'
}
