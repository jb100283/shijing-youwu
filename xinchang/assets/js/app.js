/* 蒋波305首诗经新唱 · 空间视觉电子画册
   A small, dependency-free page-turn viewer: keyboard, touch, index, zoom and copyable palette. */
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
  var zoomDialog = $('#zoomDialog');
  var zoomImg = $('#zoomImg');
  var zoomTitle = $('#zoomTitle');
  var zoomCaption = $('#zoomCaption');
  var toast = $('#toast');
  var live = $('#liveRegion');
  var toastTimer = null;

  function pad(n) { return n < 10 ? '0' + n : String(n); }
  function escapeAttr(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function setLive(message) { if (live) live.textContent = message; }

  /* ───────── build dots + index from the pages themselves ───────── */
  var dots = pages.map(function (p, i) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'page-dot';
    b.setAttribute('data-goto-page', String(i));
    b.setAttribute('aria-label', '第 ' + (i + 1) + ' 页：' + (p.dataset.title || '') + (p.dataset.sub ? '，' + p.dataset.sub : ''));
    dotsWrap.appendChild(b);
    return b;
  });

  var indexList = $('#indexList');
  indexList.innerHTML = pages.map(function (p, i) {
    return [
      '<li>',
        '<button class="index-link" type="button" data-goto-page="' + i + '">',
          '<span class="index-link__no">' + pad(i + 1) + '</span>',
          '<span><span class="index-link__title">' + escapeAttr(p.dataset.title || '') + '</span>',
          '<span class="index-link__sub">' + escapeAttr(p.dataset.sub || '') + ' · ' + escapeAttr(p.dataset.kicker || '') + '</span></span>',
        '</button>',
      '</li>'
    ].join('');
  }).join('');
  var indexLinks = $$('.index-link', indexList);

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
      if (active) {
        p.removeAttribute('aria-hidden');
        if (options.resetScroll !== false) p.scrollTop = 0;
      } else {
        p.setAttribute('aria-hidden', 'true');
      }
    });
    dots.forEach(function (dot, i) {
      if (i === current) dot.setAttribute('aria-current', 'page');
      else dot.removeAttribute('aria-current');
    });
    indexLinks.forEach(function (link, i) {
      if (i === current) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });

    if (currentLabel) currentLabel.textContent = pad(current + 1);
    if (progressBar) progressBar.style.width = ((current + 1) / total * 100).toFixed(4) + '%';
    if (prevBtn) prevBtn.disabled = current === 0;
    if (nextBtn) nextBtn.disabled = current === total - 1;

    var page = pages[current];
    var title = page.dataset.title || '';
    var sub = page.dataset.sub || '';
    document.title = (current === 0 ? '蒋波305首诗经新唱｜空间视觉电子画册' : title + '｜蒋波305首诗经新唱 · 电子画册');
    try {
      if (window.history && window.history.replaceState) window.history.replaceState(null, '', '#' + page.id);
    } catch (e) { /* file:// or restricted history: hash updates are optional */ }
    setLive('第 ' + (current + 1) + ' 页，共 ' + total + ' 页：' + title + (sub ? '，' + sub : ''));
  }

  function goPrev() { if (current > 0) goTo(current - 1); }
  function goNext() { if (current < total - 1) goTo(current + 1); }

  /* ───────── toast + clipboard ───────── */
  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { toast.classList.remove('is-visible'); }, 2300);
  }
  function fallbackCopy(text) {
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
    return ok;
  }
  function copyText(text, label) {
    function report(ok) {
      var message = ok ? '已复制 ' + label + ' ' + text : '复制没成功，请手动选中色值';
      showToast(message);
      setLive(message);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { report(true); }).catch(function () { report(fallbackCopy(text)); });
    } else {
      report(fallbackCopy(text));
    }
  }

  /* ───────── dialogs ───────── */
  $$('dialog').forEach(function (dialog) {
    dialog.addEventListener('click', function (event) {
      if (event.target === dialog) dialog.close();
    });
  });

  function openIndex() {
    if (!indexDialog) return;
    if (!indexDialog.open) indexDialog.showModal();
  }
  function openZoom(trigger) {
    if (!zoomDialog) return;
    zoomImg.src = trigger.getAttribute('data-zoom-src') || '';
    zoomImg.alt = trigger.getAttribute('data-zoom-alt') || '';
    zoomTitle.textContent = trigger.getAttribute('data-zoom-title') || '';
    zoomCaption.textContent = trigger.getAttribute('data-zoom-caption') || '';
    zoomDialog.showModal();
  }

  /* ───────── events ───────── */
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

    var nextBtnClick = target.closest('[data-next-page]');
    if (nextBtnClick) { goNext(); return; }

    if (target.closest('[data-prev]')) { goPrev(); return; }
    if (target.closest('[data-next]')) { goNext(); return; }

    var zoomTrigger = target.closest('[data-zoom-src]');
    if (zoomTrigger) { openZoom(zoomTrigger); return; }

    var swatch = target.closest('[data-copy-hex]');
    if (swatch) {
      copyText(swatch.getAttribute('data-copy-hex'), swatch.querySelector('.swatch__name') ? swatch.querySelector('.swatch__name').textContent : '色值');
      return;
    }
  });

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

  // Touch / pen swipe: ignore drags that begin on interactive controls and mostly-vertical gestures.
  var swipeStart = null;
  if (book) {
    book.addEventListener('pointerdown', function (event) {
      if (event.pointerType === 'mouse') return;
      if (event.target.closest('button, a, input, textarea, select, kbd')) return;
      swipeStart = { x: event.clientX, y: event.clientY, id: event.pointerId, t: Date.now() };
    });
    book.addEventListener('pointerup', function (event) {
      if (!swipeStart || event.pointerId !== swipeStart.id) return;
      var dx = event.clientX - swipeStart.x;
      var dy = event.clientY - swipeStart.y;
      var elapsed = Date.now() - swipeStart.t;
      swipeStart = null;
      if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.35 && elapsed < 800) {
        if (dx < 0) goNext(); else goPrev();
      }
    });
    book.addEventListener('pointercancel', function () { swipeStart = null; });
  }

  window.addEventListener('hashchange', function () {
    var id = window.location.hash.slice(1);
    var target = id ? document.getElementById(id) : null;
    var i = pages.indexOf(target);
    if (i >= 0) goTo(i);
  });

  /* ───────── initial page (supports deep links such as #page-palette) ───────── */
  var start = 0;
  if (window.location.hash) {
    var initial = document.getElementById(window.location.hash.slice(1));
    var initialIndex = pages.indexOf(initial);
    if (initialIndex >= 0) start = initialIndex;
  }
  goTo(start, { force: true });

  /* re-sync if the initial hash was set by the browser after load */
  window.addEventListener('load', function () {
    if (window.location.hash) {
      var loadTarget = document.getElementById(window.location.hash.slice(1));
      var loadIndex = pages.indexOf(loadTarget);
      if (loadIndex >= 0 && loadIndex !== current) goTo(loadIndex);
    }
  });
})();
