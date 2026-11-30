export type Format = 'epub' | 'txt'

export type DownloadRequest = {
  type: '99dl-download'
  bookId: string
  format: Format
}

export type ProgressMessage = {
  type: '99dl-progress'
  text: string
}

export type ResultMessage = {
  type: '99dl-result'
  ok: boolean
  text: string
}

export type ExtensionMessage = DownloadRequest | ProgressMessage | ResultMessage

export function isDownloadRequest(value: unknown): value is DownloadRequest {
  const message = value as Partial<DownloadRequest> | undefined
  return message?.type === '99dl-download'
    && typeof message.bookId === 'string'
    && (message.format === 'epub' || message.format === 'txt')
}
