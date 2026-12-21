import { applyThemeVariables } from '/themes.js';
import { renderLegalFooter } from '/legal-footer.js';

const params = new URLSearchParams(location.search);
const profile = params.get('brand') === 'krotri' ? 'krotri' : 'ky';
const brand = await fetch(`/brand-build.json?brand=${profile}`).then(response => response.json());
document.documentElement.dataset.kyBrand = profile;
applyThemeVariables(profile === 'krotri' ? 'heather-pair' : 'system');
const root = document.createElement('div');
const auth = params.get('layout') !== 'shell';
root.className = auth ? 'ky-auth' : 'ky-app';
if (auth) {
  const theme = document.createElement('div');
  theme.className = 'ky-auth-theme';
  root.append(theme);
}
if (!auth) {
  const side = document.createElement('aside');
  side.className = 'ky-sidebar';
  root.append(side);
}
const main = document.createElement('main');
main.className = auth ? 'ky-auth-body' : 'ky-content';
const heading = document.createElement('h1');
heading.textContent = auth ? `Sign in to ${brand.products.kyidentity.title}` : brand.products.kyidentity.title;
main.append(heading);
root.append(main);
const footer = renderLegalFooter(brand, { notice: params.get('notice') !== 'off' });
(auth ? root : main).append(footer);
document.body.replaceChildren(root);
