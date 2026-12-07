(() => {
  const dialog = document.querySelector('#qr-dialog');
  const qrLink = document.querySelector('#show-qr');
  const shareButton = document.querySelector('#share-card');
  const publicUrl = document.querySelector('link[rel="canonical"]').href;
  const qrImage = document.querySelector('#qr-image');
  const hint = document.querySelector('#qr-hint');
  const manualCopy = document.querySelector('#manual-copy');
  const address = document.querySelector('#link-address');
  const toast = document.querySelector('#live-status');
  const dialogStatus = document.querySelector('#dialog-status');
  const modes = dialog.querySelectorAll('[data-qr]');
  const webActions = dialog.querySelector('#web-actions');
  const offlineActions = dialog.querySelector('#offline-actions');
  let timer;

  function announce(message) {
    clearTimeout(timer);
    const target = dialog.open ? dialogStatus : toast;
    target.textContent = message;
    timer = setTimeout(() => { target.textContent = ''; }, 3500);
  }

  function selectMode(button) {
    modes.forEach(mode => mode.setAttribute('aria-pressed', String(mode === button)));
    qrImage.src = button.dataset.qr;
    qrImage.alt = button.dataset.alt;
    hint.textContent = button.dataset.hint;
    const offline = button.hasAttribute('data-offline');
    webActions.hidden = offline;
    offlineActions.hidden = !offline;
    manualCopy.hidden = true;
    dialogStatus.textContent = '';
  }

  function openCodes() {
    selectMode(modes[0]);
    if (!dialog.open) dialog.showModal();
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(publicUrl);
      announce('Card link copied.');
    } catch {
      if (!dialog.open) openCodes();
      manualCopy.hidden = false;
      address.value = publicUrl;
      address.focus();
      address.select();
      announce('Select and copy the card link.');
    }
  }

  if (typeof dialog.showModal !== 'function') return;
  qrLink.addEventListener('click', event => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openCodes();
  });
  modes.forEach(button => button.addEventListener('click', () => selectMode(button)));
  dialog.querySelector('#close-dialog').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => { dialogStatus.textContent = ''; });
  document.querySelector('#copy-card').addEventListener('click', copyLink);

  shareButton.hidden = false;
  shareButton.addEventListener('click', async () => {
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: document.title, url: publicUrl });
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }
    await copyLink();
  });
})();
