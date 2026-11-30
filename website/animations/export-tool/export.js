/* Exports the animations as GIF + final-frame PNG into presentation/media/.
 * Usage: node export.js [name ...]   (no names = all)
 * No dependencies: headless Chrome renders and encodes (see capture.html) and posts the bytes here.
 */
'use strict';
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { pathToFileURL } = require('url');

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = path.join(__dirname, '..', '..', '..', 'presentation', 'media');
const names = process.argv.slice(2).length ? process.argv.slice(2) : ['cpuGpu', 'stockStory', 'flyBrain', 'journey', 'boardBrain', 'flyZoom', 'flyDecides',
  'actDivider-I', 'actDivider-II', 'actDivider-III', 'actDivider-IV'];
fs.mkdirSync(OUT, { recursive: true });

let pending = null;
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  const name = u.searchParams.get('name');
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => {
    const body = Buffer.concat(chunks);
    res.writeHead(200, { 'Access-Control-Allow-Origin': '*' });
    res.end('ok');
    if (!pending || !names.includes(name)) return;
    if (u.pathname === '/png') fs.writeFileSync(path.join(OUT, name + '.png'), body);
    else if (u.pathname === '/gif') fs.writeFileSync(path.join(OUT, name + '.gif'), body);
    else if (u.pathname === '/done') pending.resolve(body.toString());
    else if (u.pathname === '/err') pending.reject(new Error(body.toString()));
  });
});

function runOne(name, port) {
  return new Promise((resolve, reject) => {
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'art-export-'));
    const url = pathToFileURL(path.join(__dirname, 'capture.html')).href + '?name=' + name + '&port=' + port;
    const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--force-device-scale-factor=1', '--hide-scrollbars',
      '--window-size=1280,720', '--no-first-run', '--user-data-dir=' + profile, url], { stdio: 'ignore' });
    const timer = setTimeout(() => finish(new Error(name + ': timed out')), 6 * 60 * 1000);
    function finish(err, msg) {
      clearTimeout(timer);
      pending = null;
      chrome.kill();
      setTimeout(() => { try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { /* profile still locked */ } }, 1500);
      if (err) reject(err); else resolve(msg);
    }
    pending = { resolve: (m) => finish(null, m), reject: (e) => finish(e) };
    chrome.on('error', (e) => finish(e));
  });
}

server.listen(0, '127.0.0.1', async () => {
  const port = server.address().port;
  let failed = false;
  for (const name of names) {
    try {
      const msg = await runOne(name, port);
      const size = fs.statSync(path.join(OUT, name + '.gif')).size;
      console.log(name + ': ' + msg + ' -> ' + (size / 1048576).toFixed(2) + ' MB');
    } catch (e) {
      failed = true;
      console.error(name + ' FAILED: ' + e.message);
    }
  }
  server.close();
  setTimeout(() => process.exit(failed ? 1 : 0), 2000);
});
