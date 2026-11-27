// Tests du portfolio JCSS — lance un petit serveur local, puis parcourt le site
// sur un écran d'ordinateur et sur un téléphone, dans le Chrome déjà installé.
const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: '.',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:5600/',
    channel: 'chrome',
    headless: true,
    launchOptions: { args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] },  // vraie carte graphique : sans elle la 3D tourne à 2 images/s
  },
  webServer: {
    command: 'python -m http.server 5600 --bind 127.0.0.1 --directory ..',
    url: 'http://127.0.0.1:5600/kinvi_kcss_portfolio.html',
    reuseExistingServer: true,
    timeout: 30_000,
  },
  projects: [
    { name: 'ordinateur', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'telephone', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } },
  ],
});
