import {bookIdFromUrl} from './api.js'
import type {
  Format,
  ProgressMessage,
  ResultMessage,
} from './messages.js'

const bookNode = document.querySelector<HTMLElement>('#book')!
const statusNode = document.querySelector<HTMLElement>('#status')!
const epubButton = document.querySelector<HTMLButtonElement>('#epub')!
const txtButton = document.querySelector<HTMLButtonElement>('#txt')!

let tabId: number | undefined
let bookId: string | undefined
let running = false

chrome.runtime.onMessage.addListener(message => {
  const event = message as ProgressMessage | ResultMessage
  if (event.type === '99dl-progress') {
    statusNode.textContent = event.text
  } else if (event.type === '99dl-result') {
    statusNode.textContent = event.text
    if (event.ok) setBusy(false)
  }
})

void chrome.tabs.query({active: true, currentWindow: true}).then(tabs => {
  const tab = tabs[0]
  tabId = tab?.id
  bookId = bookIdFromUrl(tab?.url ?? '')
  if (bookId !== undefined) {
    bookNode.textContent = `Book #${bookId}`
    setBusy(false)
  } else {
    bookNode.textContent = 'Open a 99csw book page first.'
  }
})

epubButton.addEventListener('click', () => download('epub'))
txtButton.addEventListener('click', () => download('txt'))

function download(format: Format): void {
  if (tabId === undefined || bookId === undefined || running) return
  running = true
  setBusy(true)
  statusNode.textContent = 'Starting…'

  void chrome.tabs.sendMessage(
    tabId,
    {bookId, format, type: '99dl-download'},
  ).then(response => {
    const result = response as ResultMessage | undefined
    if (result?.type === '99dl-result') {
      statusNode.textContent = result.text
    }
  }).catch(error => {
    statusNode.textContent = error instanceof Error ? error.message : String(error)
  }).finally(() => {
    running = false
    setBusy(false)
  })
}

function setBusy(busy: boolean): void {
  epubButton.disabled = busy || bookId === undefined
  txtButton.disabled = busy || bookId === undefined
}
