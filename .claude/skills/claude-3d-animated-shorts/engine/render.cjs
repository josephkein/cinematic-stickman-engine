// node render.cjs [out.mp4] [w] [h] [fps] [still-seconds...]
const http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const puppeteer = require('puppeteer-core');
const { outsideRepository, productionHome, resolveRenderRequest } = require('./production/workspace.cjs');
const [, , OUT = 'preview.mp4', w = '960', h = '540', fps = '24', ...stills] = process.argv;
const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream',
  '.hdr': 'application/octet-stream', '.exr': 'application/octet-stream',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.wasm': 'application/wasm',
};
const CHROME = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(f => fs.existsSync(f));
(async () => {
  const episode = process.env.EPISODE_ROOT && outsideRepository(process.env.EPISODE_ROOT);
  const output = process.env.FRAME_CACHE ? null : outsideRepository(path.isAbsolute(OUT) ? OUT : path.resolve(productionHome(), 'starter', OUT));
  const frameCache = process.env.FRAME_CACHE && outsideRepository(process.env.FRAME_CACHE);
  const srv = http.createServer((q, r) => { const f = resolveRenderRequest(q.url, episode); if (!f) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => srv.once('listening', resolve).once('error', reject));
  const port = srv.address().port;
  const graphicsArgs = {
    darwin: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
    win32: ['--force-high-performance-gpu'],
  };
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: graphicsArgs[process.platform] || [] });
  try {
  const page = await browser.newPage();
  const failures = [];
  page.on('requestfailed', r => failures.push(r.url()));
  page.on('response', r => { if (r.status() >= 400 && !r.url().endsWith('/favicon.ico')) failures.push(`HTTP ${r.status()} ${r.url()}`); });
  page.on('pageerror', e => failures.push(e.stack || e.message));
  page.on('console', m => console.log('console:', m.text()));
  await page.goto(`http://127.0.0.1:${port}/${process.env.PAGE || "index.html"}?w=${w}&h=${h}&look=${process.env.LOOK || 'c'}&style=${process.env.STYLE || 'ph'}${process.env.XQ || ''}`);
  await page.waitForFunction('window.ready', { timeout: 120000 }).catch(error => {
    throw new Error(failures.join('\n') || error.message);
  });
  if (process.env.CHECK_STYX_SEEK) {
    const duration = await page.evaluate(() => window.DUR);
    const sample = Math.min(.48, duration / 4);
    const get = seconds => page.evaluate(t => window.frame(t), seconds);
    const first = await get(sample);
    await get(duration * .72);
    const second = await get(sample);
    if (first === second) console.log('Seek check passed at '+sample+'s');
    else {
      const difference = await page.evaluate(async (a,b) => {
        const canvas=document.createElement('canvas');
        canvas.width=96; canvas.height=170;
        const ctx=canvas.getContext('2d',{willReadFrequently:true});
        async function pixels(source) {
          const image=await createImageBitmap(await (await fetch(source)).blob());
          ctx.drawImage(image,0,0,canvas.width,canvas.height);
          image.close();
          return ctx.getImageData(0,0,canvas.width,canvas.height).data;
        }
        const x=await pixels(a), y=await pixels(b);
        let error=0;
        for(let i=0;i<x.length;i++) error+=(x[i]-y[i])**2;
        return Math.sqrt(error/x.length)/255;
      },first,second);
      const status=difference<.004 ? 'Seek check passed within image tolerance' : 'Review seek variation';
      console.log(status+' at '+sample+'s (RMS '+difference.toFixed(5)+')');
      if (difference>=.004 && process.env.STYX_SEEK_REVIEW_DIR) {
        const review=outsideRepository(process.env.STYX_SEEK_REVIEW_DIR);
        fs.mkdirSync(review,{recursive:true});
        for(const [name,result] of [['direct',first],['after-cut',second]]) {
          fs.writeFileSync(path.join(review,name+'.jpg'),Buffer.from(result.split(',')[1],'base64'));
        }
      }
    }
  }
  if (frameCache) {
    const directory = frameCache;
    const total = Math.round((await page.evaluate(() => window.DUR)) * +fps);
    if (total !== +process.env.FRAME_TOTAL) throw new Error('Scene duration disagrees with the production plan');
    const adapter = await page.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' });
      const extension = gl?.getExtension('WEBGL_debug_renderer_info');
      return extension && gl.getParameter(extension.UNMASKED_RENDERER_WEBGL);
    });
    console.log('Capture GPU: ' + (adapter || 'unavailable'));
    const selected = JSON.parse(process.env.FRAME_RANGES || '[]');
    const framePath = i => path.join(directory, `frame-${String(i).padStart(6, '0')}.jpg`);
    fs.mkdirSync(directory, { recursive: true });
    const frames = selected.length
      ? selected.flatMap(([start, end]) => Array.from({ length: end - start }, (_, i) => start + i))
      : Array.from({ length: total }, (_, i) => i).filter(i => !fs.existsSync(framePath(i)));
    for (const [index, i] of frames.entries()) {
      const data = await page.evaluate(t => window.frame(t), i / +fps);
      if (failures.length) throw new Error(failures.join('\n'));
      if (!data.startsWith('data:image/jpeg;base64,')) throw new Error('Invalid JPEG at frame ' + i);
      const target = framePath(i), temporary = target + '.' + process.pid + '.tmp';
      fs.writeFileSync(temporary, Buffer.from(data.split(',')[1], 'base64'));
      fs.renameSync(temporary, target);
      if (index % 30 === 0) console.log('Captured ' + (index + 1) + '/' + frames.length);
    }
    console.log(`Captured ${frames.length} of ${total} frames`);
    return;
  }
  fs.mkdirSync(path.dirname(output), { recursive: true });
  if (stills.length) {
    for (const s of stills) { const d = await page.evaluate(t => window.frame(t), +s); if (!d.startsWith('data:image/jpeg;base64,')) throw new Error('Invalid JPEG at '+s); fs.writeFileSync(path.join(path.dirname(output), `still-${s}.jpg`), Buffer.from(d.split(',')[1], 'base64')); }
  } else {
    const dur = await page.evaluate(() => window.DUR), n = Math.round(dur * +fps), t0 = Date.now();
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', fps, '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '20', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', output]);
    const done = new Promise((resolve, reject) => {
      ff.on('error', reject);
      ff.on('close', code => code === 0 ? resolve() : reject(new Error('FFmpeg exited with code ' + code)));
    });
    for (let f = 0; f < n; f++) { const d = await page.evaluate(t => window.frame(t), f / +fps); if (!ff.stdin.write(Buffer.from(d.split(',')[1], 'base64'))) await new Promise(r => ff.stdin.once('drain', r)); if (f % 24 === 0) process.stdout.write(`\r${f}/${n}`); }
    ff.stdin.end(); await done; console.log(`\n${n} frames in ${((Date.now() - t0) / 1000).toFixed(0)}s -> ${output}`);
  }
  } finally {
    await browser.close();
    srv.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
