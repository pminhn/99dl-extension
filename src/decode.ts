const BASE64_MAP = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const REMOVE_SELECTOR = 'abbr,bdi,command,footer,keygen,mark,strike,acronym,bdo,big,site,code,dfn,kbd,q,s,samp,tt,u,var,cite,details,figure'

function decodeClient(encoded: string): string {
  let bits = ''
  for (const character of encoded) {
    if (character === '=') break
    const value = BASE64_MAP.indexOf(character)
    if (value < 0) continue
    const binary = value.toString(2)
    bits += `${'0'.repeat(6 - binary.length)}${binary}`
  }

  return (bits.match(/[0-1]{8}/g) ?? [])
    .map(byte => String.fromCharCode(Number.parseInt(byte, 2)))
    .join('')
}

function orderedParagraphs(html: string, key: string): string[] {
  const doc = new DOMParser().parseFromString(
    `<div id="content">${html}</div>`,
    'text/html',
  )
  doc.querySelectorAll(REMOVE_SELECTOR).forEach(node => node.remove())

  const content = doc.querySelector('#content')
  if (!content) return []

  const children = Array.from(content.children)
  let star = 0
  for (let index = 0; index < children.length; index++) {
    const child = children[index]
    if (child.tagName.toLowerCase() === 'h2') star = index + 1
    if (child.tagName.toLowerCase() === 'div' && child.className !== 'chapter') break
  }

  const instructions = decodeClient(key).split(/[A-Z]+%/)
  const nodes: string[] = []
  let skipped = 0
  for (const [index, instruction] of instructions.entries()) {
    const target = Number.parseInt(instruction, 10)
    const source = children[index + star]?.textContent ?? ''
    if (target < 3) {
      nodes[target] = source
      skipped++
    } else {
      nodes[target - skipped] = source
      skipped += 2
    }
  }

  return nodes.filter(Boolean)
}

export function decodeChapter(html: string): {title: string; paragraphs: string[]} {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const title = doc.querySelector('h2')?.textContent?.trim() ?? ''
  const key = doc.querySelector('meta[name="client"]')?.getAttribute('content') ?? ''
  const content = doc.querySelector('#content')
  if (!key || !content) {
    throw new Error('Chapter content could not be decoded. The site layout may have changed.')
  }

  return {paragraphs: orderedParagraphs(content.innerHTML, key), title}
}
