import {build} from 'esbuild'
import {zipSync} from 'fflate'
import {
  cp, mkdir, readFile, readdir, rm, writeFile,
} from 'node:fs/promises'
import path from 'node:path'

const root = process.cwd()
const dist = path.join(root, 'dist')

await rm(dist, {force: true, recursive: true})
await mkdir(dist, {recursive: true})

await build({
  bundle: true,
  entryPoints: [
    'src/content.ts',
    'src/popup.ts',
  ],
  format: 'iife',
  legalComments: 'none',
  minify: true,
  outdir: dist,
  platform: 'browser',
  target: 'chrome120',
})

await cp(path.join(root, 'public'), dist, {recursive: true})

const files = {}
async function collect(directory, prefix = '') {
  for (const entry of await readdir(directory, {withFileTypes: true})) {
    const fullPath = path.join(directory, entry.name)
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name
    if (entry.isDirectory()) await collect(fullPath, relative)
    else files[relative] = await readFile(fullPath)
  }
}

await collect(dist)
await writeFile(
  path.join(root, '99dl-extension.zip'),
  zipSync(files, {level: 6}),
)

console.log('Built dist/ and 99dl-extension.zip')
