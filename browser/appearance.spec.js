import { test, expect } from '@playwright/test';
import { THEME_CATALOG, THEME_PAIRS } from '../src/themes.js';

const CARDS = THEME_CATALOG.length + THEME_PAIRS.length + 1;

test('Appearance cards support native keyboard selection, persistence and visible focus', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('radio')).toHaveCount(CARDS);
  const light = page.getByRole('radio', { name: 'Busnes Light', exact: false });
  const dark = page.getByRole('radio', { name: 'Busnes Dark', exact: false });
  await light.check();
  await light.focus();
  await page.keyboard.press('ArrowRight');
  await expect(dark).toBeChecked();
  await expect(dark).toBeFocused();
  await expect(dark.locator('..')).toHaveCSS('outline-style', 'solid');
  await page.reload();
  await expect(dark).toBeChecked();
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(24, 35, 38)');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('Appearance selection stays visible in forced colors and follows changes from another tab', async ({ page, context }) => {
  await page.goto('/');
  const other = await context.newPage();
  await other.goto('/');
  await other.getByRole('radio', { name: 'Busnes Light', exact: false }).check();
  const selected = page.getByRole('radio', { name: 'Busnes Light', exact: false });
  await expect(selected).toBeChecked();
  await page.emulateMedia({ forcedColors: 'active' });
  await expect(selected.locator('..')).toHaveCSS('outline-style', 'solid');
  await expect(selected).toBeVisible();
  await page.emulateMedia({ forcedColors: 'none' });
  await page.locator('#theme').selectOption('legacy');
  await expect(page.locator('.ky-appearance-mode').first()).toHaveCSS('color', 'rgb(221, 221, 255)');
});

test('full catalog starts in system mode and all previews fit the viewport', async ({ page }, testInfo) => {
  await page.goto('/');
  await expect(page.getByRole('radio')).toHaveCount(CARDS);
  await expect(page.getByRole('radio', { name: 'Match system', exact: false })).toBeChecked();
  const previewColors = await page.locator('[data-ky-preview]').evaluateAll(elements => elements.map(el => ({
    bg: getComputedStyle(el).getPropertyValue('--ky-preview-bg').trim(),
    accent: getComputedStyle(el).getPropertyValue('--ky-preview-accent').trim(),
  })));
  expect(previewColors.every(color => color.bg && color.accent)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.locator('.ky-appearance').screenshot({ path: testInfo.outputPath('appearance-catalog.png') });
});

test('a saved pair follows the OS scheme, re-resolves on a media change and previews both halves', async ({ page }) => {
  await page.goto('/');
  await page.emulateMedia({ colorScheme: 'light' });
  const keystone = page.locator('.ky-appearance-radio[value="keystone-pair"]');
  await keystone.check();
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(244, 244, 249)');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(19, 20, 31)');
  await page.reload();
  await expect(keystone).toBeChecked();
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(19, 20, 31)');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(244, 244, 249)');
  const preview = page.locator('[data-ky-preview="keystone-pair"]');
  const image = await preview.evaluate(el => getComputedStyle(el).backgroundImage);
  for (const color of ['rgb(244, 244, 249)', 'rgb(19, 20, 31)']) expect(image).toContain(color);
});

test('a Krotri brand root resolves Heather tokens by OS scheme without JS overrides', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => { document.documentElement.dataset.kyBrand = 'krotri'; });
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(243, 244, 247)');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(30, 33, 43)');
  const systemPreview = page.locator('[data-ky-preview="system"]');
  const preview = await systemPreview.evaluate(el => {
    const s = getComputedStyle(el);
    return {
      bg: s.getPropertyValue('--ky-preview-bg').trim(),
      sidebar: s.getPropertyValue('--ky-preview-sidebar').trim(),
      ink: s.getPropertyValue('--ky-preview-ink').trim(),
      accent: s.getPropertyValue('--ky-preview-accent').trim(),
      image: s.backgroundImage,
    };
  });
  expect(preview).toMatchObject({ bg: '#f3f4f7', sidebar: '#232632', ink: '#1b1e2b', accent: '#5b4482' });
  for (const color of ['rgb(35, 38, 50)', 'rgb(243, 244, 247)']) expect(preview.image).toContain(color);
});

test('a removed saved ID falls back to Busnes following the OS', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('fixture-theme', 'ocean'));
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.reload();
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(24, 35, 38)');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(248, 246, 240)');
  expect(await page.evaluate(() => document.documentElement.style.getPropertyValue('--bg'))).toBe('');
});
