// Rende le storie di assemblea.html in PNG 1080x1920 (node render.js <percorso-di-playwright>)
const { chromium } = require(process.argv[2] || 'playwright');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--allow-file-access-from-files'] });
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.goto('file://' + __dirname + '/assemblea.html');
  await p.waitForSelector('body[data-ready="1"]', { timeout: 20000 }); await p.waitForTimeout(800);
  for (const id of ['s1', 's2', 's3']) {
    const name = await p.locator('#' + id).getAttribute('data-name');
    await p.locator('#' + id).screenshot({ path: `${__dirname}/${name}.png` });
  }
  await b.close();
})();
