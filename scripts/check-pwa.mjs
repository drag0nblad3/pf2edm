import { chromium } from 'playwright';
const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  const url = 'http://localhost:8765/pf2edm/';
  await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
  await page.getByRole('navigation', { name: 'Grand Lodge Campaign Sections' }).waitFor({timeout:30000});
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, undefined, {timeout:60000});
  const manifest = await page.evaluate(async () => {
    const href = document.querySelector('link[rel="manifest"]').href;
    return (await fetch(href)).json();
  });
  if (manifest.scope !== '/pf2edm/') throw Error('Unexpected PWA scope');
  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.getByRole('navigation', { name: 'Grand Lodge Campaign Sections' }).waitFor({timeout:30000});
  if (errors.length) throw Error(errors.join('\n'));
  console.log('Repository-subpath app boots online and reloads offline.');
} finally { await browser.close(); }
