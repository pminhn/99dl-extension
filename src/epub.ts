import {strToU8, zipSync} from 'fflate'

import type {Book} from './api.js'

export type Chapter = {
  paragraphs: string[]
  title: string
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

const STYLE = `.empty-block-1 { margin: 1em 0; }
.title { margin: 1em 0 1.25em; font-size: 1.125em; font-weight: bold; }
a { text-decoration: underline; color: inherit; }
li { list-style: none; margin: 8px 0; }
ol { padding-inline-start: 0; }
body.cover { margin: 0; padding: 0; text-align: center; }
body.cover section { margin: 0; padding: 0; }
body.cover img { max-width: 100%; max-height: 100%; }`

function coverXhtml(title: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="zh-Hans">
<head><title>Cover</title><link rel="stylesheet" href="css/style.css" /></head>
<body class="cover"><section epub:type="cover"><img src="image/cover.jpg" alt="${escapeXml(title)}" /></section></body>
</html>`
}

function chapterXhtml(chapter: Chapter): string {
  const body = chapter.paragraphs
    .map(paragraph => `<p>${escapeXml(paragraph)}</p>`)
    .join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="zh-Hans">
<head><title>${escapeXml(chapter.title)}</title><link rel="stylesheet" href="../css/style.css" /></head>
<body>
<p class="empty-block-1"><br /></p>
<p class="title">${escapeXml(chapter.title)}</p>
<p class="empty-block-1"><br /></p>
${body}
</body>
</html>`
}

export function buildTxt(book: Book, chapters: Chapter[]): string {
  return `${book.name} - ${book.author}\n\n${chapters
    .map(chapter => `${chapter.title}\n\n${chapter.paragraphs.join('\n')}`)
    .join('\n\n\n\n')}`
}

export function buildEpub(
  book: Book,
  chapters: Chapter[],
  cover?: Uint8Array,
): Uint8Array {
  const fileNames = chapters.map((_, index) => `${String(index).padStart(4, '0')}.xhtml`)
  const manifest = fileNames
    .map((fileName, index) => `<item id="chapter${index}" href="xhtml/${fileName}" media-type="application/xhtml+xml"/>`)
    .join('\n')
  const spine = fileNames
    .map((_, index) => `<itemref idref="chapter${index}"/>`)
    .join('\n')
  const navItems = chapters
    .map((chapter, index) => `<li><a href="xhtml/${fileNames[index]}">${escapeXml(chapter.title || `Chapter ${index + 1}`)}</a></li>`)
    .join('\n')
  const coverItem = cover
    ? `<item id="cover" properties="cover-image" href="image/cover.jpg" media-type="image/jpeg"/>
<item id="coverpage" href="cover.xhtml" media-type="application/xhtml+xml"/>`
    : ''
  const coverMeta = cover ? '<meta name="cover" content="cover"/>' : ''
  const coverSpine = cover ? '<itemref idref="coverpage"/>' : ''
  const coverGuide = cover
    ? '<guide><reference type="cover" title="Cover" href="cover.xhtml"/></guide>'
    : ''

  const modified = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')
  const opf = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" xml:lang="zh-Hans" unique-identifier="book-id">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
<dc:title id="title">${escapeXml(book.name)}</dc:title>
<dc:language>zh-Hans</dc:language>
<dc:identifier id="book-id">99dl-${escapeXml(book.bid)}</dc:identifier>
<dc:creator>${escapeXml(book.author)}</dc:creator>
${coverMeta}
<meta property="dcterms:modified">${modified}</meta>
</metadata>
<manifest>
${coverItem}
${manifest}
<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
<item id="style" href="css/style.css" media-type="text/css"/>
</manifest>
<spine>
${coverSpine}
<itemref idref="nav"/>
${spine}
</spine>
${coverGuide}
</package>`

  const container = `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
<rootfiles><rootfile full-path="OPS/package.opf" media-type="application/oebps-package+xml"/></rootfiles>
</container>`

  const nav = `<?xml version="1.0" encoding="UTF-8"?>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="zh-Hans">
<head><title>目录</title><link rel="stylesheet" href="css/style.css" /></head>
<body><p class="title">目录</p><nav epub:type="toc"><ol>${navItems}</ol></nav></body>
</html>`

  const entries: Record<string, Uint8Array> = {
    mimetype: strToU8('application/epub+zip'),
    'META-INF/container.xml': strToU8(container),
    'OPS/package.opf': strToU8(opf),
    'OPS/nav.xhtml': strToU8(nav),
    'OPS/css/style.css': strToU8(STYLE),
  }
  if (cover) {
    entries['OPS/image/cover.jpg'] = cover
    entries['OPS/cover.xhtml'] = strToU8(coverXhtml(book.name))
  }
  chapters.forEach((chapter, index) => {
    entries[`OPS/xhtml/${fileNames[index]}`] = strToU8(chapterXhtml(chapter))
  })

  return zipSync(entries, {level: 0})
}
