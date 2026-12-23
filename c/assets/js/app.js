/* 诗经百货 · interactions
   Vanilla JS. Works from a static file server or file://. */
(function () {
  'use strict';

  var DATA = window.SHOP_DATA || {};
  var list = Array.isArray(DATA.products) ? DATA.products : [];
  var byId = {};
  list.forEach(function (p) { byId[p.id] = p; });
  var PICK_KEY = 'shijing-picks-v1';
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function poster(p) { return 'assets/img/product-' + p.id + '.webp'; }
  function icon(name) { return '<svg aria-hidden="true"><use href="#i-' + name + '"></use></svg>'; }

  /* ───────── Pick state ───────── */
  var picks = loadPicks();
  function loadPicks() {
    var ids = [];
    try {
      var raw = window.localStorage.getItem(PICK_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) ids = parsed;
    } catch (e) { /* localStorage can be unavailable in private/file contexts */ }
    var set = new Set();
    ids.forEach(function (id) { if (byId[id]) set.add(id); });
    return set;
  }
  function savePicks() {
    try { window.localStorage.setItem(PICK_KEY, JSON.stringify(Array.from(picks))); } catch (e) {}
  }
  function pickedList() { return list.filter(function (p) { return picks.has(p.id); }); }
  function totalPicks() { return pickedList().reduce(function (sum, p) { return sum + p.price; }, 0); }

  function updatePickUI() {
    $$('[data-pick]').forEach(function (btn) {
      var id = btn.getAttribute('data-pick');
      if (!byId[id]) return;
      var on = picks.has(id);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      var label = $('.js-pick-label', btn);
      if (label) label.textContent = on
        ? (btn.getAttribute('data-label-on') || '已Pick')
        : (btn.getAttribute('data-label-off') || 'Pick');
    });
    $$('[data-pick-count]').forEach(function (el) {
      el.textContent = String(picks.size);
      el.classList.toggle('has-items', picks.size > 0);
    });
    $$('[data-open-picks]').forEach(function (btn) {
      btn.setAttribute('aria-label', '打开我的Pick，当前 ' + picks.size + ' 件');
    });
  }

  function togglePick(id) {
    if (!byId[id]) return;
    if (picks.has(id)) {
      picks.delete(id);
      showToast('已从 Pick 移出「' + byId[id].title + '」');
    } else {
      picks.add(id);
      showToast('已加入 Pick：「' + byId[id].title + '」');
    }
    savePicks();
    updatePickUI();
    if (picksDialog.open) renderPicks();
  }
  function removePick(id) {
    if (!picks.has(id)) return;
    picks.delete(id);
    savePicks();
    updatePickUI();
    renderPicks();
    showToast('已从 Pick 移出「' + byId[id].title + '」');
  }

  /* ───────── render cards ───────── */
  var productWall = $('#productWall');
  function renderCards() {
    if (!productWall) return;
    var wall = Array.isArray(DATA.wall) ? DATA.wall : [];
    productWall.innerHTML = wall.map(function (item) {
      var p = byId[item.id];
      if (!p) return '';
      var picked = picks.has(p.id);
      var size = item.size === 'feature' ? 'feature' : 'regular';
      return [
        '<article class="product-card product-card--' + size + '" style="--accent:' + escapeHtml(p.accent) + ';--tint:' + escapeHtml(p.tint) + ';">',
          '<figure class="product-card__visual">',
            '<img src="' + poster(p) + '" alt="' + escapeHtml(p.alt) + '" width="1440" height="1080" loading="lazy" decoding="async">',
            '<span class="card-badge">' + escapeHtml(p.badge) + '</span>',
            '<span class="card-price"><small>建议价</small><strong>¥' + p.price + '</strong></span>',
          '</figure>',
          '<button class="card-hit" type="button" data-open-product="' + p.id + '" aria-label="查看 N°' + p.id + ' ' + escapeHtml(p.title + ' ' + p.kind) + ' 详情"></button>',
          '<div class="product-card__info">',
            '<div class="product-card__meta"><span>N°' + p.id + ' · ' + escapeHtml(p.role) + '</span><span class="card-cat">' + escapeHtml(p.category) + '</span></div>',
            '<h3 class="product-card__title">' + escapeHtml(p.title) + '</h3>',
            '<p class="product-card__kind">' + escapeHtml(p.kind) + '</p>',
            '<p class="product-card__hook">' + escapeHtml(p.hook) + '</p>',
            '<div class="product-card__bottom">',
              '<button class="pick-btn" type="button" data-pick="' + p.id + '" aria-pressed="' + (picked ? 'true' : 'false') + '" data-label-off="Pick" data-label-on="已Pick">' + icon('heart') + '<span class="pick-btn__label js-pick-label">' + (picked ? '已Pick' : 'Pick') + '</span></button>',
              '<span class="product-card__more">看详情 ' + icon('arrow') + '</span>',
            '</div>',
          '</div>',
        '</article>'
      ].join('');
    }).join('');
    updatePickUI();
  }

  /* ───────── dialog plumbing ───────── */
  var drawDialog = $('#drawDialog');
  var productDialog = $('#productDialog');
  var picksDialog = $('#picksDialog');
  var toastEl = $('#toast');
  var toastTimer = null;
  var pageReturnFocus = null;
  var switchingDialogs = false;

  function anyDialogOpen() { return !!document.querySelector('dialog[open]'); }
  function syncLock() { document.documentElement.classList.toggle('modal-open', anyDialogOpen()); }

  function showDialog(dialog) {
    if (!dialog) return;
    if (!anyDialogOpen()) pageReturnFocus = document.activeElement;
    switchingDialogs = true;
    $$('dialog[open]').forEach(function (other) {
      if (other !== dialog) other.close();
    });
    switchingDialogs = false;
    if (!dialog.open) dialog.showModal();
    syncLock();
  }

  $$('dialog').forEach(function (dialog) {
    dialog.addEventListener('click', function (event) {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener('close', function () {
      if (switchingDialogs) { syncLock(); return; }
      if (!anyDialogOpen() && pageReturnFocus && pageReturnFocus.isConnected) {
        var focusTarget = pageReturnFocus;
        pageReturnFocus = null;
        focusTarget.focus({ preventScroll: true });
      }
      syncLock();
    });
  });

  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { toastEl.classList.remove('is-visible'); }, 2400);
  }

  /* ───────── random poem slip ───────── */
  var drawContent = $('#drawContent');
  var lastDrawId = null;
  var currentDrawId = null;

  function randomInt(n) {
    if (n <= 0) return 0;
    if (window.crypto && window.crypto.getRandomValues) {
      var a = new Uint32Array(1);
      window.crypto.getRandomValues(a);
      return a[0] % n;
    }
    return Math.floor(Math.random() * n);
  }
  function randomProduct(excludeId) {
    var pool = list.filter(function (p) { return p.id !== excludeId; });
    if (!pool.length) pool = list;
    return pool[randomInt(pool.length)];
  }

  function renderDraw(p) {
    if (!drawContent) return;
    var picked = picks.has(p.id);
    drawContent.innerHTML = [
      '<div class="draw-layout" style="--tint:' + escapeHtml(p.tint) + ';">',
        '<div class="draw-visual">',
          '<img src="' + poster(p) + '" alt="' + escapeHtml(p.alt) + '" width="1440" height="1080">',
          '<span class="card-badge">今日诗签</span>',
        '</div>',
        '<div class="draw-copy">',
          '<div class="draw-kicker">DRAWN FOR YOU · 抽中啦</div>',
          '<div class="draw-role">N°' + p.id + ' · ' + escapeHtml(p.role) + ' / ' + escapeHtml(p.source) + '</div>',
          '<h2 id="drawTitle" tabindex="-1">' + escapeHtml(p.title) + '</h2>',
          '<p class="draw-kind">' + escapeHtml(p.kind) + '</p>',
          '<blockquote class="draw-quote">' + escapeHtml(p.quote) + '</blockquote>',
          '<p class="draw-hook">' + escapeHtml(p.hook) + '</p>',
          '<p class="draw-fortune"><span>宜</span>' + escapeHtml(p.fortune.replace(/^宜：/, '')) + '</p>',
          '<div class="draw-price"><span>建议零售价</span><strong>¥' + p.price + '</strong></div>',
          '<div class="draw-actions">',
            '<button class="btn btn--ink" type="button" data-draw-again>再抽一支 ' + icon('arrow') + '</button>',
            '<button class="btn btn--outline" type="button" data-open-product="' + p.id + '">看这件 ' + icon('arrow') + '</button>',
            '<button class="btn btn--pick draw-pick" type="button" data-pick="' + p.id + '" aria-pressed="' + (picked ? 'true' : 'false') + '" data-label-off="加入我的Pick" data-label-on="已在我的Pick">' + icon('heart') + '<span class="js-pick-label">' + (picked ? '已在我的Pick' : '加入我的Pick') + '</span></button>',
          '</div>',
        '</div>',
      '</div>'
    ].join('');
    updatePickUI();
  }

  function openDraw(isRedraw) {
    if (!drawDialog) return;
    var p = randomProduct(currentDrawId);
    currentDrawId = p.id;
    lastDrawId = p.id;
    renderDraw(p);
    if (!drawDialog.open) {
      showDialog(drawDialog);
    } else if (isRedraw) {
      // Retrigger the small entrance animation after replacing the content.
      drawContent.classList.remove('draw-redraw');
      void drawContent.offsetWidth;
      drawContent.classList.add('draw-redraw');
      var again = $('[data-draw-again]', drawContent);
      if (again) again.focus({ preventScroll: true });
    }
  }

  /* ───────── product detail ───────── */
  var productContent = $('#productContent');
  function renderProduct(p) {
    if (!productContent) return;
    var picked = picks.has(p.id);
    var specs = (p.specs || []).map(function (row) {
      return '<div><dt>' + escapeHtml(row[0]) + '</dt><dd>' + escapeHtml(row[1]) + '</dd></div>';
    }).join('');
    productContent.innerHTML = [
      '<button class="modal__close" type="button" data-close-dialog aria-label="关闭产品详情">' + icon('close') + '</button>',
      '<div class="product-layout" style="--tint:' + escapeHtml(p.tint) + ';">',
        '<div class="product-poster">',
          '<img src="' + poster(p) + '" alt="' + escapeHtml(p.alt) + '" width="1440" height="1080">',
        '</div>',
        '<div class="product-copy">',
          '<div class="product-topline"><span class="product-role-chip">N°' + p.id + ' · ' + escapeHtml(p.role) + '</span><span>' + escapeHtml(p.source) + '</span><span>' + escapeHtml(p.category) + '</span></div>',
          '<h2 id="productTitle">' + escapeHtml(p.title) + '</h2>',
          '<p class="product-kind">' + escapeHtml(p.kind) + '</p>',
          '<blockquote class="product-quote">' + escapeHtml(p.quote) + '</blockquote>',
          '<p class="product-desc">' + escapeHtml(p.desc) + '</p>',
          '<dl class="product-specs">' + specs + '</dl>',
          '<p class="product-beat"><span>爆款抓手</span>' + escapeHtml(p.beat) + '</p>',
          '<div class="product-actions">',
            '<button class="btn btn--ink" type="button" data-pick="' + p.id + '" aria-pressed="' + (picked ? 'true' : 'false') + '" data-label-off="加入我的Pick" data-label-on="已在我的Pick">' + icon('heart') + '<span class="js-pick-label">' + (picked ? '已在我的Pick' : '加入我的Pick') + '</span></button>',
            '<button class="btn btn--outline product-close-bottom" type="button" data-close-dialog>收好，继续逛</button>',
          '</div>',
        '</div>',
      '</div>'
    ].join('');
    updatePickUI();
  }

  function openProduct(id) {
    var p = byId[id];
    if (!p || !productDialog) return;
    renderProduct(p);
    showDialog(productDialog);
    // Native dialog focus goes to the close button; that is the right first stop.
  }

  /* ───────── picks dialog ───────── */
  var picksContent = $('#picksContent');
  function renderPicks() {
    if (!picksContent) return;
    var picked = pickedList();
    var body;
    if (!picked.length) {
      body = [
        '<div class="picks-empty">',
          '<span class="picks-empty__num" aria-hidden="true">0</span>',
          '<p>Pick 里还空着。<br>先让诗来替你选一件。</p>',
          '<button class="btn btn--ink" type="button" data-draw>抽一支诗签 ' + icon('arrow') + '</button>',
        '</div>',
        '<p class="picks-note">你的 Pick 只保存在本机浏览器里；本页为概念提案，不提供付款。</p>'
      ].join('');
    } else {
      var rows = picked.map(function (p) {
        return [
          '<div class="pick-row">',
            '<div class="pick-row__thumb"><img src="' + poster(p) + '" alt="" width="1440" height="1080" loading="lazy"></div>',
            '<div><div class="pick-row__name">' + escapeHtml(p.title) + '</div><div class="pick-row__meta">N°' + p.id + ' · ' + escapeHtml(p.role) + ' / ' + escapeHtml(p.kind) + '</div><div class="pick-row__price">¥' + p.price + '</div></div>',
            '<button class="pick-row__remove" type="button" data-remove-pick="' + p.id + '" aria-label="从Pick移除 ' + escapeHtml(p.title) + '">移除</button>',
          '</div>'
        ].join('');
      }).join('');
      body = [
        '<div class="picks-list">' + rows + '</div>',
        '<div class="picks-footer">',
          '<div class="picks-total">共 ' + picked.length + ' 件 · 概念合计 <strong>¥' + totalPicks() + '</strong></div>',
          '<div class="picks-actions">',
            '<button class="btn btn--ink" type="button" data-copy-picks>复制清单 ' + icon('copy') + '</button>',
            '<button class="btn btn--outline" type="button" data-draw>再抽一支</button>',
            '<button class="btn btn--outline" type="button" data-close-dialog>先这样</button>',
          '</div>',
        '</div>',
        '<p class="picks-note">价格是建议零售价，仅作概念展示；Pick 只保存在本机浏览器里。</p>'
      ].join('');
    }
    picksContent.innerHTML = [
      '<button class="modal__close" type="button" data-close-dialog aria-label="关闭我的Pick">' + icon('close') + '</button>',
      '<div class="picks-layout">',
        '<div class="picks-kicker">YOUR PICKS · 本机保存</div>',
        '<h2 id="picksTitle">我的Pick</h2>',
        '<p class="picks-sub">' + (picked.length ? '这些是你想带回家的诗经小物。' : '还没有 Pick 也没关系。') + '</p>',
        body,
      '</div>'
    ].join('');
  }

  function openPicks() {
    if (!picksDialog) return;
    renderPicks();
    showDialog(picksDialog);
  }

  function pickListText() {
    var picked = pickedList();
    var lines = ['我的诗经百货 Pick（概念清单）'];
    picked.forEach(function (p) { lines.push('N°' + p.id + ' ' + p.title + ' · ' + p.kind + '  ¥' + p.price); });
    lines.push('概念合计：¥' + totalPicks());
    lines.push('— 诗经百货 / 叁零伍 STUDIO · 概念提案，不提供付款');
    return lines.join('\n');
  }

  function copyPicks() {
    var text = pickListText();
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta);
      showToast(ok ? 'Pick 清单已复制' : '复制没成功，请手动选中复制');
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { showToast('Pick 清单已复制'); }).catch(fallback);
    } else {
      fallback();
    }
  }

  /* ───────── events ───────── */
  document.addEventListener('click', function (event) {
    if (!(event.target instanceof Element)) return;
    var target = event.target;

    var closeBtn = target.closest('[data-close-dialog]');
    if (closeBtn) {
      var dlg = closeBtn.closest('dialog');
      if (dlg) dlg.close();
      return;
    }
    var openPicksBtn = target.closest('[data-open-picks]');
    if (openPicksBtn) { openPicks(); return; }
    var pickBtn = target.closest('[data-pick]');
    if (pickBtn) { togglePick(pickBtn.getAttribute('data-pick')); return; }
    var removeBtn = target.closest('[data-remove-pick]');
    if (removeBtn) { removePick(removeBtn.getAttribute('data-remove-pick')); return; }
    var copyBtn = target.closest('[data-copy-picks]');
    if (copyBtn) { copyPicks(); return; }
    var openBtn = target.closest('[data-open-product]');
    if (openBtn) { openProduct(openBtn.getAttribute('data-open-product')); return; }
    var againBtn = target.closest('[data-draw-again]');
    if (againBtn) { openDraw(true); return; }
    var drawBtn = target.closest('[data-draw]');
    if (drawBtn) { openDraw(false); return; }
  });

  /* close a dialog with Escape while it is topmost; native dialog already handles this,
     this mirror also keeps the html lock class in sync if a browser delays its close event */
  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return;
    var open = $$('dialog[open]');
    if (!open.length) return;
    var top = open[open.length - 1];
    // let the native dialog close path run first
    window.setTimeout(function () {
      if (!document.querySelector('dialog[open]')) syncLock();
    }, 0);
    if (top && top.open) {
      // don't call preventDefault; browser closes the topmost dialog itself
    }
  });

  /* ───────── reveal on scroll ───────── */
  function initReveal() {
    var items = $$('[data-reveal]');
    if (!items.length) return;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !('IntersectionObserver' in window)) {
      items.forEach(function (el) { el.classList.add('is-visible'); });
      return;
    }
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.04, rootMargin: '0px 0px -10px 0px' });
    items.forEach(function (el) { observer.observe(el); });
  }

  /* ───────── boot ───────── */
  renderCards();
  updatePickUI();
  initReveal();

  // A tiny public debug hook is not needed in production; keep the prototype clean.
})();
