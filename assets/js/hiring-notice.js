const hiringNotice = document.querySelector('#hiring-notice');
const hiringNoticeOpen = document.querySelector('[data-hiring-notice-open]');
if (hiringNotice && typeof hiringNotice.showModal === 'function') {
  hiringNoticeOpen.hidden = false;
  hiringNoticeOpen.addEventListener('click', () => hiringNotice.showModal());
  hiringNotice.addEventListener('close', () => hiringNoticeOpen.focus({preventScroll: true}));
  // sessionStorage survives page navigation/reloads and resets with the tab session.
  const hiringNoticeKey = 'd2i-hiring-notice-seen';
  let alreadyShown = false;
  try { alreadyShown = sessionStorage.getItem(hiringNoticeKey) === '1'; } catch (_) {}
  if (!alreadyShown) {
    hiringNotice.showModal();
    try { sessionStorage.setItem(hiringNoticeKey, '1'); } catch (_) {}
  }
}

