#!/usr/bin/env node
// Turns recordings and a demo.json into a video. Needs Node 22, ffmpeg and Chrome; no npm packages.
//   demo.mjs sheet CLIP.mp4 [from] [to]   CLIP.jpg: 24 frames with their times
//   demo.mjs stills demo.json             stills.jpg: every scene, to check before rendering
//   demo.mjs render demo.json OUT.mp4     1080p60 with sound; about as long as the video itself
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

if (+process.versions.node.split('.')[0] < 22) { console.error('Needs Node 22 or newer, this is ' + process.version); process.exit(1); }
const HERE = import.meta.dirname, [, , cmd, input, a, b] = process.argv;
const fail = msg => { console.error(msg); process.exit(1); };
if (!['sheet', 'stills', 'render'].includes(cmd) || !input || (cmd === 'render' && !a)) fail(readFileSync(import.meta.filename, 'utf8').split('\n').slice(1, 5).join('\n'));
const ff = args => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: ['ignore', 'inherit', 'inherit'] });
const probe = (file, what) => execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', what, '-of', 'json', file], { encoding: 'utf8' });

if (cmd === 'sheet') {
  const end = +(b ?? JSON.parse(probe(input, 'format=duration')).format.duration), from = +(a ?? 0), out = input.replace(/\.\w+$/, '') + '.jpg';
  const text = "drawtext=text='%{pts\\:flt}':x=6:y=h-30:fontsize=17:fontcolor=white:box=1:boxcolor=black@.7:boxborderw=4";
  ff(['-i', input, '-vf', `fps=60,trim=${from}:${end},fps=${24 / (end - from)},scale=156:-1,${text},tile=12x2:padding=3:color=gray`, '-frames:v', '1', out]);
  console.log(out); process.exit(0);
}

// --- demo.json, with the brand it names under it, and each clip as frames
const dir = path.dirname(path.resolve(input)), own = JSON.parse(readFileSync(input, 'utf8'));
const brandFile = own.brand && path.resolve(dir, own.brand), brand = brandFile ? JSON.parse(readFileSync(brandFile, 'utf8')) : {};
// The logo and fonts of a brand are looked for beside it.
if (brand.logo) brand.logo = path.resolve(path.dirname(brandFile), brand.logo);
for (const w in brand.fonts) brand.fonts[w] = path.resolve(path.dirname(brandFile), brand.fonts[w]);
const demo = { ...brand, ...own, colors: { ...brand.colors, ...own.colors }, clips: {} };
const fileUrl = f => { const p = path.resolve(dir, f); if (!existsSync(p)) fail('Missing file: ' + p); return pathToFileURL(p).href; };
if (!demo.name || !demo.logo || !demo.scenes?.length) fail('demo.json needs name, logo (or a brand) and scenes');
demo.logo = fileUrl(demo.logo);
const frames = path.join(dir, '.frames');
for (const clip of new Set(demo.scenes.flatMap(s => s.row ? s.row.map(r => r.clip) : s.clip ? [s.clip] : []))) {
  const src = path.join(dir, clip + '.mp4'), to = path.join(frames, clip), taps = path.join(dir, clip + '.taps.json');
  if (!existsSync(src)) fail('Missing recording: ' + src);
  if (!existsSync(to) || statSync(to).mtimeMs < statSync(src).mtimeMs) {
    rmSync(to, { recursive: true, force: true }); mkdirSync(to, { recursive: true });
    ff(['-i', src, '-vf', 'fps=60', '-q:v', '3', path.join(to, '%05d.jpg')]);
  }
  const { width: w, height: h } = JSON.parse(probe(src, 'stream=width,height')).streams[0];
  demo.clips[clip] = { dir: pathToFileURL(to).href, frames: readdirSync(to).length, w, h, taps: existsSync(taps) ? JSON.parse(readFileSync(taps, 'utf8')) : [] };
}
const fonts = Object.entries(demo.fonts ?? {}).map(([weight, f]) => `@font-face{font-family:Brand;font-weight:${weight};src:url("${fileUrl(f)}")}`).join('');
const page = path.join(dir, '.film.html');
writeFileSync(page, readFileSync(path.join(HERE, 'film.html'), 'utf8').replace('/*FONTS*/', () => fonts).replace('/*DEMO*/null', () => JSON.stringify(demo).replace(/</g, '\\u003c')));

// --- Chrome, over its own debugging protocol
const chromePath = process.env.CHROME ?? [
  ...(process.env.PATH ?? '').split(path.delimiter).flatMap(d => ['google-chrome-stable', 'google-chrome', 'chromium', 'chromium-browser'].map(n => path.join(d, n))),
  ...['Google Chrome', 'Chromium', 'Microsoft Edge'].map(n => `/Applications/${n}.app/Contents/MacOS/${n}`),
  ...[process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean).flatMap(d => ['Google/Chrome', 'Microsoft/Edge'].map(n => path.join(d, n, 'Application', n.endsWith('Edge') ? 'msedge.exe' : 'chrome.exe'))),
].find(existsSync) ?? fail('Chrome or Chromium was not found: set CHROME to its path');
const profile = mkdtempSync(path.join(tmpdir(), 'app-demo-'));
const chrome = spawn(chromePath, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--allow-file-access-from-files', '--no-first-run', '--hide-scrollbars', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'], { stdio: ['ignore', 'ignore', 'pipe'] });
process.on('exit', () => { chrome.kill('SIGKILL'); try { rmSync(profile, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 }); } catch {} });
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1));
const wsUrl = await new Promise((res, rej) => { let s = ''; chrome.stderr.on('data', d => { s += d; const m = s.match(/ws:\/\/\S+/); if (m) res(m[0]); }); chrome.on('exit', () => rej(new Error('Chrome stopped: ' + s))); });
const ws = new WebSocket(wsUrl), waiting = new Map(); let id = 0;
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
ws.onclose = () => fail('Lost the connection to Chrome');
ws.onmessage = e => { const m = JSON.parse(e.data), w = waiting.get(m.id); if (!w) return; waiting.delete(m.id); m.error ? w[1](new Error(m.error.message)) : w[0](m.result); };
const send = (method, params = {}, sessionId) => new Promise((res, rej) => {
  const n = ++id, late = setTimeout(() => rej(new Error(`Chrome did not answer ${method} in 60 s`)), 60000);
  waiting.set(n, [r => { clearTimeout(late); res(r); }, e => { clearTimeout(late); rej(e); }]);
  ws.send(JSON.stringify({ id: n, method, params, sessionId }));
});
async function open() {
  const { browserContextId } = await send('Target.createBrowserContext');
  const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const run = async expression => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
  // Otherwise Chrome hides some of the tabs, and a hidden one never answers a screenshot.
  await send('Emulation.setFocusEmulationEnabled', { enabled: true }, sessionId);
  await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false }, sessionId);
  await send('Page.navigate', { url: pathToFileURL(page).href }, sessionId);
  await run(`new Promise((res,rej)=>{const go=()=>window.VIDEO?res():rej(Error('The page did not start: '+(window.__err||'see .film.html')));document.readyState==='complete'?go():addEventListener('load',go)})`);
  const missing = await run(`Promise.all([...document.fonts].map(f=>f.load().catch(()=>{}))).then(()=>[...document.fonts].filter(f=>f.status!=='loaded').length)`);
  if (missing) console.warn('A brand font did not load');
  return { run, shot: async t => { await run(`seek(${t})`); return Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 95 }, sessionId)).data, 'base64'); } };
}
const first = await open(), V = await first.run('VIDEO');

if (cmd === 'stills') {
  const times = V.scenes.flatMap(s => ({ clip: [.07, .25, .4, .55, .7, .85, .97], row: [.35, .9], title: [.8], intro: [.8], end: [.9] })[s.kind].map(k => s.start + s.len * k));
  const tmp = mkdtempSync(path.join(tmpdir(), 'app-demo-stills-'));
  for (const [i, t] of times.entries()) writeFileSync(path.join(tmp, String(i).padStart(3, '0') + '.jpg'), await first.shot(t));
  ff(['-framerate', '1', '-i', path.join(tmp, '%03d.jpg'), '-vf', `scale=380:-1,tile=5x${Math.ceil(times.length / 5)}:padding=4:color=gray`, '-frames:v', '1', path.join(dir, 'stills.jpg')]);
  rmSync(tmp, { recursive: true });
  console.log(path.join(dir, 'stills.jpg'));
  for (const s of V.scenes) console.log(`${s.start.toFixed(1)}s ${s.kind} ${s.len.toFixed(1)}s`);
  console.log(`total ${V.duration.toFixed(1)}s`); process.exit(0);
}

const out = path.resolve(a), N = Math.round(V.duration * 60), workers = Math.max(1, Math.min(10, availableParallelism() - 2)), per = Math.ceil(N / workers), tmp = mkdtempSync(path.join(dir, '.render-'));
let done = 0;
const parts = await Promise.all(Array.from({ length: Math.ceil(N / per) }, async (_, w) => {
  const file = path.join(tmp, `${w}.mp4`), tab = w ? await open() : first;
  const enc = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', '60', '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '16', '-preset', 'medium', file], { stdio: ['pipe', 'inherit', 'inherit'] });
  const closed = new Promise((res, rej) => enc.on('close', c => c ? rej(new Error('ffmpeg ' + c)) : res()));
  for (let i = w * per; i < Math.min(N, (w + 1) * per); i++) {
    if (!enc.stdin.write(await tab.shot(i / 60))) await new Promise(r => enc.stdin.once('drain', r));
    if (++done % 600 === 0) console.log(`${done}/${N} frames`);
  }
  enc.stdin.end(); await closed; return file;
}));
const pcm = await first.run(`(async()=>{const sr=48000,ctx=new OfflineAudioContext(2,Math.ceil(sr*VIDEO.duration),sr);await buildAudio(ctx);const b=await ctx.startRendering(),L=b.getChannelData(0),R=b.getChannelData(1),o=new Int16Array(L.length*2);for(let i=0;i<L.length;i++){o[2*i]=Math.max(-1,Math.min(1,L[i]))*32767;o[2*i+1]=Math.max(-1,Math.min(1,R[i]))*32767;}const u=new Uint8Array(o.buffer);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)})()`);
writeFileSync(path.join(tmp, 'a.pcm'), Buffer.from(pcm, 'base64'));
writeFileSync(path.join(tmp, 'list.txt'), parts.map(p => `file '${p.replaceAll("'", "'\\''")}'`).join('\n'));
ff(['-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'list.txt'), '-f', 's16le', '-ar', '48000', '-ac', '2', '-i', path.join(tmp, 'a.pcm'), '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '48000', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', out]);
rmSync(tmp, { recursive: true }); rmSync(frames, { recursive: true }); rmSync(page);
const got = JSON.parse(probe(out, 'format=duration')).format.duration;
if (Math.abs(got - V.duration) > .2) fail(`The video is ${got}s, not ${V.duration.toFixed(1)}s`);
console.log(`${out}  ${(+got).toFixed(1)}s  ${(statSync(out).size / 1e6).toFixed(1)} MB`);
process.exit(0);
