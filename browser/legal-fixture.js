import { applyThemeVariables } from '/themes.js';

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
const footer = document.createElement('footer');
footer.className = 'ky-legal-footer';
if (brand.legal) {
  const links = document.createElement('div');
  links.className = 'ky-legal-links';
  for (const [key, label] of [['eula', 'EULA'], ['privacy', 'Privacy Policy']]) {
    if (links.childElementCount) {
      const dot = document.createElement('span');
      dot.textContent = '·';
      dot.setAttribute('aria-hidden', 'true');
      links.append(dot);
    }
    const link = document.createElement('a');
    link.href = brand.legal[key];
    link.textContent = label;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    links.append(link);
  }
  footer.append(links);
}
const line = document.createElement('p');
line.className = 'ky-legal-line';
line.textContent = brand.strings.operatorLine;
footer.append(line);
(auth ? root : main).append(footer);
document.body.replaceChildren(root);
