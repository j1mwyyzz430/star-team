'use strict';
(() => {
 const toggle = document.getElementById('manage-menu-toggle');
 const menu = document.getElementById('manage-menu');
 const dot = document.getElementById('manage-status-dot');
 const syncMirror = document.getElementById('manage-sync-text');
 const savebar = document.querySelector('.savebar');
 const syncEl = document.getElementById('sync');
 const retryEl = document.getElementById('retry');
 const reloadEl = document.getElementById('reload');

 let lastTrigger = null;

 function isOpen() {
  return menu?.dataset.open === 'true';
 }

 function setOpen(open, {restoreFocus = false} = {}) {
  if (!menu || !toggle) return;
  const next = Boolean(open);
  if (next === isOpen()) return;
  if (next) lastTrigger = document.activeElement instanceof HTMLElement ? document.activeElement : toggle;
  menu.dataset.open = String(next);
  menu.setAttribute('aria-hidden', String(!next));
  toggle.setAttribute('aria-expanded', String(next));
  if (!next && restoreFocus) {
   const target = lastTrigger && lastTrigger.isConnected ? lastTrigger : toggle;
   target.focus({preventScroll: true});
  }
 }

 if (toggle && menu) {
  toggle.addEventListener('click', e => {
   e.stopPropagation();
   setOpen(!isOpen());
  });

  // Close menu after triggering modal-opening actions; keep open for quick toggles.
  const modalActionIds = new Set([
   'add-grade', 'manage-class', 'add-student', 'batch-add',
   'delete-students', 'settings', 'help', 'fullscreen'
  ]);
  menu.addEventListener('click', e => {
   const btn = e.target.closest('button');
   if (btn && modalActionIds.has(btn.id)) setOpen(false);
  });

  document.addEventListener('click', e => {
   if (!isOpen()) return;
   if (menu.contains(e.target) || toggle.contains(e.target)) return;
   setOpen(false);
  });

  document.addEventListener('keydown', e => {
   if (e.key === 'Escape' && isOpen()) {
    e.preventDefault();
    setOpen(false, {restoreFocus: true});
   }
  });
 }

 // Mirror sync status into the management menu and surface the alert bar immediately on error/conflict.
 function updateSyncPresentation() {
  if (!syncEl) return;
  const text = (syncEl.textContent || '').trim();
  if (syncMirror) syncMirror.textContent = text || '雲端同步就緒';

  const hasRetry = retryEl ? !retryEl.hidden : false;
  const hasReload = reloadEl ? !reloadEl.hidden : false;
  const isErrorText = /失敗|衝突|未能/.test(text);
  const isBusyText = /正在|尚未|未儲存/.test(text);
  const showAlert = hasRetry || hasReload || isErrorText;

  if (savebar) savebar.dataset.alert = String(showAlert);
  if (dot) dot.dataset.state = showAlert ? 'error' : isBusyText ? 'busy' : 'ok';
 }

 if (syncEl) {
  const observer = new MutationObserver(updateSyncPresentation);
  observer.observe(syncEl, {childList: true, characterData: true, subtree: true});
  if (retryEl) observer.observe(retryEl, {attributes: true, attributeFilter: ['hidden']});
  if (reloadEl) observer.observe(reloadEl, {attributes: true, attributeFilter: ['hidden']});
  updateSyncPresentation();
 }

 window.glassUI = {
  openManage: () => setOpen(true),
  closeManage: () => setOpen(false),
  syncState: updateSyncPresentation
 };
})();
