const { test, expect } = require('@playwright/test');

async function openCompass(page, permission = 'granted') {
  await page.addInitScript((answer) => {
    class Orientation {
      static async requestPermission(absolute) {
        window.requestedAbsolute = absolute;
        if (answer === 'error') throw new Error('Permission unavailable');
        return answer;
      }
    }
    Object.defineProperty(window, 'DeviceOrientationEvent', {
      value: answer === 'unsupported' ? undefined : Orientation,
    });
  }, permission);
  await page.goto('/');
}

async function emit(page, type, data) {
  await page.evaluate(([type, data]) => {
    window.dispatchEvent(Object.assign(new Event(type), data));
  }, [type, data]);
}

const enable = page => page.getByRole('button', { name: 'Enable compass' });
const degrees = page => page.locator('#degrees');

test('root serves the compass and waits for a tap before requesting sensors', async ({ page }) => {
  await openCompass(page);
  await expect(page.getByRole('heading', { name: 'Digital Compass' })).toBeVisible();
  await expect(degrees(page)).toHaveText('—');
  expect(await page.evaluate(() => window.requestedAbsolute)).toBeUndefined();
  await enable(page).click();
  expect(await page.evaluate(() => window.requestedAbsolute)).toBe(true);
});

test('absolute alpha maps to a clockwise bearing and a counter-rotating dial', async ({ page }) => {
  await openCompass(page);
  await enable(page).click();
  for (const [alpha, bearing, direction] of [[0,0,'North'], [270,90,'East'], [180,180,'South'], [90,270,'West'], [1,359,'North'], [0.1,0,'North']]) {
    await emit(page, 'deviceorientationabsolute', { alpha, absolute: true });
    await expect(degrees(page)).toHaveText(String(bearing).padStart(3, '0'));
    await expect(page.locator('#direction')).toHaveText(direction);
    const angle = await page.locator('#rotor').evaluate(el => {
      const matrix = new DOMMatrix(getComputedStyle(el).transform);
      return (Math.round(Math.atan2(matrix.b, matrix.a) * 180 / Math.PI) + 360) % 360;
    });
    expect(angle).toBe((360 - bearing) % 360);
  }
});

test('Safari heading takes precedence and invalid readings never become north', async ({ page }) => {
  await openCompass(page);
  await enable(page).click();
  for (const data of [{ alpha: 90, absolute: false }, { alpha: null, absolute: true }, { webkitCompassHeading: -1 }, { webkitCompassHeading: 0, webkitCompassAccuracy: -1 }]) {
    await emit(page, 'deviceorientation', data);
    await expect(degrees(page)).toHaveText('—');
  }
  await emit(page, 'deviceorientation', { webkitCompassHeading: 45, alpha: 0, absolute: true });
  await expect(page.locator('#direction')).toHaveText('Northeast');
  await emit(page, 'deviceorientation', { alpha: 90, absolute: false });
  await expect(degrees(page)).toHaveText('045');
  await emit(page, 'deviceorientation', { webkitCompassHeading: 0 });
  await expect(degrees(page)).toHaveText('000');
});

for (const permission of ['denied', 'error', 'unsupported']) {
  test('handles ' + permission + ' without a heading', async ({ page }) => {
    await openCompass(page, permission);
    await enable(page).click();
    await expect(page.getByRole('status')).toContainText(
      permission === 'unsupported' ? /sensor/i : /permission|access/i);
    await expect(degrees(page)).toHaveText('—');
    await expect(enable(page)).toBeEnabled();
  });
}

test('no usable reading times out and a retry can acquire a heading', async ({ page }) => {
  await openCompass(page);
  await page.clock.install();
  await enable(page).click();
  await emit(page, 'deviceorientation', { alpha: 25 });
  await page.clock.fastForward(5100);
  await expect(page.getByRole('status')).toContainText(/no.*heading/i);
  await expect(degrees(page)).toHaveText('—');
  await enable(page).click();
  await emit(page, 'deviceorientation', { alpha: 90, absolute: true });
  await expect(degrees(page)).toHaveText('270');
});

test('manual demo is explicit, keyboard accessible, and independent of sensors', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openCompass(page);
  await page.getByRole('button', { name: 'Try demo' }).click();
  const slider = page.getByRole('slider', { name: 'Demo heading' });
  await expect(slider).toBeVisible();
  await slider.focus();
  await slider.press('Home');
  await slider.press('ArrowRight');
  await expect(degrees(page)).toHaveText('001');
  await emit(page, 'deviceorientationabsolute', { alpha: 180, absolute: true });
  await expect(degrees(page)).toHaveText('001');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await enable(page).click();
  await expect(slider).toBeHidden();
  await expect(degrees(page)).toHaveText('—');
});

test('uses an absolute sensor without a permission API and stops listening on request', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'DeviceOrientationEvent', { value: class Orientation {} });
  });
  await page.goto('/');
  await enable(page).click();
  await emit(page, 'deviceorientationabsolute', { alpha: 225 });
  await expect(degrees(page)).toHaveText('135');
  await page.getByRole('button', { name: 'Stop compass' }).click();
  await emit(page, 'deviceorientationabsolute', { alpha: 180 });
  await expect(degrees(page)).toHaveText('—');
});

test('entering the demo cancels an outstanding permission request', async ({ page }) => {
  await page.addInitScript(() => {
    class Orientation {
      static requestPermission() {
        return new Promise(resolve => { window.grant = () => resolve('granted'); });
      }
    }
    Object.defineProperty(window, 'DeviceOrientationEvent', { value: Orientation });
  });
  await page.goto('/');
  await enable(page).click();
  await page.getByRole('button', { name: 'Try demo' }).click();
  await page.evaluate(() => window.grant());
  await emit(page, 'deviceorientationabsolute', { alpha: 270 });
  await expect(degrees(page)).toHaveText('045');
  await expect(page.getByRole('slider')).toBeVisible();
});
