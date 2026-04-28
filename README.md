# Office Preview iframe Demo

Pure frontend Office preview page powered by ZetaJS / LibreOffice WASM. The local Node server only serves static files with the headers required by the browser WASM runtime.

## Start

```powershell
node C:\code\online-main\zeta-office-preview-iframe\serve.mjs
```

Open an Office document URL:

```text
http://127.0.0.1:3100/?url=https%3A%2F%2Fexample.com%2Fdemo.pptx
```

Same-origin relative URLs also work:

```text
http://127.0.0.1:3100/?url=/docs/demo.pptx
```

PDF conversion viewer:

```text
http://127.0.0.1:3100/viwer/?url=/docs/demo.pptx
```

## Runtime Files

- `index.html`: minimal iframe entry with `?url=` loading and local file fallback.
- `office_thread.js`: ZetaJS UNO worker bridge.
- `soffice.js`, `soffice.wasm`, `soffice.data`: bundled LibreOffice WASM runtime.
- `assets/vendor/office-preview/font-normalizer.js`: PPTX font-name normalization before preview.
- `assets/vendor/jszip/jszip.min.js`: used by PPTX normalization.
- `assets/vendor/zetajs/zeta.js`: ZetaJS bridge.
- `serve.mjs`: local static server with COOP/COEP and range support.
- `viwer/`: Office-to-PDF preview path. It hides LibreOffice UI, converts Office files to PDF in WASM, then displays the PDF in an iframe. WASM runtime binaries are cached in IndexedDB after the first load.

## Notes

Document URLs are fetched by the browser, so cross-origin Office URLs must allow CORS. `file://` URLs cannot be fetched from an HTTP iframe by browser security policy; use the local file button or serve local Office files over HTTP.

The page crops the LibreOffice canvas by default to keep only the main preview area. The top menu/toolbar, left slide thumbnails, right navigator, and bottom status bar are outside the visible iframe viewport. A small overlay provides responsive zoom controls independent of LibreOffice's own toolbar.
