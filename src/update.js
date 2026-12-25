// Shows the update button when the published files differ from the ones this page started with.
// It compares contents, so publishing needs no version number.

// The page, and the scripts and styles it has loaded.
function loadedFiles() {
  const assets = performance.getEntriesByType('resource')
    .map((entry) => entry.name)
    .filter((url) => url.startsWith(location.origin) && /\.(js|css)$/.test(url));
  return [new URL('./', location.href).href, ...new Set(assets)];
}

async function read(url) {
  const response = await fetch(url, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`${response.status} for ${url}`);
  return response.text();
}

export function watchForUpdate(button) {
  const files = loadedFiles();
  const snapshot = async () => JSON.stringify(await Promise.all(files.map(read)));
  let current = null;
  let outdated = false;
  let onHome = false;

  const paint = () => { button.hidden = !(onHome && outdated); };

  async function check() {
    try {
      const latest = await snapshot();
      current ??= latest;
      outdated = latest !== current;
      paint();
    } catch {
      // Offline or the server failed: try again next time.
    }
  }

  button.addEventListener('click', () => location.reload());
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) check();
  });

  return {
    /** Call on every screen change. The button only shows on the main screen. */
    screen(home) {
      onHome = home;
      paint();
      if (home) check();
    },
  };
}
