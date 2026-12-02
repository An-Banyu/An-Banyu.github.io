// Twikoo runtime fixes: ensure textarea sizing
(function () {
  const SELECTOR = '.el-textarea__inner, textarea, [contenteditable]';

  const forceAdjustElement = (el) => {
    if (!el || el.dataset.twikooAdjusted === '1' && el.style.minHeight === '120px') return;
    try {
      el.style.setProperty('min-height', '120px', 'important');
      el.style.setProperty('height', 'auto', 'important');
      el.style.setProperty('max-height', '600px', 'important');
      el.style.setProperty('box-sizing', 'border-box', 'important');
      el.dataset.twikooAdjusted = '1';
    } catch (_) { /* ignore */ }
  };

  const adjustContainer = (container) => {
    if (!container) return;
    if (container.matches && container.matches(SELECTOR)) forceAdjustElement(container);
    container.querySelectorAll && container.querySelectorAll(SELECTOR).forEach(forceAdjustElement);
  };

  const init = () => {
    const wrap = document.getElementById('twikoo-wrap');
    if (!wrap) return;
    adjustContainer(wrap);
    if (wrap.dataset.twikooObserved === '1') return;
    wrap.dataset.twikooObserved = '1';

    const observer = new MutationObserver((records) => {
      for (const rec of records) {
        if (rec.type !== 'childList' || !rec.addedNodes.length) continue;
        rec.addedNodes.forEach((node) => {
          if (node instanceof Element) adjustContainer(node);
        });
      }
    });
    observer.observe(wrap, { childList: true, subtree: true });
    document.addEventListener('twikoo:ready', () => adjustContainer(wrap));
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();