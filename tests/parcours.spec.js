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
  await page.evaluate(() => { STATE.soundOn = false; window.__went = []; window.hallGo = (u) => window.__went.push(u); });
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
  await expect.poll(() => page.evaluate(() => STATE.phase), { timeout: 30_000 }).toBe('room');
  /* plus de borne à toucher : le hall s'ouvre tout seul à l'arrivée */
  await expect.poll(() => page.evaluate(() => modulesGroup.userData.activated && STATE.phase), { timeout: 15_000 }).toBe('room');
  await page.waitForTimeout(2800); /* les hologrammes finissent d'arriver */
  await settled(page);
}

/* wait until the camera has stopped moving (it glides back after each project) */
const went = (page) => page.evaluate(() => window.__went.slice(-1)[0]);
async function closeGate(page){ await page.evaluate(() => { document.getElementById('world-gate').classList.remove('go'); STATE.camFocus = null; }); }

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

test('accès rapide : chaque projet mène à son monde, sans lancer la cinématique', async ({ page }) => {
  const errors = await boot(page);
  for (const id of PROJECT_IDS){
    await page.locator('#quick-toggle').click();
    await expect(page.locator('#proj-shelf')).toHaveClass(/show/);
    await expect(page.locator('.proj-card')).toHaveCount(7);
    await page.locator(`.proj-card[data-pid="${id}"]`).click({ position: { x: 20, y: 20 } });
    await expect(page.locator('#world-gate')).toHaveClass(/go/);
    const name = await page.evaluate((pid) => WORLD_NAMES[pid].en, id);
    await expect(page.locator('#world-gate .wg-t')).toHaveText(name);
    await expect.poll(() => went(page)).toBe('portfolio_v2.html?nointro#w=' + id);
    await closeGate(page);
    expect(await page.evaluate(() => STATE.phase)).toBe('idle');
  }
  expect(await page.evaluate(() => CINE.active || STATE.cinematic)).toBe(false);
  failOn(errors);
});

test('langue : un nouveau visiteur arrive en français, comme sur le portfolio ; la station mène aux mondes', async ({ page }) => {
  const errors = await boot(page, null);
  expect(await page.evaluate(() => STATE.lang)).toBe('fr');
  await expect(page.locator('[data-i18n="subtitle"]')).toHaveText(/intelligence est conçue/);
  /* les anciennes fiches ont disparu : tout mène au monde du projet */
  await expect(page.locator('#research-modal')).toHaveCount(0);
  await expect(page.locator('#profile')).toHaveCount(0);
  await page.evaluate(() => openResearch('safran'));
  await expect.poll(() => page.evaluate(() => window.__went.slice(-1)[0]), { timeout: 5_000 }).toBe('portfolio_v2.html?nointro#w=safran');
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

test('cinématique → hall : flèches, glisser et clic mènent aux 7 mondes, dans l’ordre du temps', async ({ page }) => {
  const errors = await boot(page);
  await enterRoom(page);
  expect(await page.evaluate(() => DOOR_SPECS.map(s => s.project.id))).toEqual(['safran', 'nba', 'payfit', 'mirakl', 'todomaking', 'olist', 'hsentinel']);
  const center = async () => page.evaluate(() => { const s = GlyphNav.screenCircle(); return { x: s.cx, y: s.cy, r: s.r }; });
  const before = await page.evaluate(() => GlyphNav.current());
  const c0 = await center();
  await page.mouse.move(c0.x - c0.r * 0.5, c0.y);
  await page.mouse.down();
  for (let s = 1; s <= 12; s++) await page.mouse.move(c0.x - c0.r * 0.5 + s * c0.r * 0.09, c0.y, { steps: 2 });
  await page.mouse.up();
  await expect.poll(() => page.evaluate(() => GlyphNav.current())).not.toBe(before);
  await page.waitForTimeout(400);
  for (let i = 0; i < 7; i++){
    await page.evaluate((k) => GlyphNav.focus(k), i);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(1300);
    await expect(page.locator('#holo-reticle')).toHaveClass(/on/);
    const c = await center();
    await page.mouse.click(c.x, c.y);
    const id = await page.evaluate((k) => DOOR_SPECS[k].project.id, i);
    await expect.poll(() => went(page), { timeout: 5000 }).toBe('portfolio_v2.html?nointro#w=' + id);
    await closeGate(page);
    await settled(page);
  }
  failOn(errors);
});

test('hall : la frise du temps, les fils entre projets et l’agent JCSS', async ({ page }) => {
  const errors = await boot(page);
  await enterRoom(page);
  /* plus de caisse ni de boîtes contact : déjà dans le portfolio */
  expect(await page.evaluate(() => crateGroup.userData.activated || contactGroup.userData.activated)).toBe(false);
  const time = page.locator('#hall-time');
  await expect(time).toHaveClass(/on/);
  await expect(time.locator('button')).toHaveCount(7);
  await expect(time.locator('button').first()).toContainText('Safran');
  await expect(time.locator('button').last()).toContainText('H Sentinel');
  /* les fils : seulement des outils vraiment partagés */
  expect(await page.evaluate(() => GlyphNav.links().map(l => l.a + '-' + l.b + ':' + l.label))).toEqual([
    'payfit-mirakl:Dust · LLM', 'payfit-todomaking:Dust · LLM · prompts', 'mirakl-todomaking:Dust · LLM', 'mirakl-hsentinel:n8n']);
  /* un clic sur la frise amène le projet ; JCSS en parle ; un second clic entre dans le monde */
  await time.locator('button[data-pid="mirakl"]').click();
  await expect.poll(() => page.evaluate(() => GlyphNav.current())).toBe(3);
  await expect(page.locator('#hall-say')).toHaveClass(/on/);
  await expect(page.locator('#hall-say span')).toContainText('Mirakl');
  await time.locator('button[data-pid="mirakl"]').click();
  await expect.poll(() => went(page)).toBe('portfolio_v2.html?nointro#w=mirakl');
  await closeGate(page);
  /* on clique sur JCSS : l'assistant s'ouvre et la mission est validée */
  await page.evaluate(() => document.getElementById('hall-agent').click());
  await expect(page.locator('#chat')).toHaveClass(/open/);
  expect(await page.evaluate(() => Game.xp())).toBeGreaterThanOrEqual(250);
  await noRawKeys(page);
  failOn(errors);
});

test('redémarrage depuis la salle : retour propre au portail', async ({ page }) => {
  const errors = await boot(page);
  await enterRoom(page);
  await expect(page.locator('#hall-time')).toHaveClass(/on/);
  await page.evaluate(() => restartExperience());
  await expect.poll(() => page.evaluate(() => STATE.phase)).toBe('idle');
  await expect(page.locator('#hall-time')).not.toHaveClass(/on/);
  await expect(page.locator('#prompt')).not.toHaveClass(/gone/);
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.getElementById('portal-bg')).opacity)).toBe('1');
  /* et on peut relancer la visite */
  await page.locator('#initiate-btn').click();
  await expect.poll(() => page.evaluate(() => CINE.active), { timeout: 10_000 }).toBe(true);
  failOn(errors);
});

test('visite guidée : JCSS ouvre le hall et présente les projets dans l’ordre, sans fiche', async ({ page }) => {
  const errors = await boot(page, 'fr');
  await expect(page.locator('#autopilot-toggle')).toContainText('VISITE GUIDÉE');
  await page.locator('#autopilot-toggle').click();
  /* il entre seul dans la station et ouvre le hall */
  await expect.poll(() => page.evaluate(() => STATE.phase === 'room' && HallAgent.isAwake()), { timeout: 60_000 }).toBe(true);
  await expect(page.locator('#hall-say')).toContainText('visite', { timeout: 15_000 });
  /* puis il suit la frise : Safran (2025) d'abord, puis la NBA */
  await expect(page.locator('#hall-say')).toContainText('Safran', { timeout: 15_000 });
  expect(await page.evaluate(() => DOOR_SPECS[GlyphNav.current()].project.id)).toBe('safran');
  await expect(page.locator('#hall-say')).toContainText('NBA', { timeout: 15_000 });
  expect(await page.evaluate(() => DOOR_SPECS[GlyphNav.current()].project.id)).toBe('nba');
  /* aucune fiche ouverte, on ne quitte pas la page */
  expect(await page.evaluate(() => window.__went.length)).toBe(0);
  /* un vrai clic rend la main */
  await page.mouse.click(5, 5);
  await expect.poll(() => page.evaluate(() => Autopilot.running)).toBe(false);
  failOn(errors);
});

test('chambre du futur : trois projets réels et « d’autres à venir », en français et en anglais', async ({ page }) => {
  const errors = await boot(page, 'fr');
  await page.evaluate(() => openFuture());
  const slots = page.locator('#future-modal .future-slot');
  await expect(slots).toHaveCount(4);
  await expect(slots.nth(0)).toContainText('Hackathon à Londres');
  await expect(slots.nth(0)).toContainText('À CONFIRMER');
  await expect(slots.nth(1)).toContainText('PMU');
  await expect(slots.nth(2)).toContainText('Défi du Week-end');
  await expect(slots.nth(3)).toContainText('D’AUTRES À VENIR');
  await expect(page.locator('#future-modal')).not.toContainText('RÉSERVÉ');
  await noRawKeys(page);
  /* pas de défilement de côté */
  expect(await page.evaluate(() => { const c = document.querySelector('#future-modal .future-card'); return getComputedStyle(c).overflowX; })).toBe('hidden');
  await page.evaluate(() => { STATE.lang = 'en'; applyI18n(); });
  await expect(slots.nth(0)).toContainText('Hackathon in London');
  await noRawKeys(page);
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
  await expect.poll(() => went(page)).toBe('portfolio_v2.html?nointro#w=hsentinel');
  expect(await page.evaluate(() => CINE.active)).toBe(false);
  failOn(errors);
});
