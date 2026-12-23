/* 诗经有物 · 十款文创产品提案 · 电子画册
   A 13-page PDF turned into a keyboard / touch page-turn viewer with a thumbnail index, zoom and fullscreen. */
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var pages = $$('.page');
  var total = pages.length;
  var current = 0;
  var book = $('#book');
  var dotsWrap = $('#pageDots');
  var currentLabel = $('[data-current-page]');
  var progressBar = $('#progressBar');
  var prevBtn = $('[data-prev]');
  var nextBtn = $('[data-next]');
  var indexDialog = $('#indexDialog');
  var indexGrid = $('#indexGrid');
  var zoomDialog = $('#zoomDialog');
  var zoomImg = $('#zoomImg');
  var zoomTitle = $('#zoomTitle');
  var zoomSub = $('#zoomSub');
  var live = $('#liveRegion');
  var fsBtn = $('[data-fullscreen]');
  var fsLabel = $('[data-fullscreen-label]');

  function pad(n) { return n < 10 ? '0' + n : String(n); }
  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function setLive(message) { if (live) live.textContent = message; }

  /* ───────── build page dots and thumbnail index from the pages ───────── */
  var dots = pages.map(function (p, i) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'page-dot';
    b.setAttribute('data-goto-page', String(i));
    b.setAttribute('aria-label', '第 ' + (i + 1) + ' 页：' + (p.dataset.title || ''));
    dotsWrap.appendChild(b);
    return b;
  });

  indexGrid.innerHTML = pages.map(function (p, i) {
    var title = escapeHtml(p.dataset.title || '');
    var sub = escapeHtml(p.dataset.sub || '');
    return [
      '<li>',
        '<button class="index-tile" type="button" data-goto-page="' + i + '" aria-label="翻到第 ' + (i + 1) + ' 页：' + title + (sub ? '，' + sub : '') + '">',
          '<span class="index-tile__img"><img src="' + escapeHtml(p.dataset.thumb || '') + '" width="384" height="288" alt="" loading="lazy"></span>',
          '<span class="index-tile__meta">',
            '<span class="index-tile__no">' + pad(i + 1) + '</span>',
            '<span class="index-tile__title">' + title + '</span>',
            '<span class="index-tile__sub">' + sub + '</span>',
          '</span>',
        '</button>',
      '</li>'
    ].join('');
  }).join('');
  var indexTiles = $$('.index-tile', indexGrid);

  /* ───────── page navigation ───────── */
  function goTo(index, options) {
    options = options || {};
    var next = Math.max(0, Math.min(total - 1, index));
    if (next === current && !options.force) return;
    current = next;

    pages.forEach(function (p, i) {
      var active = i === current;
      p.classList.toggle('is-active', active);
      p.inert = !active;
      if (active) p.removeAttribute('aria-hidden');
      else p.setAttribute('aria-hidden', 'true');
    });
    dots.forEach(function (dot, i) {
      if (i === current) dot.setAttribute('aria-current', 'page');
      else dot.removeAttribute('aria-current');
    });
    indexTiles.forEach(function (tile, i) {
      if (i === current) tile.setAttribute('aria-current', 'page');
      else tile.removeAttribute('aria-current');
    });

    if (currentLabel) currentLabel.textContent = pad(current + 1);
    if (progressBar) progressBar.style.width = ((current + 1) / total * 100).toFixed(4) + '%';
    if (prevBtn) prevBtn.disabled = current === 0;
    if (nextBtn) nextBtn.disabled = current === total - 1;

    var page = pages[current];
    var title = page.dataset.title || '';
    var sub = page.dataset.sub || '';
    document.title = (current === 0 ? '诗经有物｜十款文创产品提案 · 电子画册' : title + '｜诗经有物 · 十款文创产品提案');
    try {
      if (window.history && window.history.replaceState) window.history.replaceState(null, '', '#' + page.id);
    } catch (e) { /* optional on file:// */ }
    setLive('第 ' + (current + 1) + ' 页，共 ' + total + ' 页：' + title + (sub ? '，' + sub : ''));
  }
  function goPrev() { if (current > 0) goTo(current - 1); }
  function goNext() { if (current < total - 1) goTo(current + 1); }

  /* ───────── dialogs ───────── */
  $$('dialog').forEach(function (dialog) {
    dialog.addEventListener('click', function (event) {
      if (event.target === dialog) dialog.close();
    });
  });
  function openIndex() { if (indexDialog && !indexDialog.open) indexDialog.showModal(); }
  function openZoom() {
    if (!zoomDialog) return;
    var page = pages[current];
    var img = $('.sheet__img', page);
    if (!img) return;
    zoomImg.src = img.getAttribute('src') || '';
    zoomImg.alt = img.getAttribute('alt') || '';
    zoomTitle.textContent = page.dataset.title || '';
    zoomSub.textContent = page.dataset.sub || '';
    zoomDialog.showModal();
  }

  /* ───────── fullscreen ───────── */
  function updateFullscreenButton() {
    if (!fsBtn) return;
    var on = !!document.fullscreenElement;
    if (fsLabel) fsLabel.textContent = on ? '退出' : '全屏';
    fsBtn.setAttribute('aria-label', on ? '退出全屏' : '全屏阅读');
    var use = $('use', fsBtn);
    if (use) use.setAttribute('href', on ? '#i-shrink' : '#i-expand');
  }
  if (fsBtn) {
    if (!document.documentElement.requestFullscreen) {
      fsBtn.hidden = true;
    } else {
      fsBtn.addEventListener('click', function () {
        if (document.fullscreenElement) {
          if (document.exitFullscreen) document.exitFullscreen();
        } else {
          var p = document.documentElement.requestFullscreen();
          if (p && p.catch) p.catch(function () { /* browser may reject; reading still works */ });
        }
      });
      document.addEventListener('fullscreenchange', updateFullscreenButton);
      updateFullscreenButton();
    }
  }

  /* ───────── touch / pen swipe ───────── */
  var swipeStart = null;
  var suppressClick = false;
  if (book) {
    book.addEventListener('pointerdown', function (event) {
      if (event.pointerType === 'mouse') return;
      swipeStart = { x: event.clientX, y: event.clientY, id: event.pointerId, t: Date.now() };
    });
    book.addEventListener('pointerup', function (event) {
      if (!swipeStart || event.pointerId !== swipeStart.id) return;
      var dx = event.clientX - swipeStart.x;
      var dy = event.clientY - swipeStart.y;
      var elapsed = Date.now() - swipeStart.t;
      swipeStart = null;
      if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.3 && elapsed < 800) {
        suppressClick = true;
        window.setTimeout(function () { suppressClick = false; }, 320);
        if (dx < 0) goNext(); else goPrev();
      }
    });
    book.addEventListener('pointercancel', function () { swipeStart = null; });
  }
  // Capture a click that fires immediately after a touch swipe so the image button doesn't open the zoom dialog.
  document.addEventListener('click', function (event) {
    if (suppressClick && event.target instanceof Element && event.target.closest('#book')) {
      event.preventDefault();
      event.stopPropagation();
      suppressClick = false;
    }
  }, true);

  /* ───────── click events ───────── */
  document.addEventListener('click', function (event) {
    if (!(event.target instanceof Element)) return;
    var target = event.target;

    var closeBtn = target.closest('[data-close-dialog]');
    if (closeBtn) {
      var dialog = closeBtn.closest('dialog');
      if (dialog) dialog.close();
      return;
    }

    var indexBtn = target.closest('[data-open-index]');
    if (indexBtn) { openIndex(); return; }

    var gotoBtn = target.closest('[data-goto-page]');
    if (gotoBtn) {
      event.preventDefault();
      var idx = Number(gotoBtn.getAttribute('data-goto-page'));
      if (gotoBtn.closest('#indexDialog')) indexDialog.close();
      goTo(idx);
      return;
    }

    if (target.closest('[data-prev]')) { goPrev(); return; }
    if (target.closest('[data-next]')) { goNext(); return; }

    var zoomBtn = target.closest('[data-zoom-page]');
    if (zoomBtn) { openZoom(); return; }
  });

  /* ───────── keyboard ───────── */
  document.addEventListener('keydown', function (event) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (document.querySelector('dialog[open]')) return;
    var active = document.activeElement;
    if (active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName)) return;
    if (event.key === 'ArrowRight' || event.key === 'PageDown') { event.preventDefault(); goNext(); }
    else if (event.key === 'ArrowLeft' || event.key === 'PageUp') { event.preventDefault(); goPrev(); }
    else if (event.key === 'Home') { event.preventDefault(); goTo(0); }
    else if (event.key === 'End') { event.preventDefault(); goTo(total - 1); }
  });

  window.addEventListener('hashchange', function () {
    var id = window.location.hash.slice(1);
    var target = id ? document.getElementById(id) : null;
    var i = pages.indexOf(target);
    if (i >= 0) goTo(i);
  });

  /* ───────── initial page / deep link ───────── */
  var start = 0;
  if (window.location.hash) {
    var initial = document.getElementById(window.location.hash.slice(1));
    var initialIndex = pages.indexOf(initial);
    if (initialIndex >= 0) start = initialIndex;
  }
  goTo(start, { force: true });
  window.addEventListener('load', function () {
    if (window.location.hash) {
      var target = document.getElementById(window.location.hash.slice(1));
      var i = pages.indexOf(target);
      if (i >= 0 && i !== current) goTo(i);
    }
  });
})();
