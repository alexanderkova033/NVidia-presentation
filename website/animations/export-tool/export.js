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
  'actDivider-I', 'actDivider-II', 'actDivider-III', 'actDivider-IV', 'trillionScale', 'crisis15', 'takeaways', 'bets', 'money', 'risks', 'questions', 'titleBg', 'whyfly', 'voteBg'];
fs.mkdirSync(OUT, { recursive: true });

// export size per animation (default 1280x720) and stills that are exported without a GIF
const SIZE = { stockStory: [1920, 1080], cpuGpu: [1920, 1080], boardBrain: [1920, 1080], flyBrain: [1920, 1080],
  trillionScale: [1920, 1080], crisis15: [1920, 1080], takeaways: [1920, 1080], bets: [1920, 1080], money: [1920, 1080], risks: [1920, 1080], questions: [1920, 1080], titleBg: [1920, 1080], whyfly: [1920, 1080], voteBg: [1920, 1080], journey: [1920, 1080], flyZoom: [1920, 1080], flyDecides: [1920, 1080],
  'actDivider-I': [1920, 1080], 'actDivider-II': [1920, 1080], 'actDivider-III': [1920, 1080], 'actDivider-IV': [1920, 1080] };
const PNG_ONLY = { flyBrain: true };

let pending = null;
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  const name = u.searchParams.get('name');
  if (req.method === 'GET' && u.pathname.startsWith('/media/')) {      // pictures for animations that draw existing stills
    const file = path.join(OUT, path.basename(u.pathname));
    if (!fs.existsSync(file)) { res.writeHead(404, { 'Access-Control-Allow-Origin': '*' }); res.end(); return; }
    res.writeHead(200, { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'image/png' });
    res.end(fs.readFileSync(file)); return;
  }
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
    const [w, h] = SIZE[name] || [1280, 720];
    const url = pathToFileURL(path.join(__dirname, 'capture.html')).href + '?name=' + name + '&port=' + port +
      '&w=' + w + '&h=' + h + (PNG_ONLY[name] ? '&png=1' : '');
    const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--force-device-scale-factor=1', '--hide-scrollbars',
      '--window-size=' + w + ',' + h, '--no-first-run', '--user-data-dir=' + profile, url], { stdio: 'ignore' });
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
      const size = fs.statSync(path.join(OUT, name + (PNG_ONLY[name] ? '.png' : '.gif'))).size;
      console.log(name + ': ' + msg + ' -> ' + (size / 1048576).toFixed(2) + ' MB');
    } catch (e) {
      failed = true;
      console.error(name + ' FAILED: ' + e.message);
    }
  }
  server.close();
  setTimeout(() => process.exit(failed ? 1 : 0), 2000);
});
