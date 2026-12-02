const { test, expect } = require('@playwright/test');

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

async function start(page) {
  await page.addInitScript(() => {
    window.testScreen = new EventTarget();
    window.testScreen.angle = 0;
    Object.defineProperty(screen, 'orientation', { configurable: true, value: window.testScreen });
    Object.defineProperty(window, 'DeviceOrientationEvent', { configurable: true, value: class {} });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Enable compass' }).click();
}

const reading = (page, sample) => page.evaluate(sample => {
  window.dispatchEvent(Object.assign(new Event('deviceorientation'), sample));
}, sample);

const rotate = (page, angle) => page.evaluate(angle => {
  window.testScreen.angle = angle;
  window.testScreen.dispatchEvent(new Event('change'));
}, angle);

test('screen-top bearing follows a tilted phone through both landscape positions', async ({ page }) => {
  await start(page);
  await reading(page, { absolute: true, alpha: 0, beta: 45, gamma: 45 });
  await expect(page.locator('#degrees')).toHaveText('000');
  await rotate(page, 90);
  // The right edge projects east by cos(45°), north by sin(45°)².
  await expect(page.locator('#degrees')).toHaveText('055');
  await rotate(page, 270);
  await expect(page.locator('#degrees')).toHaveText('235');
  await rotate(page, 180);
  await expect(page.locator('#degrees')).toHaveText('180');
  await rotate(page, 0);
  await reading(page, { absolute: true, alpha: 270, beta: 120, gamma: 0 });
  await expect(page.locator('#degrees')).toHaveText('270');
});

test('Safari compass heading anchors landscape correction even with a relative alpha', async ({ page }) => {
  await start(page);
  await reading(page, { webkitCompassHeading: 60, alpha: 170, beta: 45, gamma: 45 });
  await rotate(page, 90);
  await expect(page.locator('#degrees')).toHaveText('115');
});

test('a vertical top edge suspends guidance and recovers from the next reading', async ({ page }) => {
  await start(page);
  await reading(page, { absolute: true, alpha: 90, beta: 10, gamma: 0 });
  await page.getByRole('button', { name: 'Lock bearing' }).click();
  await reading(page, { absolute: true, alpha: 90, beta: 90, gamma: 0 });
  await expect(page.locator('#degrees')).toHaveText('—');
  await expect(page.getByRole('status')).toContainText(/lower|tilt/i);
  await expect(page.locator('#guidance')).not.toContainText(/turn|on course/i);
  await reading(page, { absolute: true, alpha: 90, beta: 40, gamma: 0 });
  await expect(page.locator('#guidance')).toContainText(/on course/i);
});

test('lock survives reload, takes the short turn through north, and can be cleared', async ({ page }) => {
  await start(page);
  await reading(page, { absolute: true, alpha: 1 });
  await page.getByRole('button', { name: 'Lock bearing' }).click();
  await reading(page, { absolute: true, alpha: 359 });
  await expect(page.locator('#guidance')).toContainText(/left 2°/i);
  await page.reload();
  await page.getByRole('button', { name: 'Enable compass' }).click();
  await reading(page, { absolute: true, alpha: 3 });
  await expect(page.locator('#guidance')).toContainText(/right 2°/i);
  await page.getByRole('button', { name: 'Clear bearing' }).click();
  await expect(page.locator('#guidance')).toBeHidden();
});

test('demo lets a visitor practise a lock without changing their live target', async ({ page }) => {
  await start(page);
  await reading(page, { absolute: true, alpha: 285 });
  await page.getByRole('button', { name: 'Lock bearing' }).click();
  await page.getByRole('button', { name: 'Try demo' }).click();
  await page.getByRole('slider').fill('180');
  await page.getByRole('button', { name: 'Lock bearing' }).click();
  await expect(page.locator('#guidance')).toContainText('180°');
  await page.getByRole('button', { name: 'Enable compass' }).click();
  await reading(page, { absolute: true, alpha: 285 });
  await expect(page.locator('#guidance')).toContainText('075°');
});

test('after the first online visit a fresh tab opens the app offline', async ({ page, context }) => {
  await page.goto('/');
  await expect(page.getByText('Ready offline', { exact: true })).toBeVisible();
  const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
  const manifest = await (await context.request.get(new URL('manifest.webmanifest', scope).href)).json();
  expect(new URL(manifest.start_url, scope).href).toBe(scope);
  for (const icon of manifest.icons) {
    expect((await context.request.get(new URL(icon.src, scope).href)).status()).toBe(200);
  }
  await context.setOffline(true);
  const next = await context.newPage();
  await next.goto(scope);
  await next.getByRole('button', { name: 'Try demo' }).click();
  await next.getByRole('slider').fill('75');
  await next.getByRole('button', { name: 'Lock bearing' }).click();
  await expect(next.locator('#guidance')).toContainText('075°');
});
