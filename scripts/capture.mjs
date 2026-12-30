// Captures a screenshot at an exact viewport with local Chrome via DevTools.
// Usage: node scripts/capture.mjs <url> <out.png> [width] [height] [waitMs] [port]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const [url, out, width = '360', height = '740', wait = '4000', port = '9333'] = process.argv.slice(2);
if (!url || !out) {
  console.error('Usage: node scripts/capture.mjs <url> <out.png> [width] [height] [waitMs] [port]');
  process.exit(1);
}

const candidates = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);
const chromePath = candidates.find((p) => fs.existsSync(p));
if (!chromePath) {
  console.error('No Chrome or Edge binary found. Set CHROME_PATH.');
  process.exit(1);
}

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'gotlu-cdp-'));
const chrome = spawn(
  chromePath,
  [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--no-first-run',
    '--no-default-browser-check',
    `--user-data-dir=${profile}`,
    `--remote-debugging-port=${port}`,
    'about:blank',
  ],
  { stdio: 'ignore' },
);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitForVersion() {
  for (let i = 0; i < 80; i += 1) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (res.ok) return;
    } catch {
      // not ready yet
    }
    await sleep(150);
  }
  throw new Error('Chrome DevTools endpoint did not start.');
}

try {
  await waitForVersion();
  const target = await (
    await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })
  ).json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  let nextId = 0;
  const pending = new Map();
  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(String(event.data));
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(JSON.stringify(msg.error)));
      else resolve(msg.result);
    }
  });
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve);
    ws.addEventListener('error', reject);
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      nextId += 1;
      pending.set(nextId, { resolve, reject });
      ws.send(JSON.stringify({ id: nextId, method, params }));
    });

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: Number(width),
    height: Number(height),
    deviceScaleFactor: 1,
    mobile: Number(width) < 500,
  });
  await send('Page.navigate', { url });
  await sleep(Number(wait));
  const metrics = await send('Runtime.evaluate', {
    expression:
      "JSON.stringify({w:innerWidth,h:innerHeight,sw:document.documentElement.scrollWidth,sh:document.documentElement.scrollHeight})",
    returnByValue: true,
  });
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, Buffer.from(shot.data, 'base64'));
  console.log(out, metrics.result.value);
  ws.close();
} catch (err) {
  console.error(err);
  process.exitCode = 1;
} finally {
  chrome.kill();
  await sleep(250);
  try {
    fs.rmSync(profile, { recursive: true, force: true });
  } catch {
    // ignore temp cleanup errors
  }
}
