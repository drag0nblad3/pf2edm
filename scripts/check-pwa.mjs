import { chromium } from 'playwright';
const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  const url = 'http://localhost:8765/pf2edm/';
  await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
  await page.getByRole('navigation', { name: 'Campaign Front Page' }).waitFor({timeout:30000});
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, undefined, {timeout:60000});
  const manifest = await page.evaluate(async () => {
    const href = document.querySelector('link[rel="manifest"]').href;
    return (await fetch(href)).json();
  });
  if (manifest.scope !== '/pf2edm/') throw Error('Unexpected PWA scope');
  // Check the standalone test after the game service worker controls the tab.
  // Its fragment carries only a dummy port; no account or callback credentials.
  await page.goto(url + 'diagnostics/loopback.html#port=1455', {waitUntil:'domcontentloaded'});
  await page.getByRole('heading', {name:'Wayfinder loopback browser tests'}).waitFor({timeout:15000});
  const link = page.getByRole('link', {name:'Open via normal link'});
  await link.waitFor({timeout:15000});
  if (await link.getAttribute('href') !== 'http://127.0.0.1:1455/wayfinder-health?test=https-link') throw Error('Standalone diagnostic link is incorrect');
  // Exercise automatic navigation without a real OAuth listener.
  await page.route('http://127.0.0.1:1455/wayfinder-health?test=https-auto', route => route.fulfill({status:200,contentType:'text/plain',body:'Diagnostic redirect reached'}));
  await page.goto(url, {waitUntil:'domcontentloaded'});
  await page.goto(url + 'diagnostics/loopback.html#port=1455&auto=1', {waitUntil:'commit'});
  await page.waitForURL('http://127.0.0.1:1455/wayfinder-health?test=https-auto', {timeout:15000});
  await page.getByText('Diagnostic redirect reached').waitFor({timeout:15000});
  console.log('Standalone diagnostics bypass the PWA shell; automatic navigation reaches the mock local listener.');
  await page.goto(url, {waitUntil:'networkidle',timeout:60000});
  await page.getByRole('navigation', {name:'Campaign Front Page'}).waitFor({timeout:30000});
  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.getByRole('navigation', { name: 'Campaign Front Page' }).waitFor({timeout:30000});
  if (errors.length) throw Error(errors.join('\n'));
  console.log('Repository-subpath app boots online and reloads offline.');
} finally { await browser.close(); }
