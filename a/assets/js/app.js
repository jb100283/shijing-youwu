/* 诗经有物 · 纸上诗经
   A direction: an editorial catalogue — contents, plates, bookmarks and leaf panels. */
(function () {
  'use strict';

  var DATA = window.SHOP_DATA || {};
  var list = (Array.isArray(DATA.products) ? DATA.products : []).slice().sort(function (a, b) {
    return Number(a.id) - Number(b.id);
  });
  var byId = {};
  list.forEach(function (p) { byId[p.id] = p; });
  var BOOKMARK_KEY = 'shijing-bookmarks-v1';
  var ZH = ['壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖', '拾'];
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function icon(name) { return '<svg aria-hidden="true"><use href="#i-' + name + '"></use></svg>'; }
  function poster(p) { return 'assets/img/product-' + p.id + '.webp'; }
  function numeral(p) { return ZH[Number(p.id) - 1] || p.id; }
  function setLive(message) { var el = $('#liveStatus'); if (el) el.textContent = message; }

  /* ───────── 书签 ───────── */
  var bookmarks = loadBookmarks();
  function loadBookmarks() {
    var ids = [];
    try {
      var raw = window.localStorage.getItem(BOOKMARK_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) ids = parsed;
    } catch (e) { /* file:// or private mode can reject localStorage */ }
    var set = new Set();
    ids.forEach(function (id) { if (byId[id]) set.add(id); });
    return set;
  }
  function saveBookmarks() {
    try { window.localStorage.setItem(BOOKMARK_KEY, JSON.stringify(Array.from(bookmarks))); } catch (e) {}
  }
  function bookmarkedList() { return list.filter(function (p) { return bookmarks.has(p.id); }); }
  function bookmarkTotal() { return bookmarkedList().reduce(function (sum, p) { return sum + p.price; }, 0); }

  function updateBookmarkUI() {
    $$('[data-toggle-bookmark]').forEach(function (btn) {
      var id = btn.getAttribute('data-toggle-bookmark');
      if (!byId[id]) return;
      var on = bookmarks.has(id);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      var label = $('.js-bookmark-label', btn);
      if (label) label.textContent = on ? '已夹书签' : '夹书签';
    });
    $$('[data-bookmark-count]').forEach(function (el) {
      el.textContent = String(bookmarks.size);
      el.classList.toggle('has-items', bookmarks.size > 0);
    });
    $$('.bookmark-btn').forEach(function (btn) {
      btn.setAttribute('aria-label', '打开书签，当前 ' + bookmarks.size + ' 枚');
    });
  }

  function toggleBookmark(id) {
    if (!byId[id]) return;
    var on = bookmarks.has(id);
    if (on) { bookmarks.delete(id); setLive('已从书签里取下「' + byId[id].title + '」'); }
    else { bookmarks.add(id); setLive('已把「' + byId[id].title + '」夹进书签'); }
    saveBookmarks();
    updateBookmarkUI();
    if (bookmarkDialog.open) renderBookmarks();
  }
  function removeBookmark(id) {
    if (!bookmarks.has(id)) return;
    bookmarks.delete(id);
    saveBookmarks();
    updateBookmarkUI();
    renderBookmarks();
    setLive('已从书签里取下「' + byId[id].title + '」');
  }

  /* ───────── 目次 / 图版 ───────── */
  var contentsList = $('#contentsList');
  function renderContents() {
    if (!contentsList) return;
    contentsList.innerHTML = list.map(function (p) {
      return [
        '<li class="toc__item">',
          '<a class="toc__link" href="#plate-' + p.id + '" aria-label="翻到图版 ' + p.id + '：' + escapeHtml(p.title + '，' + p.role) + '">',
            '<span class="toc__no">' + p.id + '</span>',
            '<span class="toc__title">' + escapeHtml(p.title) + '</span>',
            '<span class="toc__leader" aria-hidden="true"></span>',
            '<span class="toc__role">' + escapeHtml(p.role) + '</span>',
            '<span class="toc__page" aria-hidden="true">' + numeral(p) + '</span>',
          '</a>',
        '</li>'
      ].join('');
    }).join('');
  }

  var plateGrid = $('#plateGrid');
  function renderPlates() {
    if (!plateGrid) return;
    plateGrid.innerHTML = list.map(function (p, idx) {
      var on = bookmarks.has(p.id);
      var offset = idx % 2 === 1 ? ' plate--offset' : '';
      return [
        '<article class="plate' + offset + '" id="plate-' + p.id + '" data-plate="' + p.id + '" aria-labelledby="plate-title-' + p.id + '" data-reveal>',
          '<div class="plate__visual-wrap">',
            '<button class="plate__visual" type="button" data-open-plate="' + p.id + '" aria-label="细读图版 ' + p.id + '：' + escapeHtml(p.title + '，' + p.kind) + '">',
              '<img src="' + poster(p) + '" alt="' + escapeHtml(p.alt) + '" width="1440" height="1080" loading="' + (idx < 2 ? 'eager' : 'lazy') + '" decoding="async">',
              '<span class="plate__badge">图版 ' + p.id + ' / 10</span>',
              '<span class="plate__seal" aria-hidden="true">' + numeral(p) + '</span>',
            '</button>',
          '</div>',
          '<div class="plate__body">',
            '<div class="plate__meta"><span>图版 ' + numeral(p) + ' / 10</span><span>' + escapeHtml(p.role) + ' · ' + escapeHtml(p.source) + '</span></div>',
            '<div class="plate__headline"><h3 id="plate-title-' + p.id + '">' + escapeHtml(p.title) + '</h3><span class="plate__kind">' + escapeHtml(p.kind) + '</span></div>',
            '<blockquote class="plate__quote">「' + escapeHtml(p.quote) + '」<cite>《' + escapeHtml(p.source) + '》</cite></blockquote>',
            '<p class="plate__hook">' + escapeHtml(p.hook) + '</p>',
            '<div class="plate__foot">',
              '<span class="plate__price">参考价 <em>¥' + p.price + '</em></span>',
              '<button class="text-link" type="button" data-open-plate="' + p.id + '">细读这一页 ' + icon('arrow') + '</button>',
              '<button class="bookmark-toggle" type="button" data-toggle-bookmark="' + p.id + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + icon('bookmark') + '<span class="js-bookmark-label">' + (on ? '已夹书签' : '夹书签') + '</span></button>',
            '</div>',
          '</div>',
        '</article>'
      ].join('');
    }).join('');
    updateBookmarkUI();
    initReveal();
  }

  /* ───────── 书页抽屉 ───────── */
  var leafDialog = $('#leafDialog');
  var leafContent = $('#leafContent');
  var bookmarkDialog = $('#bookmarkDialog');
  var bookmarkContent = $('#bookmarkContent');
  var pageReturnFocus = null;
  var switchingDialogs = false;
  var lastOpenedId = null;

  function anyDialogOpen() { return !!document.querySelector('dialog[open]'); }
  function syncLock() { document.documentElement.classList.toggle('modal-open', anyDialogOpen()); }

  function showDialog(dialog) {
    if (!dialog) return;
    if (!anyDialogOpen()) pageReturnFocus = document.activeElement;
    switchingDialogs = true;
    $$('dialog[open]').forEach(function (other) { if (other !== dialog) other.close(); });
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
        var target = pageReturnFocus;
        pageReturnFocus = null;
        target.focus({ preventScroll: true });
      }
      syncLock();
    });
  });

  function renderLeaf(p) {
    if (!leafContent) return;
    var on = bookmarks.has(p.id);
    var specs = (p.specs || []).map(function (row) {
      return '<div><dt>' + escapeHtml(row[0]) + '</dt><dd>' + escapeHtml(row[1]) + '</dd></div>';
    }).join('');
    leafContent.innerHTML = [
      '<button class="leaf__close" type="button" data-close-dialog aria-label="合上这一页">' + icon('close') + '</button>',
      '<div class="leaf__inner">',
        '<figure class="leaf__figure">',
          '<img src="' + poster(p) + '" alt="' + escapeHtml(p.alt) + '" width="1440" height="1080">',
          '<figcaption><span>图版 ' + numeral(p) + ' / 10</span><span>' + escapeHtml(p.role) + ' · ' + escapeHtml(p.source) + '</span></figcaption>',
        '</figure>',
        '<div class="leaf__copy">',
          '<p class="leaf__eyebrow">' + escapeHtml(p.role) + ' · ' + escapeHtml(p.source) + '</p>',
          '<h2 id="leafTitle">' + escapeHtml(p.title) + '</h2>',
          '<p class="leaf__kind">' + escapeHtml(p.kind) + '</p>',
          '<blockquote class="leaf__quote">「' + escapeHtml(p.quote) + '」<cite>《' + escapeHtml(p.source) + '》</cite></blockquote>',
          '<p class="leaf__desc">' + escapeHtml(p.desc) + '</p>',
          '<dl class="leaf__specs">' + specs + '</dl>',
          '<div class="leaf__note"><span>设计手记</span>' + escapeHtml(p.beat) + '</div>',
          '<div class="leaf__foot">',
            '<div class="leaf__price">参考价 <strong>¥' + p.price + '</strong></div>',
            '<button class="btn-ink" type="button" data-toggle-bookmark="' + p.id + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + icon('bookmark') + '<span class="js-bookmark-label">' + (on ? '已夹书签' : '夹书签') + '</span></button>',
            '<button class="text-link leaf__back" type="button" data-close-dialog>合上这一页 ' + icon('arrow') + '</button>',
          '</div>',
        '</div>',
      '</div>'
    ].join('');
    updateBookmarkUI();
  }

  function openPlate(id) {
    if (!byId[id] || !leafDialog) return;
    lastOpenedId = id;
    renderLeaf(byId[id]);
    showDialog(leafDialog);
    var closeBtn = $('.leaf__close', leafDialog);
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }

  /* ───────── 我的书签抽屉 ───────── */
  function renderBookmarks() {
    if (!bookmarkContent) return;
    var picked = bookmarkedList();
    var body;
    if (!picked.length) {
      body = [
        '<div class="bookmark-empty">',
          '<span class="bookmark-empty__num" aria-hidden="true">0</span>',
          '<p>书里还没有夹东西。<br>看到想再读一遍的图版，就夹一枚书签。</p>',
          '<button class="btn-ink" type="button" data-random-plate>随手翻一页 ' + icon('arrow') + '</button>',
        '</div>',
        '<div class="bookmark-actions"><button class="text-link" type="button" data-close-dialog>合上书签</button></div>',
        '<p class="bookmark-note">你的书签只保存在本机浏览器里。本页为产品企划概念提案，不提供付款。</p>'
      ].join('');
    } else {
      var rows = picked.map(function (p) {
        return [
          '<div class="bookmark-item">',
            '<div class="bookmark-item__thumb"><img src="' + poster(p) + '" alt="" width="1440" height="1080" loading="lazy"></div>',
            '<div><div class="bookmark-item__name">' + escapeHtml(p.title) + '</div><div class="bookmark-item__meta">N°' + p.id + ' · ' + escapeHtml(p.role) + ' / ' + escapeHtml(p.kind) + '</div><div class="bookmark-item__price">¥' + p.price + '</div></div>',
            '<button class="bookmark-remove" type="button" data-remove-bookmark="' + p.id + '" aria-label="取下书签 ' + escapeHtml(p.title) + '">取下</button>',
          '</div>'
        ].join('');
      }).join('');
      body = [
        '<div class="bookmark-list">' + rows + '</div>',
        '<div class="bookmark-total">共 ' + picked.length + ' 枚 · 概念合计 <strong>¥' + bookmarkTotal() + '</strong></div>',
        '<div class="bookmark-actions">',
          '<button class="btn-ink" type="button" data-copy-bookmarks>复制清单 ' + icon('copy') + '</button>',
          '<button class="text-link" type="button" data-random-plate>随手翻一页 ' + icon('arrow') + '</button>',
          '<button class="text-link" type="button" data-close-dialog>合上书签</button>',
        '</div>',
        '<p class="bookmark-copy-status" role="status" aria-live="polite" data-copy-status></p>',
        '<p class="bookmark-note">参考价为建议零售价，仅作概念展示；书签只保存在本机浏览器里。</p>'
      ].join('');
    }
    bookmarkContent.innerHTML = [
      '<button class="bookmark__close" type="button" data-close-dialog aria-label="合上书签">' + icon('close') + '</button>',
      '<div class="bookmark__inner">',
        '<p class="bookmark__kicker">YOUR BOOKMARKS / 本机书签</p>',
        '<h2 id="bookmarkTitle">书签</h2>',
        '<p class="bookmark__sub">' + (picked.length ? '夹在这里的，是想再翻一遍的图版。' : '还没有夹书签也没关系，随手翻一页。') + '</p>',
        body,
      '</div>'
    ].join('');
  }

  function openBookmarks() {
    renderBookmarks();
    showDialog(bookmarkDialog);
  }

  function copyBookmarks() {
    var picked = bookmarkedList();
    var text = ['我的《诗经有物》书签清单（概念）'];
    picked.forEach(function (p) { text.push('图版 ' + p.id + ' ' + p.title + ' · ' + p.kind + '  ¥' + p.price); });
    text.push('概念合计：¥' + bookmarkTotal());
    text.push('— 叁零伍 STUDIO · 产品企划概念提案，不提供付款');
    var message = text.join('\n');
    function report(ok) {
      var el = $('[data-copy-status]');
      if (el) el.textContent = ok ? '已复制清单' : '复制没成功，请手动复制';
      setLive(ok ? '书签清单已复制' : '复制没成功，请手动复制');
    }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = message;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta);
      report(ok);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(message).then(function () { report(true); }).catch(fallback);
    } else fallback();
  }

  function randomPlate() {
    var pool = list.filter(function (p) { return p.id !== lastOpenedId; });
    if (!pool.length) pool = list;
    var value = 0;
    if (window.crypto && window.crypto.getRandomValues) {
      var arr = new Uint32Array(1);
      window.crypto.getRandomValues(arr);
      value = arr[0] % pool.length;
    } else value = Math.floor(Math.random() * pool.length);
    var picked = pool[value];
    setLive('随手翻到：图版 ' + picked.id + ' ' + picked.title);
    openPlate(picked.id);
  }

  /* ───────── events ───────── */
  document.addEventListener('click', function (event) {
    if (!(event.target instanceof Element)) return;
    var target = event.target;

    var closeBtn = target.closest('[data-close-dialog]');
    if (closeBtn) { var dlg = closeBtn.closest('dialog'); if (dlg) dlg.close(); return; }

    var openBookmarkBtn = target.closest('[data-open-bookmarks]');
    if (openBookmarkBtn) { openBookmarks(); return; }

    var toggleBtn = target.closest('[data-toggle-bookmark]');
    if (toggleBtn) { toggleBookmark(toggleBtn.getAttribute('data-toggle-bookmark')); return; }

    var removeBtn = target.closest('[data-remove-bookmark]');
    if (removeBtn) { removeBookmark(removeBtn.getAttribute('data-remove-bookmark')); return; }

    var copyBtn = target.closest('[data-copy-bookmarks]');
    if (copyBtn) { copyBookmarks(); return; }

    var openBtn = target.closest('[data-open-plate]');
    if (openBtn) { openPlate(openBtn.getAttribute('data-open-plate')); return; }

    var randomBtn = target.closest('[data-random-plate]');
    if (randomBtn) { randomPlate(); return; }
  });

  /* ───────── reveal on scroll ───────── */
  function initReveal() {
    var items = $$('[data-reveal]');
    if (!items.length) return;
    if (reduceMotion || !('IntersectionObserver' in window)) {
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
    }, { threshold: 0.06, rootMargin: '0px 0px -2% 0px' });
    items.forEach(function (el) { if (!el.classList.contains('is-visible')) observer.observe(el); });
  }

  /* ───────── boot ───────── */
  renderContents();
  renderPlates();
  updateBookmarkUI();
})();
