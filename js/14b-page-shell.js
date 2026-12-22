/* ===== 全屏頁面共用外殼（page-shell） =====
   目標：新增一個全屏頁（商人、將來的工作台…）時，不再重寫一遍
   「建立容器 → 填內容 → 掛 class=on → 下一幀綁定 → 關閉時移除 class → 還原捲動位置」，
   也不必再往分頁切換裡追加關閉函式清單。

   註冊：PageShell.register(id, {open, close, scrollKey, fit})
   使用：PageShell.open(id) / PageShell.close(id) / PageShell.closeAllExcept(id)
   捲動記憶：PageShell.scrollTop(id) / PageShell.setScrollTop(id, v)（每頁各自一份）
   容器：PageShell.mount(id, html, bindFn) → 建立/更新頁面容器並在下一幀綁定
*/
(function (G) {
  'use strict';

  var PAGES = Object.create(null);
  var SCROLL = Object.create(null);

  function reg(id, def) {
    if (!id) return;
    PAGES[id] = def || {};
  }

  function get(id) { return PAGES[id] || null; }

  function open(id) {
    var p = PAGES[id];
    if (!p || typeof p.open !== 'function') return false;
    p.open();
    return true;
  }

  function close(id) {
    var p = PAGES[id];
    if (!p || typeof p.close !== 'function') return false;
    p.close();
    return true;
  }

  /* 切換分頁時：關閉所有「其他」已註冊頁面（不再維護一份硬編碼的 close 清單）。 */
  function closeAllExcept(keepId) {
    for (var id in PAGES) {
      if (id === keepId) continue;
      try { close(id); } catch (e) { /* 單一頁面關閉失敗不影響其他頁 */ }
    }
  }

  function scrollTop(id) { return SCROLL[id] || 0; }
  function setScrollTop(id, v) { SCROLL[id] = (typeof v === 'number' && isFinite(v)) ? v : 0; }

  /* 建立/更新頁面容器：統一「容器 id → 內容 → class=on → 下一幀綁定」流程。 */
  function mount(id, html, bindFn, containerId) {
    var el = document.getElementById(id);
    if (!el) {
      el = document.createElement('div');
      el.id = id;
      (document.getElementById(containerId || 'content') || document.body).appendChild(el);
    }
    if (typeof html === 'string') el.innerHTML = html;
    el.classList.add('on');
    if (typeof bindFn === 'function') {
      requestAnimationFrame(function () { try { bindFn(el); } catch (e) { console.warn('[page-shell bind]', id, e); } });
    }
    return el;
  }

  /* 捲動位置記憶：頁面開啟時還原，關閉時記錄。 */
  function bindScroll(id, el) {
    if (!el) return;
    var v = scrollTop(id);
    if (v > 0 && typeof el.scrollTop === 'number') el.scrollTop = v;
    var last = v;
    el.addEventListener('scroll', function () {
      last = el.scrollTop;
      setScrollTop(id, last);
    }, { passive: true });
  }

  /* 共用關閉叉：與車站／控制中心同一顆（同一位置、同一樣式）。
     各全屏頁一律呼叫它，不要再各自寫一個 ✕。 */
  function closeBtn(id){
    return '<div class="st-x" id="' + id + '" role="button" aria-label="關閉">✕</div>';
  }
  function bindClose(el, id, pageId, after){
    if(!el) return;
    var x = el.querySelector('#' + id);
    if(!x) return;
    /* pageId＝註冊在 PageShell 的頁面鍵（如 'merchant'）；不傳則沿用舊行為。
       舊版把按鈕 id 當頁面 id 去 close → 查無此頁 → 點叉毫無反應。 */
    x.onclick = function(){
      close(pageId || id);
      if(typeof after === 'function') after();
    };
  }

  G.PageShell = {
    closeBtn: closeBtn,
    bindClose: bindClose,
    register: reg,
    get: get,
    open: open,
    close: close,
    closeAllExcept: closeAllExcept,
    scrollTop: scrollTop,
    setScrollTop: setScrollTop,
    mount: mount,
    bindScroll: bindScroll,
    pages: PAGES
  };
})(typeof window !== 'undefined' ? window : globalThis);
