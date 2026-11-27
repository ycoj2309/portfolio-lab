// Tests of the editorial version (portfolio_v2.html): entry, the 7 projects, crate, map + guide, copilot.
const { test, expect } = require('@playwright/test');

const URL = '/portfolio_v2.html';
function failOn(page){
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  return errs;
}

test('v2 : entrée par l’iris, aucun texte brut, aucune erreur', async ({ page }) => {
  const errs = failOn(page);
  await page.goto(URL);
  await page.click('#enter');
  await expect(page.locator('#intro')).toHaveClass(/gone/, { timeout: 4000 });
  await expect(page.locator('body')).toHaveClass(/entered/);
  const raw = await page.evaluate(() => [...document.querySelectorAll('[data-t]')].filter(e => e.textContent.trim() === e.dataset.t).map(e => e.dataset.t));
  expect(raw).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  expect(errs).toEqual([]);
});

test('v2 : les 7 projets s’ouvrent, avec précédent / suivant', async ({ page }) => {
  const errs = failOn(page);
  await page.goto(URL + '?nointro');
  await expect(page.locator('.pc')).toHaveCount(7);
  for (const id of ['hsentinel','nba','todomaking','olist','payfit','mirakl','safran']){
    await page.locator(`.pc[data-pid="${id}"]`).scrollIntoViewIfNeeded();
    await page.locator(`.pc[data-pid="${id}"]`).click();
    await expect(page.locator('#sheet')).toHaveClass(/open/);
    await expect(page.locator('#sh-panel .sh-h')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#sheet')).not.toHaveClass(/open/);
  }
  await page.locator('.pc[data-pid="hsentinel"]').click();
  await page.click('[data-sh="next"]');
  await expect(page.locator('#sh-panel .sh-h')).toContainText('NBA');
  expect(errs).toEqual([]);
});

test('v2 : coffre — constellation, compétence → projet', async ({ page }) => {
  await page.goto(URL + '?nointro');
  await page.locator('#competences').scrollIntoViewIfNeeded();
  await page.click('#v-const');
  await expect(page.locator('#sk-box')).toHaveClass(/const/);
  await page.evaluate(() => Skills.selectByName('n8n'));
  await expect(page.locator('#sk-card h3')).toHaveText('n8n');
  await page.locator('#sk-card .chip').first().click();
  await expect(page.locator('#sheet')).toHaveClass(/open/);
});

test('v2 : plan + guide computer use jusqu’au CV', async ({ page }) => {
  await page.goto(URL + '?nointro');
  await page.click('#b-plan');
  await expect(page.locator('#plan')).toHaveClass(/open/);
  await page.click('#pl-list button[data-d="cv"]');
  await expect(page.locator('#guide-cap .gc-s')).toHaveText('3 / 3', { timeout: 9000 });
  const r = await page.locator('#c-cv').boundingBox();
  const vh = page.viewportSize().height;
  expect(r.y).toBeGreaterThan(0); expect(r.y + r.height).toBeLessThan(vh);
});

test('v2 : copilote — compétence, fait, et refus d’inventer', async ({ page }) => {
  await page.goto(URL + '?nointro');
  await page.evaluate(async () => { openChat(); await Copilot.ask('Sait-il utiliser n8n ?'); await Copilot.ask('Quel est son salaire ?'); });
  const msgs = page.locator('#ch-log .msg.b');
  await expect(msgs.nth(1)).toContainText('n8n');
  await expect(msgs.nth(2)).toContainText(/inventer|make it up/);
});

test('v2 : langue FR ⇄ EN', async ({ page }) => {
  await page.goto(URL + '?nointro');
  await page.evaluate(() => localStorage.removeItem('jcss_lang'));
  const before = await page.locator('#b-lang').textContent();
  await page.click('#b-lang');
  expect(await page.locator('#b-lang').textContent()).not.toBe(before);
  const raw = await page.evaluate(() => [...document.querySelectorAll('[data-t]')].filter(e => e.textContent.trim() === e.dataset.t).map(e => e.dataset.t));
  expect(raw).toEqual([]);
});
