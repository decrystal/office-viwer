import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const root = path.resolve(__dirname);
const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 3100);

const mimeTypes = new Map([
  ['.html', 'text/html; charset=UTF-8'],
  ['.js', 'application/javascript; charset=UTF-8'],
  ['.mjs', 'application/javascript; charset=UTF-8'],
  ['.css', 'text/css; charset=UTF-8'],
  ['.json', 'application/json; charset=UTF-8'],
  ['.conf', 'application/xml; charset=UTF-8'],
  ['.data', 'application/octet-stream'],
  ['.wasm', 'application/wasm'],
  ['.metadata', 'application/json; charset=UTF-8'],
  ['.txt', 'text/plain; charset=UTF-8'],
  ['.odt', 'application/vnd.oasis.opendocument.text'],
  ['.pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  ['.ttf', 'font/ttf'],
  ['.ttc', 'font/collection'],
  ['.otf', 'font/otf'],
  ['.woff', 'font/woff'],
  ['.woff2', 'font/woff2'],
]);

const bufferedExtensions = new Set([
  '.data',
  '.wasm',
  '.pdf',
  '.ppt',
  '.pptx',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.odt',
  '.odp',
  '.ods',
]);

function isolationHeaders(extraHeaders = {}) {
  return {
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Embedder-Policy': 'require-corp',
    'Cross-Origin-Resource-Policy': 'cross-origin',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': '*',
    'Access-Control-Allow-Headers': '*',
    'Origin-Agent-Cluster': '?1',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  };
}

function send(res, status, headers, body) {
  res.writeHead(status, isolationHeaders(headers));
  res.end(body);
}

function isWithinRoot(filePath, mountRoot) {
  const resolvedRoot = path.resolve(mountRoot);
  const resolvedFile = path.resolve(filePath);
  const normalizedRoot = resolvedRoot.endsWith(path.sep) ? resolvedRoot : `${resolvedRoot}${path.sep}`;
  const rootLower = resolvedRoot.toLowerCase();
  const fileLower = resolvedFile.toLowerCase();
  return fileLower === rootLower || fileLower.startsWith(normalizedRoot.toLowerCase());
}

function resolveFilePath(urlPath) {
  let relativeUrl = urlPath === '/' ? '/index.html' : urlPath;

  // Backward-compatible alias for older HTML builds.
  if (relativeUrl.startsWith('/__zeta_font_assets__/')) {
    relativeUrl = relativeUrl.replace('/__zeta_font_assets__/', '/assets/zeta-fonts/');
  }

  const relativePath = decodeURIComponent(relativeUrl).replace(/^[/\\]+/, '');
  const filePath = path.resolve(root, relativePath);
  return isWithinRoot(filePath, root) ? filePath : null;
}

const server = http.createServer((req, res) => {
  const requestUrl = new URL(req.url || '/', `http://${req.headers.host || `${host}:${port}`}`);

  if (req.method === 'OPTIONS') {
    send(res, 204, {}, '');
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    send(res, 405, { 'Content-Type': 'text/plain; charset=UTF-8' }, 'Method Not Allowed');
    return;
  }

  if (requestUrl.pathname === '/favicon.ico') {
    send(res, 204, {}, '');
    return;
  }

  let filePath = resolveFilePath(requestUrl.pathname);
  if (!filePath) {
    send(res, 403, { 'Content-Type': 'text/plain; charset=UTF-8' }, 'Forbidden');
    return;
  }

  fs.stat(filePath, (statErr, stat) => {
    if (!statErr && stat.isDirectory()) {
      if (!requestUrl.pathname.endsWith('/')) {
        send(res, 308, {
          'Content-Type': 'text/plain; charset=UTF-8',
          Location: `${requestUrl.pathname}/${requestUrl.search}`,
        }, 'Redirecting');
        return;
      }

      filePath = path.join(filePath, 'index.html');
      try {
        stat = fs.statSync(filePath);
      } catch (error) {
        statErr = error;
      }
    }

    if (statErr || !stat.isFile()) {
      send(res, 404, { 'Content-Type': 'text/plain; charset=UTF-8' }, 'Not Found');
      return;
    }

    const ext = path.extname(filePath);
    const contentType = mimeTypes.get(ext) || 'application/octet-stream';
    const rangeHeader = req.headers.range;

    if (rangeHeader) {
      const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader);
      if (!match) {
        send(res, 416, { 'Content-Type': 'text/plain; charset=UTF-8' }, 'Invalid Range');
        return;
      }

      const start = Number(match[1]);
      const end = match[2] ? Number(match[2]) : stat.size - 1;
      if (Number.isNaN(start) || Number.isNaN(end) || start > end || end >= stat.size) {
        send(res, 416, { 'Content-Type': 'text/plain; charset=UTF-8' }, 'Invalid Range');
        return;
      }

      res.writeHead(206, isolationHeaders({
        'Accept-Ranges': 'bytes',
        'Content-Range': `bytes ${start}-${end}/${stat.size}`,
        'Content-Length': end - start + 1,
        'Content-Type': contentType,
      }));
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }

    if (stat.size <= 1024 * 1024 || bufferedExtensions.has(ext)) {
      fs.readFile(filePath, (readErr, buffer) => {
        if (readErr) {
          send(res, 500, { 'Content-Type': 'text/plain; charset=UTF-8' }, 'Read Failed');
          return;
        }

        send(res, 200, {
          'Accept-Ranges': 'bytes',
          'Content-Length': buffer.length,
          'Content-Type': contentType,
        }, req.method === 'HEAD' ? '' : buffer);
      });
      return;
    }

    res.writeHead(200, isolationHeaders({
      'Accept-Ranges': 'bytes',
      'Content-Length': stat.size,
      'Content-Type': contentType,
    }));
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(filePath).pipe(res);
  });
});

server.listen(port, host, () => {
  console.log(`Zeta Office iframe preview demo: http://${host}:${port}/`);
  console.log(`Static root: ${root}`);
});
