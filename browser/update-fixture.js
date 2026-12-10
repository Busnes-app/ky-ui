// Loaded by /update/: watches its own entry document every 100ms. `?name=` sets the app name.
import { watchForUpdate } from '/update.js';
const name = new URLSearchParams(location.search).get('name') ?? 'Krotri Mail';
window.stopWatching = watchForUpdate({ name, url: `/update/${location.search}`, interval: 100 });
