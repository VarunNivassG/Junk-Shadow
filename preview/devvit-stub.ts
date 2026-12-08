// Local stand-in for @devvit/web/client, used only by the preview build. Not shipped to Reddit.
export const requestExpandedMode = (_event: MouseEvent, entry: string) => {
  window.location.assign(`/${entry}.html${window.location.search}`);
};
export const showToast = (message: string) => {
  const el = document.createElement('div');
  el.setAttribute('role', 'status');
  el.dataset.testid = 'toast';
  el.textContent = message;
  el.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);background:#fff;color:#222;padding:10px 16px;border-radius:20px;z-index:99';
  document.body.append(el);
  setTimeout(() => el.remove(), 2500);
};
export const canRunAsUser = async (_event: Event) => true;
export const showLoginPrompt = () => showToast('Reddit login prompt would open here');
