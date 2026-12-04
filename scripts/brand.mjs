import { readFile } from 'node:fs/promises';
import { canonicalChoice, SYSTEM_THEME } from '../src/themes.js';

export function buildBrand({ suite, defaultTheme, legal, strings, products }) {
  return Buffer.from(JSON.stringify({
    suite,
    ...(legal ? { legal } : {}),
    defaultTheme: canonicalChoice(defaultTheme) ?? SYSTEM_THEME.id,
    strings,
    products: Object.fromEntries(Object.entries(products).map(([id, { name, short, launcherLabel }]) => {
      if ([name, short, launcherLabel].some(value => typeof value !== 'string' || !value.trim())) {
        throw new Error(`Brand product ${id} needs a name, short name and launcher label`);
      }
      return [id, {
        title: name,
        manifest: { name, short_name: short },
        native: { name, launcherLabel },
        store: { title: name },
      }];
    })),
  }, null, 2) + '\n');
}

if (import.meta.main) {
  const profile = process.env.KY_BRAND === 'krotri' ? 'brand-krotri.json' : 'brand.json';
  const [config = new URL(`../src/${profile}`, import.meta.url)] = process.argv.slice(2);
  process.stdout.write(buildBrand(JSON.parse(await readFile(config, 'utf8'))));
}
