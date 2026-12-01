import assert from 'node:assert/strict'
import test from 'node:test'
import {build} from 'esbuild'
import {strFromU8, unzipSync} from 'fflate'

const book = {
  author: '作者',
  bid: '123',
  catalogs: [],
  chapters: [],
  cover: '',
  name: '书名',
}
const chapters = [{paragraphs: ['正文'], title: '一章'}]

async function loadEpubModule() {
  const result = await build({
    bundle: true,
    entryPoints: ['src/epub.ts'],
    format: 'esm',
    platform: 'browser',
    write: false,
  })
  const code = Buffer.from(result.outputFiles[0].text).toString('base64')
  return import(`data:text/javascript;base64,${code}`)
}

test('epub embeds the cover image and a cover page', async () => {
  const {buildEpub} = await loadEpubModule()
  const cover = new Uint8Array([0xFF, 0xD8, 0xFF])
  const entries = unzipSync(buildEpub(book, chapters, cover))

  assert.deepEqual(Array.from(entries['OPS/image/cover.jpg']), Array.from(cover))
  assert.ok(entries['OPS/cover.xhtml'])
  assert.match(strFromU8(entries['OPS/cover.xhtml']), /src="image\/cover\.jpg"/)

  const opf = strFromU8(entries['OPS/package.opf'])
  assert.match(opf, /<item id="cover" properties="cover-image"/)
  assert.match(opf, /<item id="coverpage" href="cover\.xhtml"/)
  assert.match(opf, /<meta name="cover" content="cover"\/>/)
  assert.match(opf, /<itemref idref="coverpage"\/>\s*<itemref idref="nav"\/>/)
  assert.match(opf, /<reference type="cover" title="Cover" href="cover\.xhtml"\/>/)
})

test('epub without a cover omits cover metadata', async () => {
  const {buildEpub} = await loadEpubModule()
  const entries = unzipSync(buildEpub(book, chapters))

  assert.equal(entries['OPS/image/cover.jpg'], undefined)
  assert.equal(entries['OPS/cover.xhtml'], undefined)

  const opf = strFromU8(entries['OPS/package.opf'])
  assert.doesNotMatch(opf, /cover-image/)
  assert.doesNotMatch(opf, /coverpage/)
  assert.doesNotMatch(opf, /<meta name="cover"/)
  assert.doesNotMatch(opf, /<guide>/)
})
