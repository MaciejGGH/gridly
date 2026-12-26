// The "Get the app" and "Share" buttons on the main menu, and their pop-ups.

const STEPS = {
  android: ['Android', ['Open this page in Chrome.', 'Open the ⋮ menu.', 'Tap "Install app" or "Add to Home screen".']],
  ios: ['iPhone and iPad', ['Open this page in Safari.', 'Tap the Share button.', 'Tap "Add to Home Screen".',
    'Open Gridly from its icon once while online, so it works offline.']],
};

/** 'android', 'ios' or null when neither is certain. */
export function platform(userAgent, touchPoints) {
  if (/android/i.test(userAgent)) return 'android';
  // An iPad says it is a Mac, but a Mac has no touch screen.
  if (/iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && touchPoints > 1)) return 'ios';
  return null;
}

export function shareLinks(url) {
  const link = encodeURIComponent(url);
  const message = 'Play Gridly';
  const text = encodeURIComponent(message);
  const both = encodeURIComponent(`${message} ${url}`);
  return [
    ['WhatsApp', `https://wa.me/?text=${both}`],
    ['Telegram', `https://t.me/share/url?url=${link}&text=${text}`],
    ['SMS', `sms:?&body=${both}`],
    ['Email', `mailto:?subject=${text}&body=${both}`],
  ];
}

function element(tag, properties = {}, ...children) {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
}

const button = (label, onclick) => element('button', { type: 'button', className: 'button', textContent: label, onclick });

function popup(title, ...content) {
  const close = button('Close', () => dialog.close());
  const dialog = element('dialog', { className: 'popup' },
    element('div', {}, element('h2', { textContent: title }), ...content, close));
  dialog.setAttribute('aria-label', title);
  // A tap outside the box lands on the dialog itself.
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => dialog.remove());
  return dialog;
}

function installPopup() {
  const found = platform(navigator.userAgent, navigator.maxTouchPoints);
  const sections = (found ? [found] : ['android', 'ios']).flatMap((key) => {
    const [name, steps] = STEPS[key];
    return [element('h3', { textContent: name }),
      element('ol', {}, ...steps.map((step) => element('li', { textContent: step })))];
  });
  return popup('Get the app', ...sections);
}

function sharePopup(url) {
  const field = element('input', { readOnly: true, value: url });
  field.setAttribute('aria-label', 'Link to Gridly');
  const status = element('p', { className: 'status' });
  status.setAttribute('role', 'status');
  const copy = button('Copy link', async () => {
    try {
      await navigator.clipboard.writeText(url);
      status.textContent = 'Link copied.';
    } catch {
      field.select();
      status.textContent = 'Could not copy. The link is selected, so copy it by hand.';
    }
  });
  const apps = shareLinks(url).map(([name, href]) =>
    element('a', { className: 'button', textContent: name, href, target: '_blank', rel: 'noopener' }));
  return popup('Share Gridly', field, copy, status, element('div', { className: 'choices' }, ...apps));
}

export function menuActions() {
  const bar = element('div', { className: 'choices actions' });
  const open = (create) => () => {
    const dialog = create();
    bar.after(dialog); // inside the view, so leaving the menu removes it
    dialog.showModal();
  };
  // Opens the device's share menu, and our own pop-up where there is none.
  async function share() {
    const url = new URL(location.pathname, location.origin).href;
    const fallback = open(() => sharePopup(url));
    if (!navigator.share) return fallback();
    try {
      await navigator.share({ title: 'Gridly', url });
    } catch (error) {
      // AbortError: the person closed the menu. InvalidStateError: it is already open.
      if (['AbortError', 'InvalidStateError'].includes(error.name)) return;
      if (bar.isConnected) fallback();
    }
  }
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (!installed) bar.append(button('Get the app', open(installPopup)));
  bar.append(button('Share', share));
  return bar;
}
