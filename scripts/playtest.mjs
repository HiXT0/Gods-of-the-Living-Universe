// Drives the real app in headless Chrome and captures screenshots at an exact viewport.
// Usage: node scripts/playtest.mjs <baseUrl> <prefix> <width> <height> <cdpPort> [scenario]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const [baseUrl = 'http://127.0.0.1:5174/', prefix = 'pt', widthArg = '1920', heightArg = '1080', portArg = '9350', scenario = 'full'] = process.argv.slice(2);
const width = Number(widthArg);
const height = Number(heightArg);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'gotlu-play-'));
const chrome = spawn(
  chromePath,
  [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--no-first-run',
    '--no-default-browser-check',
    '--autoplay-policy=no-user-gesture-required',
    `--user-data-dir=${profile}`,
    `--remote-debugging-port=${portArg}`,
    'about:blank',
  ],
  { stdio: 'ignore' },
);

async function waitForVersion() {
  for (let i = 0; i < 80; i += 1) {
    try {
      const res = await fetch(`http://127.0.0.1:${portArg}/json/version`);
      if (res.ok) return;
    } catch {
      // not ready
    }
    await sleep(150);
  }
  throw new Error('Chrome DevTools endpoint did not start.');
}

const failures = [];
const pageErrors = [];
let send;
let ws;

async function evaluate(expression) {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (res.exceptionDetails) {
    return { __error: res.exceptionDetails.text ?? 'evaluate error' };
  }
  return res.result?.value;
}

async function click(selector, text = '', exact = false, required = true) {
  const expr = `(() => {
    const els = [...document.querySelectorAll(${JSON.stringify(selector)})].filter((e) => e.getClientRects().length > 0);
    const norm = (s) => (s || '').replace(/\\s+/g, ' ').trim().toLowerCase();
    const t = norm(${JSON.stringify(text)});
    let el = els.find((e) => {
      const tx = norm(e.innerText || e.textContent || e.getAttribute('aria-label') || '');
      if (!t) return true;
      return ${exact ? 'tx === t' : 'tx.includes(t)'};
    });
    if (!el) return 'MISSING [' + ${JSON.stringify(selector)} + ' :: ' + ${JSON.stringify(text)} + '] found=' + els.length + ' texts=' + els.slice(0, 8).map((e) => norm(e.innerText || e.textContent).slice(0, 28)).join(' | ');
    if (el.disabled) return 'DISABLED [' + norm(el.innerText || el.textContent).slice(0, 60) + ']';
    el.scrollIntoView({ block: 'center', inline: 'center' });
    el.click();
    return 'OK [' + norm(el.innerText || el.textContent || el.getAttribute('aria-label')).slice(0, 70) + ']';
  })()`;
  const result = await evaluate(expr);
  console.log(`  click ${selector} "${text}" => ${result}`);
  if (typeof result === 'string' && result.startsWith('OK')) {
    await sleep(550);
    return true;
  }
  if (required) failures.push(`click ${selector} "${text}": ${result}`);
  return false;
}

async function clickNth(selector, n, required = true) {
  const expr = `(() => {
    const els = [...document.querySelectorAll(${JSON.stringify(selector)})].filter((e) => e.getClientRects().length > 0);
    const el = els[${n}];
    if (!el) return 'MISSING nth ${n} found=' + els.length;
    el.scrollIntoView({ block: 'center' });
    el.click();
    return 'OK [' + (el.innerText || el.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 70) + ']';
  })()`;
  const result = await evaluate(expr);
  console.log(`  clickNth ${selector}[${n}] => ${result}`);
  if (typeof result === 'string' && result.startsWith('OK')) {
    await sleep(450);
    return true;
  }
  if (required) failures.push(`clickNth ${selector}[${n}]: ${result}`);
  return false;
}

async function nav(label) {
  await click('.g-nav-btn', label, true);
  await sleep(450);
}

async function scrollMain(selector, top) {
  await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (el) el.scrollTop = ${top}; return el ? el.scrollTop : 'no-el'; })()`);
  await sleep(300);
}

async function setInput(selector, value, required = true) {
  const expr = `(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return 'MISSING';
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
    setter.call(el, ${JSON.stringify(value)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return 'OK';
  })()`;
  const result = await evaluate(expr);
  console.log(`  setInput ${selector} => ${result}`);
  if (result !== 'OK' && required) failures.push(`setInput ${selector}: ${result}`);
}

async function shot(name, wait = 500) {
  await sleep(wait);
  const infoRaw = await evaluate(`JSON.stringify((() => {
    const de = document.documentElement;
    const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const bad = [...document.querySelectorAll('button, .g-btn, .g-panel, .g-card-block, .g-god-detail, h1, h2, .g-badge')]
      .filter((el) => visible(el) && !el.closest('.g-map-svg') && !el.closest('.g-filter-row') && !el.closest('.g-nav') && !el.closest('.g-results-bg'))
      .filter((el) => { const r = el.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1; })
      .slice(0, 5)
      .map((el) => (el.className || el.tagName) + ':' + (el.innerText || '').replace(/\\s+/g, ' ').slice(0, 26));
    const clipped = [...document.querySelectorAll('.g-btn, .g-power-copy strong, .g-stat-copy strong, .g-god-copy > strong, .g-tile strong')]
      .filter((el) => visible(el) && (el.scrollWidth > el.clientWidth + 1) && getComputedStyle(el).overflow === 'hidden')
      .slice(0, 4)
      .map((el) => (el.innerText || '').replace(/\\s+/g, ' ').slice(0, 30));
    const screen = document.querySelector('.g-screen, .celestial-opening, .drought-screen');
    return {
      w: innerWidth, h: innerHeight, sw: de.scrollWidth, sh: de.scrollHeight,
      screen: screen ? screen.className : 'none',
      bad, clipped,
      notice: (document.querySelector('.g-notice-text') || {}).innerText || '',
      heading: (document.querySelector('.g-screen h1, .celestial-title') || {}).innerText || '',
    };
  })())`);
  let info = {};
  try {
    info = JSON.parse(infoRaw);
  } catch {
    info = { raw: infoRaw };
  }
  console.log(`shot ${prefix}-${name}: screen=${info.screen} w=${info.w} sw=${info.sw} heading="${info.heading}" notice="${(info.notice || '').slice(0, 80)}" bad=${JSON.stringify(info.bad)} clipped=${JSON.stringify(info.clipped)}`);
  if (info.sw > info.w + 1) failures.push(`horizontal overflow on ${name}: ${info.sw} > ${info.w}`);
  if (info.bad && info.bad.length > 0) failures.push(`elements out of viewport on ${name}: ${info.bad.join('; ')}`);
  const shotRes = await send('Page.captureScreenshot', { format: 'png' });
  const out = path.join('screenshots', `${prefix}-${name}.png`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, Buffer.from(shotRes.data, 'base64'));
}

try {
  await waitForVersion();
  const target = await (await fetch(`http://127.0.0.1:${portArg}/json/new?about:blank`, { method: 'PUT' })).json();
  ws = new WebSocket(target.webSocketDebuggerUrl);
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
    if (msg.method === 'Runtime.exceptionThrown') {
      pageErrors.push(msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text || 'exception');
    }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      pageErrors.push(msg.params.args.map((a) => a.value || a.description || '').join(' '));
    }
  });
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve);
    ws.addEventListener('error', reject);
  });
  send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      nextId += 1;
      pending.set(nextId, { resolve, reject });
      ws.send(JSON.stringify({ id: nextId, method, params }));
    });

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: width < 500,
  });
  await send('Page.navigate', { url: baseUrl });
  await sleep(3000);

  if (scenario === 'title') {
    await shot('title');
  } else {
    // 1. Title -> start a new Godling season
    await shot('00-title');
    await click('.celestial-cta', 'Enter the Solar System');
    await sleep(900);
    await shot('01-world-system');

    // 2. Region map, follow the first clue
    await click('.g-seg button', 'Region Map');
    await sleep(500);
    await shot('02-world-region');
    await click('.g-tour .g-btn', 'Show me on the map', false, false);
    await sleep(700);
    await shot('03-site-panel');
    await click('.g-site-panel .g-btn.primary', 'Explore for');
    await sleep(900);
    await shot('04-site-explored');
    if (await evaluate(`document.querySelectorAll('.g-site-panel .g-close').length`) > 0) {
      await click('.g-site-panel .g-close');
      await sleep(350);
    }
    await shot('05-objective-rest');

    if (width <= 719) {
      const rectOf = (sel) => `(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; })()`;
      const diag = await evaluate(`(() => {
        const el = document.querySelector('.g-objective-close');
        if (!el) return 'no-el';
        const r = el.getBoundingClientRect();
        const panel = el.closest('.g-panel');
        const topEl = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return JSON.stringify({
          close: ${rectOf('.g-objective-close')},
          panel: ${rectOf('.g-panel.g-world-panel')},
          world: ${rectOf('.g-world')},
          notice: ${rectOf('.g-notice-bar')},
          panelScroll: panel ? [panel.scrollTop, panel.clientHeight, panel.scrollHeight, getComputedStyle(panel).maxHeight] : null,
          topAtCenter: topEl ? topEl.className || topEl.tagName : null,
        });
      })()`);
      console.log('  objective-close:', diag);
      const closeHit = await evaluate(`(() => {
        const el = document.querySelector('.g-objective-close');
        if (!el) return 'missing';
        const r = el.getBoundingClientRect();
        const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
        const top = document.elementFromPoint(cx, cy);
        if (!top) return 'nothing-at-point';
        if (top !== el && !el.contains(top)) return 'covered-by ' + (top.className || top.tagName);
        el.click();
        return 'OK';
      })()`);
      console.log('  tap objective-close =>', closeHit);
      if (String(closeHit).startsWith('OK')) {
        await sleep(450);
        await shot('05b-objective-minimized');
        const fabHit = await evaluate(`(() => {
          const el = document.querySelector('.g-objective-fab');
          if (!el) return 'missing';
          const r = el.getBoundingClientRect();
          const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          if (!top) return 'nothing-at-point';
          if (top !== el && !el.contains(top)) return 'covered-by ' + (top.className || top.tagName);
          el.click();
          return 'OK';
        })()`);
        console.log('  tap objective-fab =>', fabHit);
        if (!String(fabHit).startsWith('OK')) failures.push(`objective FAB was not tappable: ${fabHit}`);
        await sleep(450);
        await shot('05c-objective-restored');
        const restored = await evaluate(`!!document.querySelector('.g-objective .g-btn.primary')`);
        if (!restored) failures.push('objective was not restored after clicking the FAB');
      } else {
        failures.push(`phone objective close button was not tappable: ${closeHit}`);
      }
    }

    // 3. Rest until Orb Hour -> contest
    await click('.g-objective .g-btn.primary', 'Rest until Orb Hour');
    await sleep(1400);
    await shot('06-contest-bid');
    if (await click('.g-quick', '30', true, false)) {
      await sleep(200);
      await click('.g-contest-card .g-btn.primary', 'Seal secret bid');
      await sleep(700);
      await shot('07-contest-sealed');
      await click('.g-contest-card .g-btn.primary', 'Reveal Round');
      await sleep(900);
      await shot('08-contest-round2');
      // Round 2: spend the maximum remaining, seal, reveal
      if (await click('.g-quick', 'Max', true, false)) {
        await sleep(200);
        await click('.g-contest-card .g-btn.primary', 'Seal secret bid', false, false);
        await sleep(600);
        await click('.g-contest-card .g-btn.primary', 'Reveal Round', false, false);
        await sleep(900);
      } else {
        await click('.g-contest-card .g-btn.ghost', 'Let this round pass', false, false);
        await sleep(900);
      }
      await shot('09-contest-round3');
      // Round 3: if a bid is possible, seal it; otherwise let the round pass. Then reveal.
      const r3Bid = await evaluate(`(() => { const btn = [...document.querySelectorAll('.g-quick')].find((b) => b.innerText.trim() === 'Max'); return btn && !btn.disabled ? 'OPEN' : 'SHUT'; })()`);
      if (r3Bid === 'OPEN') {
        await click('.g-quick', 'Max', true, false);
        await sleep(200);
        const sealed = await click('.g-contest-card .g-btn.primary', 'Seal secret bid', false, false);
        if (sealed) {
          await sleep(600);
          await click('.g-contest-card .g-btn.primary', 'Reveal final', false, false);
          await sleep(1000);
        }
      }
      if ((await evaluate(`document.querySelectorAll('.g-contest-card').length`)) > 0) {
        await click('.g-contest-card .g-btn.ghost', 'Let this round pass', false, false);
        await sleep(1100);
      }
      await shot('10-after-contest');
    }

    const afterContest = await evaluate(`(() => {
      const heading = (document.querySelector('.g-screen h1, .g-screen h2') || {}).innerText || '';
      const primary = [...document.querySelectorAll('.g-btn.primary')].map((b) => b.innerText.replace(/\\s+/g, ' ').trim());
      return JSON.stringify({ heading, primary });
    })()`);
    console.log('  state after contest:', afterContest);
    const after = JSON.parse(afterContest);
    if ((after.primary || []).some((t) => t.includes('Design your species'))) {
      await click('.g-btn.primary', 'Design your species');
      await sleep(600);
      await shot('10b-species-after-win');
    } else if ((after.primary || []).some((t) => t.includes('Return to the world'))) {
      await click('.g-btn.primary', 'Return to the world');
      await sleep(700);
      await shot('11-world-after-contest');
    } else {
      // maybe auto-opened species after win, or still on contest
      await shot('11-world-after-contest');
    }

    // 4. Settings -> developer drawer -> grant Orb
    await nav('Settings');
    await shot('12-settings');
    const toggles = await evaluate(`JSON.stringify([...document.querySelectorAll('.g-toggle')].map((b) => b.innerText))`);
    console.log('  toggles:', toggles);
    await clickNth('.g-toggle', 2);
    await click('.g-dev-toggle', 'Developer tools');
    await shot('13-settings-dev');
    await click('.g-dev-drawer .g-btn', 'Fill Aether');
    await sleep(600);
    await click('.g-dev-drawer .g-btn', 'Grant an Orb to me');
    await sleep(1200);
    await shot('14-species-founding');

    // 5. Design species
    if (await click('.g-tile.habitat', 'Wetland', false, false)) {
      await sleep(250);
      await click('.g-tile.body', 'Winged');
      await sleep(250);
      await click('.g-trait', 'Echolocation');
      await sleep(150);
      await click('.g-trait', 'Hive bond');
      await sleep(150);
      await click('.g-trait', 'Curious mind');
      await sleep(300);
      await shot('15-species-designed');
      await click('.g-species-controls .g-btn.primary.big', 'Found');
      await sleep(1100);
      await shot('16-world-dilemma');

      // 6. Answer the first dilemma with Bring rain
      await click('.g-event-card .g-choice.primary', 'Call the rain', false, false);
      await sleep(1600);
      await shot('17-world-after-rain');
    }

    // 7. People
    await nav('People');
    await sleep(700);
    await shot('18-people-top');
    await scrollMain('.g-people-screen', 560);
    await shot('19-people-lower');
    await scrollMain('.g-people-screen', 0);

    // 8. Gods detail
    await nav('Gods');
    await sleep(500);
    await shot('20-gods');
    await click('.g-god-card', '', false, false);
    await shot('21-god-detail');
    await click('.g-god-detail .g-btn.war', 'Open war council', false, false);
    await sleep(600);
    await shot('22-war-builder');
    await click('.g-declare-card .g-btn.war', 'Declare war on', false, false);
    await sleep(1000);
    await shot('23-war-active');
    await click('.g-war-card.active .g-btn.primary', 'Advance to', false, false);
    await sleep(1600);
    await shot('24-war-after-round');
    await scrollMain('.g-war-screen', 420);
    await shot('25-war-scrolled');
    await scrollMain('.g-war-screen', 0);

    // 9. Chronicle
    await nav('Chronicle');
    await shot('26-chronicle');

    // 10. Settings -> jump to season end -> results
    await nav('Settings');
    await click('.g-dev-toggle', 'Developer tools', false, false);
    const jumped = await click('.g-dev-drawer .g-btn', 'Jump to season end', false, false);
    if (jumped) {
      await sleep(2200);
      await shot('27-results', 600);
    } else {
      await shot('27-settings-fallback');
    }
  }
} catch (err) {
  failures.push(`SCRIPT ERROR: ${err?.message || err}`);
  console.error(err);
} finally {
  console.log('--- PLAYTEST SUMMARY ---');
  console.log('failures:', failures.length);
  for (const f of failures) console.log('  FAIL:', f);
  console.log('pageErrors:', pageErrors.length);
  for (const e of pageErrors.slice(0, 12)) console.log('  PAGE ERROR:', e.slice(0, 300));
  try {
    ws?.close();
  } catch {
    // ignore
  }
  chrome.kill();
  await sleep(300);
  try {
    fs.rmSync(profile, { recursive: true, force: true });
  } catch {
    // ignore
  }
  process.exitCode = failures.length > 0 || pageErrors.length > 0 ? 1 : 0;
}
