# 99dl Extension

Browser extension for downloading books from `99csw.com` from the page you are already viewing.

It uses the browser's own session, so Cloudflare security checks are already satisfied. It reads the book ID from the current URL, fetches the chapter pages, decodes them, and saves a TXT or EPUB file to your normal downloads folder. There is no companion CLI and no Node.js required to use it.

## Install

This extension is not published to the Chrome Web Store. Install it as an unpacked extension:

1. Download/clone this repo and run `npm install && npm run build` (or download `99dl-extension.zip` from a release and unzip it).
2. Open `chrome://extensions` (or `edge://extensions`).
3. Enable **Developer mode**.
4. Click **Load unpacked** and select this repo's `dist` folder.

After loading it, pin the 99dl icon if you want quick access from the toolbar.

## Use

Open a book page, for example:

```text
https://www.99csw.com/book/9451/index.htm
```

You will see a small `99dl` bar near the table of contents with **EPUB** and **TXT** buttons. Click one and watch the status text. The finished file goes to your browser's downloads folder.

You can also open the toolbar popup while a book page is active and use the buttons there.

## Permissions

- `*://*.99csw.com/*` — fetches the book page, chapters, and cover with your existing browser session.

The generated file is saved through a normal browser download. No `downloads` or `storage` permission is needed. All parsing and EPUB generation happen locally in the extension; nothing is uploaded.

## Build from source

Requires Node.js 22.13+.

```sh
npm install
npm run build
npm test
```

`npm run build` writes the loadable extension to `dist/` and a distributable `99dl-extension.zip` to the repo root.

## Fallback

If the extension stops working because the site changed, the CLI in [pminhn/99dl](https://github.com/pminhn/99dl) can be tried as a fallback. It has its own Cloudflare handling and can be installed with `npm install -g .`.

## License

GPL-3.0

| ![Vibe-coded](Vibe-coded.png) | ![works-on-my-machine](works-on-my-machine.png) |
|:---:|:---:|
