import type {Format} from './messages.js'

export type Book = {
  author: string
  bid: string
  catalogs: string[]
  chapters: string[]
  cover: string
  name: string
}

export function bookIdFromUrl(url: string): string | undefined {
  return /\/book\/(\d+)\//.exec(url)?.[1]
}

export function bookUrl(bid: string): string {
  return `${location.origin}/book/${bid}/index.htm`
}

const SAME_SITE_HOSTS = new Set(['99csw.com', 'www.99csw.com'])

function absoluteUrl(value: string | null | undefined): string | undefined {
  if (!value) return undefined
  return new URL(value, location.href).href
}

function assetUrl(value: string | null | undefined): string | undefined {
  if (!value) return undefined
  const url = new URL(value, location.href)
  // The page may load images from www.99csw.com even when the book page was
  // opened through the bare 99csw.com domain. Keep those requests on the page
  // host so the content script does not hit a cross-origin fetch failure.
  if (SAME_SITE_HOSTS.has(url.hostname) && SAME_SITE_HOSTS.has(location.hostname)) {
    url.protocol = location.protocol
    url.host = location.host
  }
  return url.href
}

async function get(url: string): Promise<Response> {
  try {
    return await fetch(url, {credentials: 'include'})
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    throw new Error(`Could not fetch ${url}: ${detail}. Open the book page first and try again.`)
  }
}

export function parseBook(html: string, bid: string): Book {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const links = Array.from(doc.querySelectorAll('#dir dd a'))
  const authorLinks = Array.from(doc.querySelectorAll('h4:first-of-type a'))
  const name = doc.querySelector('h2')?.textContent?.trim() ?? ''
  const author = authorLinks.map(link => link.textContent?.trim() ?? '').join('')
  const cover = assetUrl(doc.querySelector('img')?.getAttribute('src')) ?? ''
  const catalogs = links
    .map(link => absoluteUrl(link.getAttribute('href')) ?? '')
    .filter(Boolean)
  const chapters = links.map(link => link.textContent?.trim() ?? '')

  if (!name || !author || !cover || catalogs.length === 0) {
    throw new Error('Could not read the book page. The site layout may have changed.')
  }

  return {author, bid, catalogs, chapters, cover, name}
}

export async function fetchPageHtml(url: string): Promise<string> {
  const response = await get(url)
  const html = await response.text()
  if (!response.ok || /Just a moment|cf_chl|challenge-platform/i.test(html)) {
    throw new Error('99csw.com is showing a security check. Open the book page in the browser first, then try again.')
  }

  return html
}

export async function fetchBytes(url: string): Promise<Uint8Array> {
  const response = await get(url)
  if (!response.ok) throw new Error(`Could not download ${url}`)
  return new Uint8Array(await response.arrayBuffer())
}

export async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  mapper: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length)
  let cursor = 0

  async function worker() {
    while (cursor < items.length) {
      const index = cursor++
      results[index] = await mapper(items[index], index)
    }
  }

  await Promise.all(
    Array.from({length: Math.min(limit, items.length)}, () => worker()),
  )
  return results
}

export function outputName(book: Book, format: Format): string {
  return `${book.name}-${book.author}.${format}`
    .replace(/[\\/:*?"<>|]/g, '_')
}
