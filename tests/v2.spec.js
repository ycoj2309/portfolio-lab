// Tests of the editorial version (portfolio_v2.html): entry, the 7 projects, crate, map + guide, copilot.
const { test, expect } = require('@playwright/test');

const URL = '/portfolio_v2.html';
function failOn(page){
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  return errs;
}

test('v2 : entrée de nuit (maintenir), aucun texte brut, aucune erreur', async ({ page }) => {
  const errs = failOn(page);
  await page.goto(URL);
  await expect(page.locator('#intro')).toHaveClass(/named/, { timeout: 6000 });
  await page.click('#enter');                       // un simple clic ne suffit pas : il faut maintenir
  await expect(page.locator('#i-tip')).toHaveClass(/on/);
  await expect(page.locator('#intro')).not.toHaveClass(/rising/);
  const b = await page.locator('#enter').boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down(); await page.waitForTimeout(1900); await page.mouse.up();
  await expect(page.locator('#intro')).toHaveClass(/gone/, { timeout: 6000 });
  await expect(page.locator('body')).toHaveClass(/entered/);
  const raw = await page.evaluate(() => [...document.querySelectorAll('[data-t]')].filter(e => e.textContent.trim() === e.dataset.t).map(e => e.dataset.t));
  expect(raw).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  expect(errs).toEqual([]);
});

/* compte les pixels dessinés dans la boucle de fond */
const inked = (page) => page.evaluate(() => { const c = document.getElementById('horizon'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 0) n++; return n; });

test('v2 : boucle de fond — discrète, sans texte, vivante, sans gêner les boutons', async ({ page }) => {
  const errs = failOn(page);
  await page.goto(URL + '?nointro');
  await expect(page.locator('body')).toHaveClass(/entered/, { timeout: 6000 });
  const c = page.locator('#horizon');
  await expect(c).toHaveAttribute('aria-hidden', 'true');
  expect(await c.evaluate(e => getComputedStyle(e).pointerEvents)).toBe('none');
  expect(await inked(page)).toBeGreaterThan(500);
  /* elle bouge : deux images à 1,5 s d'écart diffèrent */
  const snap = () => page.evaluate(() => document.getElementById('horizon').toDataURL());
  const a1 = await snap(); await page.waitForTimeout(1500); const a2 = await snap();
  expect(a1 === a2).toBe(false);
  /* les boutons du haut de page restent cliquables par-dessus */
  await expect(page.locator('#cta-proj')).toBeVisible();
  expect(await page.evaluate(() => { const b = document.getElementById('cta-proj').getBoundingClientRect(); return document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2).closest('#cta-proj') !== null; })).toBe(true);
  expect(errs).toEqual([]);
});

test('v2 : boucle de fond figée quand le visiteur demande moins d’animations', async ({ page }) => {
  const errs = failOn(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(URL + '?nointro');
  await expect(page.locator('body')).toHaveClass(/entered/, { timeout: 6000 });
  expect(await inked(page)).toBeGreaterThan(500);
  const snap = () => page.evaluate(() => document.getElementById('horizon').toDataURL());
  const a1 = await snap(); await page.waitForTimeout(1500); const a2 = await snap();
  expect(a1 === a2).toBe(true);
  expect(errs).toEqual([]);
});

test('v2 : cartes PayFit et Mirakl en widget photo, images présentes et texte lisible', async ({ page }) => {
  const errs = failOn(page);
  await page.goto(URL + '?nointro');
  const cards = page.locator('#bento .t.photo');
  await expect(cards).toHaveCount(2);
  expect(await cards.evaluateAll(els => els.map(e => e.dataset.pid))).toEqual(['payfit', 'mirakl']);
  for (const src of ['img/carte_payfit.jpg', 'img/carte_mirakl.jpg']){
    const r = await page.request.get('/' + src); expect(r.status(), src).toBe(200);
  }
  /* le chiffre reste blanc sur la photo, même en thème clair */
  expect(await page.locator('#bento .t.photo .big').first().evaluate(e => getComputedStyle(e).color)).toBe('rgb(255, 255, 255)');
  expect(errs).toEqual([]);
});

test('v2 : le film « Voir où je vais » — s’ouvre, raconte la journée, se ferme', async ({ page }) => {
  const errs = failOn(page);
  await page.addInitScript(() => { try { localStorage.setItem('jcss_lang', 'fr'); } catch(e){} });
  await page.goto(URL + '?nointro');
  await expect(page.locator('#film-b')).toContainText('Voir où je vais');
  await expect(page.locator('#film-b')).toContainText('une journée type');
  await expect(page.locator('#film')).toBeHidden();
  await page.locator('#film-b').click();
  await expect(page.locator('#film')).toBeVisible();
  await expect(page.locator('#film .fl-sub')).toHaveText('Le matin, je travaille.', { timeout: 6000 });
  await expect(page.locator('#film .fl-stage .sh')).toHaveCount(9);
  /* l'horloge de la journée type démarre à l'aube */
  await expect(page.locator('#film .fl-clock b')).toHaveText(/^0[67]:\d\d$/);
  for (const n of ['01_aube', '02_bureau', '03_actuariat', '04_maintenance', '05_business', '06_fermer', '07_chevaux', '08_cheval', '09_domaine']){
    const r = await page.request.get('/img/film/' + n + '.jpg'); expect(r.status(), n).toBe(200);
  }
  /* pause, puis on se place aux moments clés */
  await page.locator('#film .fl-pp').click();
  await expect(page.locator('#film')).toHaveClass(/paused/);
  await page.evaluate(() => { Film.t = 29.5; });
  await expect(page.locator('#film .fl-net')).toHaveClass(/on/);
  await expect(page.locator('#film .fl-sub')).toHaveText('Une seule marque.');
  await page.evaluate(() => { Film.t = 40; });
  await expect(page.locator('#film .fl-sub')).toHaveText('L’après-midi, je m’occupe du ranch.');
  await page.evaluate(() => { Film.t = 54; });
  await expect(page.locator('#film .fl-clock b')).toHaveText(/^19:\d\d$/);
  await expect(page.locator('#film .fl-clock span')).toHaveText('Soir');
  await expect(page.locator('#film .fl-title')).toHaveClass(/on/);
  await expect(page.locator('#film .fl-title')).toContainText('ingénieur libéral');
  await page.keyboard.press('Escape');
  await expect(page.locator('#film')).toBeHidden();
  expect(await page.evaluate(() => document.body.classList.contains('locked'))).toBe(false);
  expect(errs).toEqual([]);
});

test('v2 : les 7 projets s’ouvrent, avec précédent / suivant', async ({ page }) => {
  const errs = failOn(page);
  await page.goto(URL + '?nointro');
  await expect(page.locator('.pc')).toHaveCount(7);
  // les 7 fiches s'ouvrent toujours (depuis le trésor « fiche » ou directement)
  for (const id of ['hsentinel','nba','todomaking','olist','payfit','mirakl','safran']){
    await page.evaluate(i => openSheet(i), id);
    await expect(page.locator('#sheet')).toHaveClass(/open/);
    await expect(page.locator('#sh-panel .sh-h')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#sheet')).not.toHaveClass(/open/);
  }
  // @Todomaking ouvre le bureau de tri
  await page.locator('.pc[data-pid="todomaking"]').scrollIntoViewIfNeeded();
  await page.locator('.pc[data-pid="todomaking"]').click();
  await expect(page.locator('#w-world')).toHaveClass(/ready/, { timeout: 8000 });
  await expect(page.locator('#w-world .wg.locked')).toHaveCount(8);
  await page.keyboard.press('Escape');
  await expect(page.locator('#w-world')).not.toHaveClass(/on/, { timeout: 8000 });
  // H Sentinel ouvre sa salle forte ; un trésor porte deux liens (console + banc IDOR)
  await page.locator('.pc[data-pid="hsentinel"]').scrollIntoViewIfNeeded();
  await page.locator('.pc[data-pid="hsentinel"]').click();
  await expect(page.locator('#w-world')).toHaveClass(/ready/, { timeout: 8000 });
  await expect(page.locator('#w-t')).toContainText(/salle forte|vault/);
  await page.evaluate(() => document.querySelectorAll('#w-world .wg')[9].click());
  await expect(page.locator('#w-panel a.act')).toHaveCount(2);
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  await expect(page.locator('#w-world')).not.toHaveClass(/on/, { timeout: 8000 });
  // NBA ouvre l'arène ; ses 3 compétences restent cachées jusqu'au tir à 3 points
  await page.locator('.pc[data-pid="nba"]').scrollIntoViewIfNeeded();
  await page.locator('.pc[data-pid="nba"]').click();
  await expect(page.locator('#w-world')).toHaveClass(/ready/, { timeout: 8000 });
  await expect(page.locator('#w-world .wg')).toHaveCount(12);
  await expect(page.locator('#w-world .wg.locked')).toHaveCount(7);   // 3 à mi-distance + 4 à 3 points
  await page.keyboard.press('Escape');
  await expect(page.locator('#w-world')).not.toHaveClass(/on/, { timeout: 8000 });
  // Olist ouvre le Brésil des commandes
  await page.locator('.pc[data-pid="olist"]').scrollIntoViewIfNeeded();
  await page.locator('.pc[data-pid="olist"]').click();
  await expect(page.locator('#w-world')).toHaveClass(/ready/, { timeout: 8000 });
  await expect(page.locator('#w-world .wg.locked')).toHaveCount(8);
  await page.keyboard.press('Escape');
  await expect(page.locator('#w-world')).not.toHaveClass(/on/, { timeout: 8000 });
  // PayFit ouvre la tour de contrôle ; 8 trésors attendent l'audit, la roadmap et la boîte du projet
  await page.locator('.pc[data-pid="payfit"]').scrollIntoViewIfNeeded();
  await page.locator('.pc[data-pid="payfit"]').click();
  await expect(page.locator('#w-world')).toHaveClass(/ready/, { timeout: 8000 });
  await expect(page.locator('#w-world .wg.locked')).toHaveCount(8);
  await page.keyboard.press('Escape');
  await expect(page.locator('#w-world')).not.toHaveClass(/on/, { timeout: 8000 });
  // Mirakl ouvre le marché ; 7 trésors attendent les 2 campagnes
  await page.locator('.pc[data-pid="mirakl"]').scrollIntoViewIfNeeded();
  await page.locator('.pc[data-pid="mirakl"]').click();
  await expect(page.locator('#w-world')).toHaveClass(/ready/, { timeout: 8000 });
  await expect(page.locator('#w-world .wg.locked')).toHaveCount(7);
  await page.keyboard.press('Escape');
  await expect(page.locator('#w-world')).not.toHaveClass(/on/, { timeout: 8000 });
  await page.evaluate(() => openSheet('hsentinel'));
  await page.click('[data-sh="next"]');
  await expect(page.locator('#sh-panel .sh-h')).toContainText('NBA');
  await page.keyboard.press('Escape');
  // Safran ouvre son monde (portail), Échap le referme
  await page.locator('.pc[data-pid="safran"]').scrollIntoViewIfNeeded();
  await page.locator('.pc[data-pid="safran"]').click();
  await expect(page.locator('#w-world')).toHaveClass(/on/);
  await expect(page.locator('#w-world')).toHaveClass(/ready/, { timeout: 8000 });
  await expect(page.locator('#w-world .wg')).toHaveCount(12);
  await page.locator('#w-world .wg').nth(1).click();                  // trésor visible sans glisser
  await expect(page.locator('#w-panel')).toHaveClass(/on/);
  await expect(page.locator('#w-cnt')).toHaveText('1 / 12');
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  await expect(page.locator('#w-world')).not.toHaveClass(/on/, { timeout: 8000 });
  // le trésor « fiche complète » referme le monde et ouvre la fiche
  await page.locator('.pc[data-pid="safran"]').click();
  await expect(page.locator('#w-world')).toHaveClass(/ready/, { timeout: 8000 });
  await page.evaluate(() => document.querySelectorAll('#w-world .wg')[10].click());   // trésor au bord du hangar
  await page.click('#w-panel button.act');
  await expect(page.locator('#sheet')).toHaveClass(/open/, { timeout: 4000 });
  await page.keyboard.press('Escape');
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

test('v2 : thème clair par défaut, bascule sombre mémorisée, « Passer » entre', async ({ page }) => {
  const errs = failOn(page);
  await page.goto(URL);
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('light');
  await page.click('#skip');
  await expect(page.locator('#intro')).toHaveClass(/gone/, { timeout: 6000 });
  await page.click('#theme-b');
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('dark');
  await page.reload();
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('dark');
  await page.click('#b-portal');                    // le bouton Portail relance l'entrée de nuit
  await expect(page.locator('#intro')).not.toHaveClass(/gone/);
  await expect(page.locator('#intro')).toHaveClass(/named/, { timeout: 6000 });
  await page.click('#skip');
  await expect(page.locator('#intro')).toHaveClass(/gone/, { timeout: 6000 });
  expect(errs).toEqual([]);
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
