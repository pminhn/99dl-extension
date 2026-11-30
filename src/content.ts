import {
  bookIdFromUrl,
  bookUrl,
  fetchBytes,
  fetchPageHtml,
  mapWithConcurrency,
  outputName,
  parseBook,
  type Book,
} from './api.js'
import {decodeChapter} from './decode.js'
import {buildEpub, buildTxt, type Chapter} from './epub.js'
import {
  isDownloadRequest,
  type DownloadRequest,
  type Format,
  type ProgressMessage,
  type ResultMessage,
} from './messages.js'

const bookId = bookIdFromUrl(location.href)
let running = false

if (bookId) injectWhenReady(bookId)

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!isDownloadRequest(message) || !bookId) return false
  if (running) {
    sendResponse({ok: false, text: 'A download is already in progress.', type: '99dl-result'})
    return true
  }

  const status = document.querySelector<HTMLElement>('#__99dl_status')
  const epub = document.querySelector<HTMLButtonElement>('#__99dl_epub')
  const txt = document.querySelector<HTMLButtonElement>('#__99dl_txt')
  if (!status || !epub || !txt) return false

  running = true
  setBusy(true, epub, txt)
  void run(message, status)
    .then(result => {
      sendResponse(result)
      notify(result)
    })
    .catch(error => {
      const text = error instanceof Error ? error.message : String(error)
      const result: ResultMessage = {ok: false, text, type: '99dl-result'}
      status.textContent = text
      sendResponse(result)
      notify(result)
    })
    .finally(() => {
      running = false
      setBusy(false, epub, txt)
    })
  return true
})

function injectWhenReady(id: string): void {
  if (document.querySelector('#dir, h2')) {
    injectButtons(id)
    return
  }

  const observer = new MutationObserver(() => {
    if (!document.querySelector('#dir, h2')) return
    observer.disconnect()
    injectButtons(id)
  })
  observer.observe(document.documentElement, {childList: true, subtree: true})
}

function injectButtons(id: string): void {
  const bar = document.createElement('div')
  bar.id = '__99dl_bar'
  bar.style.cssText = 'display:flex;align-items:center;gap:8px;margin:12px 0;padding:10px;border:1px solid #d0d0d0;border-radius:6px;background:#f9f9f9;font:13px system-ui,sans-serif;'

  const label = document.createElement('span')
  label.textContent = `99dl #${id}`
  label.style.cssText = 'font-weight:600;margin-right:auto;'

  const epub = button('EPUB', 'Download EPUB', '__99dl_epub')
  const txt = button('TXT', 'Download TXT', '__99dl_txt')
  const status = document.createElement('span')
  status.id = '__99dl_status'
  status.style.cssText = 'color:#555;min-width:140px;'

  epub.addEventListener('click', () => click(id, 'epub', status, epub, txt))
  txt.addEventListener('click', () => click(id, 'txt', status, epub, txt))

  bar.append(label, epub, txt, status)
  const target = document.querySelector('#dir') ?? document.querySelector('h2')
  if (target?.parentElement) target.parentElement.insertBefore(bar, target)
  else document.body.prepend(bar)
}

function click(
  id: string,
  format: Format,
  status: HTMLElement,
  ...buttons: HTMLButtonElement[]
): void {
  if (running) return
  running = true
  setBusy(true, ...buttons)

  void run({bookId: id, format, type: '99dl-download'}, status)
    .then(result => {
      status.textContent = result.text
      notify(result)
    })
    .catch(error => {
      const text = error instanceof Error ? error.message : String(error)
      status.textContent = text
      notify({ok: false, text, type: '99dl-result'})
    })
    .finally(() => {
      running = false
      setBusy(false, ...buttons)
    })
}

async function run(request: DownloadRequest, status: HTMLElement): Promise<ResultMessage> {
  status.textContent = 'Reading book page…'
  progress(`Reading book #${request.bookId}…`)

  const book = parseBook(await fetchPageHtml(bookUrl(request.bookId)), request.bookId)
  status.textContent = `《${book.name}》 — 0/${book.catalogs.length}`
  progress(status.textContent)

  const chapters = await mapWithConcurrency(book.catalogs, 4, async (url, index) => {
    const chapter = decodeChapter(await fetchPageHtml(url))
    status.textContent = `《${book.name}》 — ${index + 1}/${book.catalogs.length}`
    progress(status.textContent)
    return chapter
  })

  let cover: Uint8Array | undefined
  if (request.format === 'epub') {
    try {
      cover = await fetchBytes(book.cover)
    } catch {
      // An EPUB without a cover is still valid.
    }
  }

  status.textContent = 'Saving…'
  progress('Saving file…')
  const filename = saveFile(book, chapters, cover, request.format)
  return {
    ok: true,
    text: `Saved ${filename}. Check your downloads folder.`,
    type: '99dl-result',
  }
}

function saveFile(
  book: Book,
  chapters: Chapter[],
  cover: Uint8Array | undefined,
  format: Format,
): string {
  const blob = format === 'epub'
    ? new Blob([asArrayBuffer(buildEpub(book, chapters, cover))], {
      type: 'application/epub+zip',
    })
    : new Blob([buildTxt(book, chapters)], {
      type: 'text/plain;charset=utf-8',
    })

  const filename = outputName(book, format)
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.style.display = 'none'
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return filename
}

function asArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer
}

function setBusy(busy: boolean, ...buttons: HTMLButtonElement[]): void {
  buttons.forEach(element => {
    element.disabled = busy
  })
}

function button(text: string, title: string, id: string): HTMLButtonElement {
  const element = document.createElement('button')
  element.id = id
  element.textContent = text
  element.title = title
  element.type = 'button'
  element.style.cssText = 'padding:5px 10px;cursor:pointer;'
  return element
}

function send(message: ProgressMessage | ResultMessage): void {
  void chrome.runtime.sendMessage(message, () => {
    void chrome.runtime.lastError
  })
}

function progress(text: string): void {
  send({text, type: '99dl-progress'})
}

function notify(result: ResultMessage): void {
  send(result)
}
