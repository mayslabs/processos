const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const os = require('node:os');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const output = path.join(os.tmpdir(), 'legal-login-qa');
fs.mkdirSync(output, { recursive: true });

// Firebase is replaced only at the test boundary. No credentials or reset emails leave the browser.
const server = http.createServer((request, response) => {
  const pathname = new URL(request.url, 'http://localhost').pathname;
  const relative = pathname === '/' ? 'index.html' : decodeURIComponent(pathname.slice(1));
  const file = path.resolve(root, relative);
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    response.writeHead(404).end();
    return;
  }
  const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2' };
  response.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
  let content = fs.readFileSync(file);
  if (relative === 'legal-ui.js') content = Buffer.from(content.toString().replace(/\binitFirebase\(\);\s*$/, ''));
  response.end(content);
});

async function installAuthStub(page, resetError = '') {
  await page.evaluate(code => {
    window.authCalls = { persistence: [], logins: [], resets: [] };
    window.firebase = { auth: { Auth: { Persistence: { SESSION: 'session' } } } };
    auth = {
      setPersistence(value) { window.authCalls.persistence.push(value); return Promise.resolve(); },
      signInWithEmailAndPassword(email, password) {
        window.authCalls.logins.push({ email, password });
        return Promise.reject({ code: 'auth/invalid-credential' });
      },
      sendPasswordResetEmail(email) {
        window.authCalls.resets.push(email);
        return code ? Promise.reject({ code }) : Promise.resolve();
      },
    };
  }, resetError);
}

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || (process.platform === 'win32' ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' : undefined),
    headless: true,
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1562, height: 794 }, timezoneId: 'America/Sao_Paulo' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('https://**/*', route => route.abort());
    await page.clock.setFixedTime(new Date('2026-12-10T15:00:00Z'));
    const url = `http://127.0.0.1:${server.address().port}`;
    await page.goto(url);
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.locator('#auth-view').isVisible(), true);
    assert.equal(await page.locator('.main').isVisible(), false);
    assert.equal(await page.locator('#auth-greeting').textContent(), 'Boa tarde!');
    assert.equal(await page.locator('#auth-date').textContent(), 'Quinta-feira, 10 de dezembro');
    assert.equal(await page.locator('#auth-password').getAttribute('type'), 'password');
    await page.screenshot({ path: path.join(output, 'login-desktop.png') });

    for (const [width, height] of [[1920, 1080], [1024, 768], [768, 1024], [390, 844], [320, 640], [844, 390]]) {
      await page.setViewportSize({ width, height });
      for (const [selector, size] of [
        ['.auth-input, .auth-heading p, #auth-submit-label', '14px'],
        ['.auth-label, .auth-remember, .auth-recovery, #auth-error', '13px'],
        ['#auth-brand-name, #auth-date', '16px'],
        ['#auth-title', '26px'],
        ['#auth-greeting', '30px'],
      ]) {
        const sizes = await page.locator(selector).evaluateAll(elements => elements.map(element => getComputedStyle(element).fontSize));
        assert.ok(sizes.length && sizes.every(actual => actual === size), `Incorrect type size for ${selector} at ${width}: ${sizes}`);
      }
      assert.equal(await page.locator('#auth-view').evaluate(element => element.scrollWidth <= element.clientWidth + 1), true, `Login overflow at ${width}`);
      assert.equal(await page.locator('.auth-card').evaluate(element => {
        const rect = element.getBoundingClientRect();
        return rect.left >= 0 && rect.right <= innerWidth;
      }), true, `Form outside viewport at ${width}`);
      assert.equal(await page.locator('.auth-options').evaluate(element => element.scrollWidth <= element.clientWidth + 1), true, `Options overflow at ${width}`);
      assert.equal(await page.locator('.auth-welcome').evaluate(element => {
        const brand = element.querySelector('.auth-brand').getBoundingClientRect();
        const greeting = element.querySelector('.auth-greeting').getBoundingClientRect();
        return greeting.top >= brand.bottom;
      }), true, `Greeting overlaps brand at ${width}`);
      if (width === 390 || width === 844) await page.screenshot({ path: path.join(output, `login-${width}.png`) });
    }
    await page.setViewportSize({ width: 1562, height: 794 });

    for (const [iso, greeting] of [['2026-12-10T04:00:00Z', 'Boa noite!'], ['2026-12-10T09:00:00Z', 'Bom dia!'], ['2026-12-10T21:00:00Z', 'Boa noite!']]) {
      await page.clock.setFixedTime(new Date(iso));
      await page.evaluate(() => legalUpdateAuthGreeting());
      assert.equal(await page.locator('#auth-greeting').textContent(), greeting);
    }

    await page.locator('#auth-password').fill('test-only-password');
    await page.getByRole('button', { name: 'Mostrar senha', exact: true }).click();
    assert.equal(await page.locator('#auth-password').getAttribute('type'), 'text');
    await page.getByRole('button', { name: 'Ocultar senha', exact: true }).click();
    assert.equal(await page.locator('#auth-password').getAttribute('type'), 'password');
    assert.equal(await page.locator('#auth-password').inputValue(), 'test-only-password');

    await installAuthStub(page);
    await page.locator('#auth-email').fill('QA@example.test');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await page.waitForFunction(() => document.getElementById('auth-error').textContent === 'E-mail ou senha inválidos.');
    assert.deepEqual(await page.evaluate(() => window.authCalls), { persistence: ['session'], logins: [{ email: 'qa@example.test', password: 'test-only-password' }], resets: [] });
    assert.equal(await page.locator('#auth-submit').isEnabled(), true);
    assert.equal(await page.locator('#auth-submit-label').textContent(), 'Entrar');
    assert.equal(await page.locator('#auth-submit .lucide-arrow-right').count(), 1);
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('legal-login-preferences'))), { rememberEmail: true, email: 'qa@example.test' });
    assert.equal(await page.evaluate(() => Object.values(localStorage).some(value => value.includes('test-only-password'))), false);

    await page.reload();
    assert.equal(await page.locator('#auth-email').inputValue(), 'qa@example.test');
    assert.equal(await page.locator('#auth-password').inputValue(), '');
    await page.locator('#auth-remember').uncheck();
    await page.reload();
    assert.equal(await page.locator('#auth-email').inputValue(), '');
    assert.equal(await page.locator('#auth-remember').isChecked(), false);

    await installAuthStub(page);
    await page.getByRole('button', { name: 'Esqueci a senha', exact: true }).click();
    assert.deepEqual(await page.evaluate(() => window.authCalls.resets), []);
    await page.locator('#auth-email').fill('qa@example.test');
    await page.getByRole('button', { name: 'Esqueci a senha', exact: true }).click();
    await page.waitForFunction(() => document.getElementById('auth-notice').classList.contains('on'));
    const confirmation = await page.locator('#auth-notice').textContent();
    assert.deepEqual(await page.evaluate(() => window.authCalls.resets), ['qa@example.test']);
    await installAuthStub(page, 'auth/user-not-found');
    await page.getByRole('button', { name: 'Esqueci a senha', exact: true }).click();
    await page.waitForFunction(() => window.authCalls.resets.length === 1);
    assert.equal(await page.locator('#auth-notice').textContent(), confirmation);
    await installAuthStub(page, 'auth/network-request-failed');
    await page.getByRole('button', { name: 'Esqueci a senha', exact: true }).click();
    await page.waitForFunction(() => document.getElementById('auth-error').textContent.includes('Verifique a conexão'));
    assert.equal(await page.locator('#auth-recovery').isEnabled(), true);

    await installAuthStub(page);
    await page.evaluate(() => {
      auth.sendPasswordResetEmail = email => {
        window.authCalls.resets.push(email);
        return new Promise(resolve => { window.resolvePasswordReset = resolve; });
      };
    });
    await page.getByRole('button', { name: 'Esqueci a senha', exact: true }).click();
    assert.equal(await page.locator('#auth-recovery').isDisabled(), true);
    await page.evaluate(() => legalRequestPasswordReset());
    assert.equal(await page.evaluate(() => window.authCalls.resets.length), 1);
    await page.evaluate(() => window.resolvePasswordReset());
    await page.waitForFunction(() => !document.getElementById('auth-recovery').disabled);

    await page.locator('#auth-password').fill('test-only-password');
    await page.getByRole('button', { name: 'Mostrar senha', exact: true }).click();
    await page.evaluate(() => leaveApp());
    assert.equal(await page.locator('#auth-password').inputValue(), '');
    assert.equal(await page.locator('#auth-password').getAttribute('type'), 'password');
    assert.equal(await page.locator('#auth-email').inputValue(), '');
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ passed: true, externalRequestsBlocked: true, screenshots: output, errors }));
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => {
  console.error(String(error.stack || error).slice(0, 2500));
  process.exitCode = 1;
  server.close();
});
