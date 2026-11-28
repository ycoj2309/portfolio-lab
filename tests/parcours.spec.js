// Parcours complet du portfolio JCSS, comme un visiteur.
// Chaque test échoue à la première erreur JavaScript, au premier fichier introuvable
// ou au premier état bloqué. Lancer : cd tests && npx playwright test
const { test, expect } = require('@playwright/test');

const URL = 'kinvi_kcss_portfolio.html';
const PROJECT_IDS = ['hsentinel', 'nba', 'todomaking', 'olist', 'payfit', 'mirakl', 'safran'];

/* ── helpers ─────────────────────────────────────────────────────────── */
async function boot(page, lang = 'en'){
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('requestfailed', r => errors.push('requête échouée: ' + r.url()));
  page.on('response', r => { if (r.status() >= 400 && r.url().startsWith('http://127.0.0.1')) errors.push(`HTTP ${r.status()}: ${r.url()}`); });
  await page.addInitScript((l) => { try { localStorage.removeItem('jcss_game_v1'); sessionStorage.clear(); if (l) localStorage.setItem('jcss_lang', l); else localStorage.removeItem('jcss_lang'); } catch(e) {} }, lang);
  await page.goto(URL);
  await expect(page.locator('#loading-screen')).toHaveCount(0, { timeout: 20_000 });
  /* son coupé : la synthèse vocale ralentit les tests et n'est pas testée ici */
  await page.evaluate(() => { STATE.soundOn = false; });
  return errors;
}

async function noRawKeys(page){
  const raw = await page.evaluate(() => [...document.querySelectorAll('[data-i18n]')]
    .filter(el => el.textContent.trim() === el.getAttribute('data-i18n'))
    .map(el => el.getAttribute('data-i18n')));
  expect(raw, 'clés de traduction affichées telles quelles').toEqual([]);
}

async function screenPoint(page, expr){
  return page.evaluate((e) => {
    const obj = eval(e); const v = new THREE.Vector3();
    obj.getWorldPosition(v); v.project(camera);
    return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, inFront: v.z < 1 };
  }, expr);
}

async function clickObject(page, expr){
  const p = await screenPoint(page, expr);
  expect(p.inFront, `${expr} est devant la caméra`).toBe(true);
  await page.mouse.move(p.x, p.y);
  await page.waitForTimeout(120);
  await page.mouse.click(p.x, p.y);
}

async function enterRoom(page){
  await page.locator('#initiate-btn').click();
  await expect.poll(() => page.evaluate(() => CINE.active), { timeout: 10_000 }).toBe(true);
  await page.locator('#skip-btn').click();
  await expect.poll(() => page.evaluate(() => STATE.phase + '/' + CIU_STATE.phase), { timeout: 30_000 }).toBe('room/active');
  await page.waitForTimeout(400);
  /* scan d'identité : on clique sur l'unité, puis on referme la fiche */
  await clickObject(page, 'ciuHitArea');
  await expect(page.locator('#profile')).toHaveClass(/show/);
  await page.waitForTimeout(3500);
  await page.locator('#profile-close').click();
  await expect.poll(() => page.evaluate(() => modulesGroup.userData.activated && STATE.phase), { timeout: 15_000 }).toBe('room');
  await page.waitForTimeout(2800); /* les hologrammes finissent d'arriver */
  await settled(page);
}

/* wait until the camera has stopped moving (it glides back after each project) */
async function settled(page){
  await expect.poll(async () => {
    const a = await page.evaluate(() => camera.position.toArray());
    await page.waitForTimeout(250);
    const b = await page.evaluate(() => camera.position.toArray());
    const still = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.02;
    const closed = await page.evaluate(() => !STATE.camFocus && moduleMeshes.every(d => d.userData.openState === 'closed'));
    return still && closed;
  }, { timeout: 30_000 }).toBe(true);
}

function failOn(errors){ expect(errors, 'erreurs pendant le parcours').toEqual([]); }

/* ── tests ───────────────────────────────────────────────────────────── */
test('portail : chargement propre, emblème et titre à l’écran', async ({ page }) => {
  const errors = await boot(page);
  await expect(page.locator('#prompt .title')).toBeVisible();
  const em = await page.locator('#kcss-emblem-portal').boundingBox();
  const vp = page.viewportSize();
  expect(em.x).toBeGreaterThanOrEqual(0);
  expect(em.x + em.width).toBeLessThanOrEqual(vp.width + 1);
  const title = await page.locator('#prompt .title').boundingBox();
  expect(title.y, 'le titre ne chevauche pas l’emblème').toBeGreaterThan(em.y + em.height - 2);
  /* les boutons du haut restent dans l'écran */
  for (const id of ['back-v2', 'xp-chip', 'quick-toggle', 'autopilot-toggle', 'lang-toggle', 'sound-toggle']){
    const b = await page.locator('#' + id).boundingBox();
    expect(b.x + b.width, `#${id} déborde à droite`).toBeLessThanOrEqual(vp.width + 1);
  }
  await noRawKeys(page);
  failOn(errors);
});

test('accès rapide : les 7 projets s’ouvrent, se ferment et ramènent au portail', async ({ page }) => {
  const errors = await boot(page);
  for (const id of PROJECT_IDS){
    await page.locator('#quick-toggle').click();
    await expect(page.locator('#proj-shelf')).toHaveClass(/show/);
    await expect(page.locator('.proj-card')).toHaveCount(7);
    await page.locator(`.proj-card[data-pid="${id}"]`).click({ position: { x: 20, y: 20 } });
    await expect(page.locator('#research-modal')).toHaveClass(/show/);
    const expected = await page.evaluate((pid) => PROJECTS.find(p => p.id === pid).title, id);
    await expect(page.locator('#research-title')).toHaveText(expected);
    await expect(page.locator('.st')).toHaveCount(3);
    await page.keyboard.press('Escape');
    await expect(page.locator('#research-modal')).not.toHaveClass(/show/);
    expect(await page.evaluate(() => STATE.phase)).toBe('idle');
  }
  /* aucun clic d'interface ne doit avoir lancé la cinématique */
  expect(await page.evaluate(() => CINE.active || STATE.cinematic)).toBe(false);
  failOn(errors);
});

test('langue : un nouveau visiteur arrive en français, comme sur le portfolio ; la station mène aux mondes', async ({ page }) => {
  const errors = await boot(page, null);
  expect(await page.evaluate(() => STATE.lang)).toBe('fr');
  await expect(page.locator('[data-i18n="subtitle"]')).toHaveText(/intelligence est conçue/);
  await page.evaluate(() => openResearch('safran'));
  await expect(page.locator('#research-github')).toHaveAttribute('href', 'portfolio_v2.html?nointro#w=safran');
  failOn(errors);
});

test('langue : bascule en français sans clé brute', async ({ page }) => {
  const errors = await boot(page);
  await page.locator('#lang-toggle').click();
  await expect(page.locator('[data-i18n="subtitle"]')).toHaveText(/intelligence est conçue/);
  await page.waitForTimeout(400);
  await noRawKeys(page);
  await page.locator('#quick-toggle').click();
  await expect(page.locator('[data-i18n="shelf_title"]')).toContainText('ACCÈS RAPIDE');
  failOn(errors);
});

test('cinématique → salle → noyau : flèches, glisser et clic ouvrent les 7 projets', async ({ page }) => {
  const errors = await boot(page);
  await enterRoom(page);
  const center = async () => page.evaluate(() => { const s = GlyphNav.screenCircle(); return { x: s.cx, y: s.cy, r: s.r }; });
  /* glisser fait tourner le noyau et change le projet en face */
  const before = await page.evaluate(() => GlyphNav.current());
  const c0 = await center();
  await page.mouse.move(c0.x - c0.r * 0.5, c0.y);
  await page.mouse.down();
  for (let s = 1; s <= 12; s++) await page.mouse.move(c0.x - c0.r * 0.5 + s * c0.r * 0.09, c0.y, { steps: 2 });
  await page.mouse.up();
  await expect.poll(() => page.evaluate(() => GlyphNav.current())).not.toBe(before);
  await page.waitForTimeout(400);
  for (let i = 0; i < 7; i++){
    /* flèche droite = projet suivant ; on vise directement le projet i */
    await page.evaluate((k) => GlyphNav.focus(k), i);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(1300);
    await expect(page.locator('#holo-reticle')).toHaveClass(/on/);
    const c = await center();
    await page.mouse.click(c.x, c.y);
    await expect(page.locator('#research-modal')).toHaveClass(/show/, { timeout: 5000 });
    const expected = await page.evaluate((k) => DOOR_SPECS[k].project.title, i);
    await expect(page.locator('#research-title')).toHaveText(expected);
    await page.locator('#research-close').click();
    await expect.poll(() => page.evaluate(() => STATE.phase + '/' + !!STATE.camFocus)).toBe('room/false');
    await settled(page);
  }
  failOn(errors);
});

test('caisse de compétences : ouverture et fiche d’un cristal', async ({ page }) => {
  const errors = await boot(page);
  await enterRoom(page);
  await clickObject(page, 'crateGroup.userData.btnHit');
  await expect.poll(() => page.evaluate(() => CRATE_STATE.open && CRATE_STATE.reveal > 0.9), { timeout: 20_000 }).toBe(true);
  await page.waitForTimeout(800);
  await clickObject(page, 'skillCrystals[0]');
  await expect(page.locator('#skill-popup')).toHaveClass(/show/);
  /* la compétence montre où elle a servi, et y mène */
  const used = page.locator('#sp-used .su-proj');
  await expect(used.first()).toBeVisible();
  const pid = await used.first().getAttribute('data-pid');
  await used.first().click();
  await expect(page.locator('#research-modal')).toHaveClass(/show/);
  const expected = await page.evaluate((id) => PROJECTS.find(p => p.id === id).title, pid);
  await expect(page.locator('#research-title')).toHaveText(expected);
  await page.locator('#research-close').click();
  await expect(page.locator('#skill-popup')).not.toHaveClass(/show/);
  failOn(errors);
});

test('redémarrage depuis la salle : retour propre au portail', async ({ page }) => {
  const errors = await boot(page);
  await enterRoom(page);
  const c = await page.evaluate(() => { const s = GlyphNav.screenCircle(); return { x: s.cx, y: s.cy }; });
  await page.mouse.click(c.x, c.y);
  await expect(page.locator('#research-modal')).toHaveClass(/show/);
  await page.evaluate(() => restartExperience());
  await expect.poll(() => page.evaluate(() => STATE.phase)).toBe('idle');
  await expect(page.locator('#research-modal')).not.toHaveClass(/show/);
  await expect(page.locator('#prompt')).not.toHaveClass(/gone/);
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.getElementById('portal-bg')).opacity)).toBe('1');
  /* et on peut relancer la visite */
  await page.locator('#initiate-btn').click();
  await expect.poll(() => page.evaluate(() => CINE.active), { timeout: 10_000 }).toBe(true);
  failOn(errors);
});

test('pilote auto : il visite, puis rend la main au premier clic', async ({ page }) => {
  const errors = await boot(page);
  await page.locator('#autopilot-toggle').click();
  await expect(page.locator('#research-modal')).toHaveClass(/show/, { timeout: 15_000 });
  await expect(page.locator('#research-title')).toContainText('H Sentinel');
  await page.mouse.click(5, 5);
  await expect.poll(() => page.evaluate(() => Autopilot.running)).toBe(false);
  await page.keyboard.press('Escape');
  await expect(page.locator('#research-modal')).not.toHaveClass(/show/);
  expect(await page.evaluate(() => STATE.phase)).toBe('idle');
  failOn(errors);
});

test('jeu : missions, XP et signal caché', async ({ page }) => {
  const errors = await boot(page);
  await page.locator('#quick-toggle').click();
  await expect.poll(() => page.evaluate(() => Game.xp())).toBe(50);
  await page.locator('#proj-shelf-close').click();
  for (let i = 0; i < 5; i++) await page.locator('#hud-emblem').click({ force: true });
  await expect.poll(() => page.evaluate(() => Game.xp())).toBe(200);
  await expect(page.locator('.toast').first()).toBeVisible();
  expect(await page.evaluate(() => CINE.active)).toBe(false);
  failOn(errors);
});

test('copilote : réponses courtes, tirées des faits, sans lancer la cinématique', async ({ page }) => {
  const errors = await boot(page);
  await page.locator('#chat-launch').click();
  await expect(page.locator('#chat')).toHaveClass(/open/);
  await page.locator('#chat-input').fill('Does he know n8n?');
  await page.keyboard.press('Enter');
  await expect(page.locator('.msg.bot').last()).toContainText('n8n', { timeout: 5000 });
  await expect(page.locator('.msg.bot').last()).toContainText('H Sentinel');
  await page.locator('.chat-chip').first().click();
  await expect(page.locator('.msg.bot').last()).toContainText('Jahdiel Kinvi', { timeout: 5000 });
  await page.locator('#chat-input').fill('what about the weather');
  await page.keyboard.press('Enter');
  await expect(page.locator('.msg.bot').last()).toContainText("don't have", { timeout: 5000 });
  /* un bouton d'action ouvre le bon projet */
  await page.locator('#chat-input').fill('H Sentinel');
  await page.keyboard.press('Enter');
  await page.locator('.msg.bot').last().locator('.m-act').first().click();
  await expect(page.locator('#research-title')).toContainText('H Sentinel');
  expect(await page.evaluate(() => CINE.active)).toBe(false);
  failOn(errors);
});
