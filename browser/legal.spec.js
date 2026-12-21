import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { codeNotice, legalFooterHTML } from '../src/legal-footer.js';

for (const profile of ['ky', 'krotri']) {
  const brand = JSON.parse(await readFile(new URL(`../src/brand${profile === 'krotri' ? '-krotri' : ''}.json`, import.meta.url)));
  for (const layout of ['auth', 'shell']) {
    test(`${profile} ${layout}: legal footer is readable, one line and at the page bottom`, async ({ page }, testInfo) => {
      await page.goto(`/legal/?brand=${profile}&layout=${layout}`);
      const footer = page.locator('.ky-legal-footer');
      const line = footer.locator('.ky-legal-line');
      await expect(line).toHaveText(brand.strings.operatorLine);
      const links = footer.getByRole('link');
      await expect(links).toHaveCount(profile === 'krotri' ? 2 : 0);
      if (profile === 'krotri') {
        for (const [label, url] of [['EULA', brand.legal.eula], ['Privacy Policy', brand.legal.privacy]]) {
          const link = footer.getByRole('link', { name: label, exact: true });
          await expect(link).toHaveAttribute('href', url);
          await expect(link).toHaveAttribute('target', '_blank');
          await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
          await link.focus();
          await expect(link).toHaveCSS('outline-style', 'solid');
        }
        const row = await footer.locator('.ky-legal-links').boundingBox();
        const text = await line.boundingBox();
        expect(row.y + row.height).toBeLessThanOrEqual(text.y + 1);
      }
      // legal-footer.js draws it; the DOM is byte for byte the static snippet Go templates include.
      expect(await footer.evaluate(el => el.outerHTML)).toBe(legalFooterHTML(brand));
      const notice = footer.locator('.ky-code-notice');
      await expect(notice).toHaveText(codeNotice(brand));
      await expect(notice).toHaveAttribute('role', 'note');
      const [lineBox, noticeBox] = await Promise.all([line.boundingBox(), notice.boundingBox()]);
      expect(noticeBox.y).toBeGreaterThanOrEqual(lineBox.y + lineBox.height - 1);
      const noticeMetrics = await notice.evaluate(el => {
        const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
        const pixel = (...fills) => {
          ctx.clearRect(0, 0, 1, 1);
          for (const fill of fills) { ctx.fillStyle = fill; ctx.fillRect(0, 0, 1, 1); }
          return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3).map(v => v / 255)
            .map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
            .reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
        };
        const under = getComputedStyle(el.closest('footer')).backgroundColor;
        const [ink, bg] = [pixel(under, getComputedStyle(el).color), pixel(under, getComputedStyle(el).backgroundColor)];
        return {
          contrast: (Math.max(ink, bg) + .05) / (Math.min(ink, bg) + .05),
          clipped: el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight,
          border: getComputedStyle(el).borderTopStyle,
        };
      });
      expect(noticeMetrics.contrast).toBeGreaterThanOrEqual(4.5);
      expect(noticeMetrics.clipped).toBe(false);
      expect(noticeMetrics.border).toBe('solid');
      const metrics = await line.evaluate(el => {
        const range = document.createRange();
        range.selectNodeContents(el);
        const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
        const luminance = color => {
          ctx.clearRect(0, 0, 1, 1);
          ctx.fillStyle = color;
          ctx.fillRect(0, 0, 1, 1);
          return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3).map(v => v / 255)
            .map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
            .reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
        };
        const footer = el.closest('footer');
        const [ink, bg] = [luminance(getComputedStyle(el).color), luminance(getComputedStyle(footer).backgroundColor)];
        return {
          lines: range.getClientRects().length,
          bottom: footer.getBoundingClientRect().bottom,
          pageBottom: document.documentElement.scrollHeight,
          clipped: el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight,
          overflow: document.documentElement.scrollWidth > innerWidth,
          contrast: (Math.max(ink, bg) + .05) / (Math.min(ink, bg) + .05),
          fontSize: parseFloat(getComputedStyle(el).fontSize),
        };
      });
      if (layout === 'shell') {
        const [side, col, foot] = await Promise.all(['.ky-sidebar', '.ky-content', '.ky-legal-footer'].map(q => page.locator(q).boundingBox()));
        await expect(page.locator('.ky-content > .ky-legal-footer:last-child')).toHaveCount(1);
        if (page.viewportSize().width > 720) expect(foot.x).toBeGreaterThanOrEqual(side.x + side.width - 1);
        else expect(foot.y).toBeGreaterThanOrEqual(side.y + side.height - 1);
        expect(foot.x + foot.width).toBeLessThanOrEqual(col.x + col.width + 1);
      }
      expect(metrics.lines).toBe(1);
      expect(metrics.clipped).toBe(false);
      expect(metrics.overflow).toBe(false);
      expect(metrics.fontSize).toBeGreaterThanOrEqual(10);
      expect(metrics.contrast).toBeGreaterThanOrEqual(4.5);
      expect(Math.abs(metrics.bottom - metrics.pageBottom)).toBeLessThanOrEqual(layout === 'auth' ? 16 : 1);
      await page.screenshot({ path: testInfo.outputPath(`legal-${profile}-${layout}.png`), fullPage: true });
    });
  }
}

test('notice=off (a static site) leaves only the links and the operator line', async ({ page }) => {
  const krotri = JSON.parse(await readFile(new URL('../src/brand-krotri.json', import.meta.url)));
  await page.goto('/legal/?brand=krotri&notice=off');
  await expect(page.locator('.ky-legal-line')).toBeVisible();
  // The DOM equals the body of the static-site snippet, legal-footer-krotri-site.html.
  const site = (await readFile(new URL('../src/legal-footer-krotri-site.html', import.meta.url), 'utf8')).split('\n')[1];
  expect(await page.locator('.ky-legal-footer').evaluate(el => el.outerHTML)).toBe(site);
  expect(site).toBe(legalFooterHTML(krotri, { notice: false }));
  await expect(page.locator('.ky-code-notice')).toHaveCount(0);
  await expect(page.locator('.ky-legal-footer').getByRole('link')).toHaveText(['EULA', 'Privacy Policy']);
});

test('320px with 200% text zoom wraps only between words, without clipping Ky Technologies', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto('/legal/?brand=krotri');
  const line = page.locator('.ky-legal-line');
  await expect(line).toBeVisible();
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  const metrics = await line.evaluate(el => {
    const names = ['Ky Technologies'];
    const nameRects = names.map(name => {
      const start = el.textContent.indexOf(name);
      const range = document.createRange();
      range.setStart(el.firstChild, start);
      range.setEnd(el.firstChild, start + name.length);
      return [...range.getClientRects()].map(rect => ({ left: rect.left, right: rect.right }));
    });
    const range = document.createRange();
    range.selectNodeContents(el);
    return {
      nameRects,
      lines: range.getClientRects().length,
      clipped: el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight,
      overflow: document.documentElement.scrollWidth > innerWidth,
      fontSize: parseFloat(getComputedStyle(el).fontSize),
    };
  });
  expect(metrics.lines).toBeGreaterThan(1);
  expect(metrics.fontSize).toBe(20);
  expect(metrics.clipped).toBe(false);
  expect(metrics.overflow).toBe(false);
  for (const rects of metrics.nameRects) {
    expect(rects).toHaveLength(1);
    expect(rects[0].left).toBeGreaterThanOrEqual(0);
    expect(rects[0].right).toBeLessThanOrEqual(320);
  }
});
