import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {unzipSync} from 'fflate'
import test from 'node:test'

const manifest = JSON.parse(await readFile('dist/manifest.json', 'utf8'))

test('manifest requests only the required host access', () => {
  assert.equal(manifest.manifest_version, 3)
  assert.equal(manifest.permissions, undefined)
  assert.deepEqual(manifest.host_permissions, ['*://*.99csw.com/*'])
  assert.match(manifest.content_scripts[0].matches[0], /99csw\.com/)
})

test('build output contains all extension files', async () => {
  for (const file of ['content.js', 'popup.js', 'popup.html', 'manifest.json']) {
    const content = await readFile(`dist/${file}`)
    assert.ok(content.length > 0, `${file} is empty`)
  }
})

test('extension package is a valid zip', async () => {
  const packageBytes = await readFile('99dl-extension.zip')
  const entries = unzipSync(packageBytes)
  assert.ok(entries['manifest.json'])
  assert.ok(entries['content.js'])
  assert.ok(entries['popup.js'])
})
