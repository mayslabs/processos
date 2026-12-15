const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const os = require('node:os');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const output = path.join(os.tmpdir(), 'legal-demo-qa');
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2' };
const server = http.createServer((request, response) => {
  const pathname = new URL(request.url, 'http://localhost').pathname;
  const file = path.resolve(root, pathname === '/' ? 'index.html' : pathname.slice(1));
  if (!file.startsWith(root + path.sep) || !types[path.extname(file)] || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    response.writeHead(404).end();
    return;
  }
  response.setHeader('Content-Type', types[path.extname(file)]);
  fs.createReadStream(file).pipe(response);
});

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || (process.platform === 'win32' ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' : undefined),
    headless: true,
  });
  try {
    fs.mkdirSync(output, { recursive: true });
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, timezoneId: 'America/Sao_Paulo' });
    const external = [], errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => {
      if (new URL(route.request().url()).origin === origin) return route.continue();
      external.push(route.request().url());
      return route.abort();
    });
    await page.addInitScript(() => {
      localStorage.setItem('legal-login-preferences', JSON.stringify({ rememberEmail: true, email: 'private@example.invalid' }));
      localStorage.setItem('workspaceId', 'pessoal');
      window.demoStorageAccess = [];
      for (const method of ['getItem', 'setItem', 'removeItem', 'clear']) {
        const original = Storage.prototype[method];
        Storage.prototype[method] = function (...args) {
          window.demoStorageAccess.push(method);
          return original.apply(this, args);
        };
      }
    });
    await page.goto(origin + '/?demo=1');
    await page.waitForSelector('.legal-demo-banner');
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.locator('#auth-view').count(), 0);
    assert.equal(await page.locator('.legal-card').count(), 7);
    assert.equal(await page.locator('[data-payment="demo-part-next"]').count(), 1);
    assert.equal(await page.getByRole('list', { name: 'Pagamentos atrasados', exact: true }).locator('[data-payment="demo-part-overdue"]').count(), 1);
    assert.equal(await page.evaluate(() => typeof firebase), 'undefined');
    assert.equal(await page.locator('script[src*="gstatic"]').count(), 0);
    assert.equal(await page.locator('body').innerText().then(text => text.includes('private@example.invalid')), false);
    assert.match(await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content'), /connect-src 'none'/);
    await page.screenshot({ path: path.join(output, 'demo-desktop.png'), fullPage: true });
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'Demo overflow at ' + width);
      if (width === 390) await page.screenshot({ path: path.join(output, 'demo-mobile.png'), fullPage: true });
    }
    await page.getByRole('checkbox', { name: 'Concluir Revisar a minuta do requerimento' }).click();
    assert.equal(await page.getByRole('checkbox', { name: 'Concluir Revisar a minuta do requerimento' }).count(), 0);
    await page.locator('#card-demo-01').click();
    assert.equal(await page.locator('#panel-name').textContent(), 'Marina Exemplo');
    await page.locator('#note-input').fill('Nota de teste temporária');
    await page.getByRole('button', { name: 'Salvar anotação' }).click();
    assert.equal(await page.getByText('Nota de teste temporária', { exact: true }).isVisible(), true);
    await page.getByRole('button', { name: 'Voltar ao quadro' }).click();
    await page.getByRole('button', { name: 'Novo cliente', exact: true }).click();
    await page.waitForFunction(() => document.activeElement?.id === 'f-name');
    await page.locator('#f-name').fill('Cadastro temporário de teste');
    await page.locator('#f-benefit').selectOption('BPC - Idoso');
    await page.getByRole('button', { name: 'Cadastrar cliente' }).click();
    assert.equal(await page.locator('#panel-name').textContent(), 'Cadastro temporário de teste');
    assert.deepEqual(await page.evaluate(() => window.demoStorageAccess), []);
    await page.getByRole('button', { name: 'Restaurar exemplos' }).click();
    await page.waitForSelector('.legal-card#card-demo-01');
    assert.equal(await page.locator('.legal-card').count(), 7);
    assert.equal(await page.getByRole('checkbox', { name: 'Concluir Revisar a minuta do requerimento' }).isVisible(), true);
    assert.deepEqual(await page.evaluate(() => window.demoStorageAccess), []);
    assert.deepEqual(external, []);
    assert.deepEqual(errors, []);
    console.log('Demo tested: no Firebase, external requests or browser storage access.');

    const privatePage = await browser.newPage();
    const sdkOrder = [];
    await privatePage.route('https://www.gstatic.com/firebasejs/**', route => {
      const component = new URL(route.request().url()).pathname.match(/firebase-(app|auth|database)-compat\.js$/)?.[1];
      sdkOrder.push(component);
      const stub = component === 'app' ? 'window.firebase = { initializeApp() {} };'
        : component === 'auth' ? `firebase.auth = Object.assign(() => ({
          setPersistence: async value => { window.privatePersistence = value; },
          onAuthStateChanged: callback => { callback(null); window.privateAuthReady = true; }
        }), { Auth: { Persistence: { SESSION: 'session' } } });` : '';
      return route.fulfill({ contentType: 'application/javascript', body: stub });
    });
    await privatePage.goto(origin);
    await privatePage.waitForFunction(() => window.privateAuthReady);
    assert.deepEqual(sdkOrder, ['app', 'auth', 'database']);
    assert.equal(await privatePage.evaluate(() => window.privatePersistence), 'session');
    assert.equal(await privatePage.locator('#auth-view').isVisible(), true);
    assert.equal(await privatePage.locator('.main').isVisible(), false);
    assert.equal(await privatePage.locator('.legal-demo-banner').count(), 0);
    console.log('Private entry tested: Firebase loads in order and the login remains required.');
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
  server.close();
});
