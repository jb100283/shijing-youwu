/* 诗经有物 · 月下展柜
   B direction: a scroll-driven night gallery, a quiet collection drawer,
   and a moonlit fortune-slip draw with C's luck. */
(function () {
  'use strict';

  var DATA = window.SHOP_DATA || {};
  var list = (Array.isArray(DATA.products) ? DATA.products : []).slice().sort(function (a, b) {
    return Number(a.id) - Number(b.id);
  });
  var byId = {};
  list.forEach(function (p) { byId[p.id] = p; });
  var CASE_KEY = 'shijing-case-v1';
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
  function hexToRgba(hex, alpha) {
    var h = String(hex || '#D5AE6F').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    if (isNaN(n)) return 'rgba(213,174,111,' + alpha + ')';
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + alpha + ')';
  }

  /* ───────── 展柜（收藏）状态 ───────── */
  var cases = loadCases();
  function loadCases() {
    var ids = [];
    try {
      var raw = window.localStorage.getItem(CASE_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) ids = parsed;
    } catch (e) { /* localStorage may be unavailable on file:// in some browsers */ }
    var set = new Set();
    ids.forEach(function (id) { if (byId[id]) set.add(id); });
    return set;
  }
  function saveCases() {
    try { window.localStorage.setItem(CASE_KEY, JSON.stringify(Array.from(cases))); } catch (e) {}
  }
  function caseList() { return list.filter(function (p) { return cases.has(p.id); }); }
  function caseTotal() { return caseList().reduce(function (sum, p) { return sum + p.price; }, 0); }

  function updateCaseUI() {
    $$('[data-toggle-case]').forEach(function (btn) {
      var id = btn.getAttribute('data-toggle-case');
      if (!byId[id]) return;
      var on = cases.has(id);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      var label = $('.js-case-label', btn);
      if (label) label.textContent = on ? '已入柜' : '收藏';
      var use = $('use', btn);
      if (use) use.setAttribute('href', on ? '#i-check' : '#i-plus');
    });
    $$('[data-case-count]').forEach(function (el) {
      el.textContent = String(cases.size);
      el.classList.toggle('has-items', cases.size > 0);
    });
    $$('[data-open-case]').forEach(function (btn) {
      if (btn.classList.contains('case-btn')) btn.setAttribute('aria-label', '打开我的展柜，当前 ' + cases.size + ' 件');
    });
  }

  function showToast(message) {
    var el = $('#toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('is-visible');
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(function () { el.classList.remove('is-visible'); }, 2400);
  }

  function toggleCase(id) {
    if (!byId[id]) return;
    if (cases.has(id)) {
      cases.delete(id);
      showToast('已从展柜收起「' + byId[id].title + '」');
    } else {
      cases.add(id);
      showToast('已收入展柜：「' + byId[id].title + '」');
    }
    saveCases();
    updateCaseUI();
    if (caseDialog.open) renderCase();
  }
  function removeCase(id) {
    if (!cases.has(id)) return;
    cases.delete(id);
    saveCases();
    updateCaseUI();
    renderCase();
    showToast('已从展柜收起「' + byId[id].title + '」');
  }

  /* ───────── 十个展厅 ───────── */
  var exhibitList = $('#exhibitList');
  var railList = $('#railList');
  var exhibits = [];
  var currentExhibit = '01';

  function renderExhibits() {
    if (!exhibitList) return;
    exhibitList.innerHTML = list.map(function (p, idx) {
      var on = cases.has(p.id);
      var flipped = idx % 2 === 1;
      var firstSpec = (p.specs && p.specs[0]) ? (p.specs[0][0] + ' ' + p.specs[0][1]) : p.category;
      return [
        '<article class="exhibit' + (flipped ? ' exhibit--flipped' : '') + '" id="exhibit-' + p.id + '" data-exhibit="' + p.id + '" aria-labelledby="ex-title-' + p.id + '" style="--glow:' + hexToRgba(p.accent, .26) + ';--accent-col:' + escapeHtml(p.accent) + ';">',
          '<span class="exhibit__ghost" aria-hidden="true">' + p.id + '</span>',
          '<div class="container exhibit__inner">',
            '<div class="exhibit__copy" data-reveal>',
              '<div class="exhibit__eyebrow"><span class="exhibit__no">N°' + p.id + '</span><span>' + escapeHtml(p.role) + ' · ' + escapeHtml(p.source) + '</span></div>',
              '<h2 id="ex-title-' + p.id + '">' + escapeHtml(p.title) + '</h2>',
              '<p class="exhibit__kind">' + escapeHtml(p.kind) + '</p>',
              '<blockquote class="exhibit__quote">「' + escapeHtml(p.quote) + '」<cite>《' + escapeHtml(p.source) + '》</cite></blockquote>',
              '<p class="exhibit__hook">' + escapeHtml(p.hook) + '</p>',
              '<p class="exhibit__desc">' + escapeHtml(p.desc) + '</p>',
              '<p class="exhibit__price"><span>参考售价 / 概念价</span><strong>¥' + p.price + '</strong></p>',
              '<div class="exhibit__actions">',
                '<button class="btn-gold" type="button" data-open-detail="' + p.id + '" aria-haspopup="dialog">走近看看 ' + icon('arrow') + '</button>',
                '<button class="collect-btn" type="button" data-toggle-case="' + p.id + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + icon(on ? 'check' : 'plus') + '<span class="js-case-label">' + (on ? '已入柜' : '收藏') + '</span></button>',
              '</div>',
            '</div>',
            '<div class="exhibit__stage" data-reveal>',
              '<div class="exhibit__frame"><img src="' + poster(p) + '" alt="' + escapeHtml(p.alt) + '" width="1440" height="1080" loading="' + (idx < 2 ? 'eager' : 'lazy') + '" decoding="async"></div>',
              '<div class="exhibit__plaque"><span>馆藏 N°' + p.id + ' / ' + escapeHtml(p.role) + '</span><span>' + escapeHtml(p.category) + ' · ' + escapeHtml(firstSpec) + '</span></div>',
            '</div>',
          '</div>',
        '</article>'
      ].join('');
    }).join('');
    exhibits = $$('.exhibit', exhibitList);
    updateCaseUI();
    initReveal();
    updateScrollState();
  }

  function renderRail() {
    if (!railList) return;
    railList.innerHTML = list.map(function (p) {
      return '<button class="rail__dot" type="button" data-goto="' + p.id + '" aria-label="前往展品 N°' + p.id + ' ' + escapeHtml(p.title + ' ' + p.kind) + '">' + p.id + '</button>';
    }).join('');
  }

  function setActiveExhibit(id) {
    if (!id || !byId[id]) return;
    currentExhibit = id;
    $$('.exhibit').forEach(function (el) {
      el.classList.toggle('is-active', el.getAttribute('data-exhibit') === id);
    });
    $$('.rail__dot').forEach(function (btn) {
      var active = btn.getAttribute('data-goto') === id;
      btn.classList.toggle('is-active', active);
      if (active) btn.setAttribute('aria-current', 'step'); else btn.removeAttribute('aria-current');
    });
    var counter = $('[data-rail-current]');
    if (counter) counter.textContent = id;
  }

  /* ───────── 滚动：进度、导轨显示、当前展品 ───────── */
  var progressBar = $('#progressBar');
  var rail = $('#rail');
  var ticking = false;

  function updateScrollState() {
    var maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    var pct = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
    if (progressBar) progressBar.style.width = (pct * 100).toFixed(2) + '%';

    var gallery = $('#gallery');
    if (gallery && rail) {
      var gr = gallery.getBoundingClientRect();
      var inGallery = gr.top < window.innerHeight * 0.45 && gr.bottom > window.innerHeight * 0.25;
      rail.classList.toggle('is-visible', inGallery);
    }

    if (exhibits.length) {
      var mid = window.innerHeight * 0.46;
      var next = currentExhibit;
      for (var i = 0; i < exhibits.length; i++) {
        var r = exhibits[i].getBoundingClientRect();
        if (r.top <= mid && r.bottom > mid) { next = exhibits[i].getAttribute('data-exhibit'); break; }
      }
      if (next !== currentExhibit) setActiveExhibit(next);
    }
  }
  function requestScrollUpdate() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () { updateScrollState(); ticking = false; });
  }
  window.addEventListener('scroll', requestScrollUpdate, { passive: true });
  window.addEventListener('resize', requestScrollUpdate);

  function scrollToExhibit(id) {
    var el = document.getElementById('exhibit-' + id);
    if (!el) return;
    setActiveExhibit(id);
    el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  }

  /* ───────── 原生 dialog：展品抽屉 / 我的展柜 / 月下签 ───────── */
  var detailDialog = $('#detailDialog');
  var detailContent = $('#detailContent');
  var caseDialog = $('#caseDialog');
  var caseContent = $('#caseContent');
  var slipDialog = $('#slipDialog');
  var slipContent = $('#slipContent');
  var slipTimer = null;
  var slipCycle = null;
  var currentSlipId = null;
  var pageReturnFocus = null;
  var switchingDialogs = false;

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
      if (dialog === slipDialog) clearSlipTimers();
      if (switchingDialogs) { syncLock(); return; }
      if (!anyDialogOpen() && pageReturnFocus && pageReturnFocus.isConnected) {
        var target = pageReturnFocus;
        pageReturnFocus = null;
        target.focus({ preventScroll: true });
      }
      syncLock();
    });
  });

  function renderDetail(p) {
    if (!detailContent) return;
    var on = cases.has(p.id);
    var specs = (p.specs || []).map(function (row) {
      return '<div><dt>' + escapeHtml(row[0]) + '</dt><dd>' + escapeHtml(row[1]) + '</dd></div>';
    }).join('');
    detailContent.innerHTML = [
      '<button class="drawer__close" type="button" data-close-dialog aria-label="收起展柜">' + icon('close') + '</button>',
      '<div class="detail__layout" style="--glow:' + hexToRgba(p.accent, .34) + ';">',
        '<div class="detail__visual"><img src="' + poster(p) + '" alt="' + escapeHtml(p.alt) + '" width="1440" height="1080"></div>',
        '<div class="detail__copy">',
          '<p class="detail__eyebrow">馆藏 N°' + p.id + ' · ' + escapeHtml(p.role) + ' / ' + escapeHtml(p.source) + '</p>',
          '<h2 id="detailTitle">' + escapeHtml(p.title) + '</h2>',
          '<p class="detail__kind">' + escapeHtml(p.kind) + '</p>',
          '<blockquote class="detail__quote">「' + escapeHtml(p.quote) + '」</blockquote>',
          '<p class="detail__desc">' + escapeHtml(p.desc) + '</p>',
          '<dl class="detail__specs">' + specs + '</dl>',
          '<div class="detail__note"><span>策展手记</span>' + escapeHtml(p.beat) + '</div>',
          '<div class="detail__foot">',
            '<div class="detail__price">参考价 <strong>¥' + p.price + '</strong></div>',
            '<button class="btn-gold" type="button" data-toggle-case="' + p.id + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + icon(on ? 'check' : 'plus') + '<span class="js-case-label">' + (on ? '已入柜' : '收藏') + '</span></button>',
            '<button class="collect-btn" type="button" data-close-dialog>返回夜展</button>',
          '</div>',
        '</div>',
      '</div>'
    ].join('');
    updateCaseUI();
  }

  function openDetail(id) {
    if (!byId[id] || !detailDialog) return;
    renderDetail(byId[id]);
    showDialog(detailDialog);
  }

  /* ───────── 月下签：随机抽签 ───────── */
  function clearSlipTimers() {
    if (slipTimer) { window.clearTimeout(slipTimer); slipTimer = null; }
    if (slipCycle) { window.clearInterval(slipCycle); slipCycle = null; }
  }

  function pickFromList(excludeId) {
    var pool = list.filter(function (p) { return p.id !== excludeId; });
    if (!pool.length) pool = list;
    var value = 0;
    if (window.crypto && window.crypto.getRandomValues) {
      var arr = new Uint32Array(1);
      window.crypto.getRandomValues(arr);
      value = arr[0] % pool.length;
    } else {
      value = Math.floor(Math.random() * pool.length);
    }
    return pool[value];
  }

  function renderSlipLoading() {
    slipContent.innerHTML = [
      '<div class="slip-loading">',
        '<span class="slip-loading__mark" aria-hidden="true">签</span>',
        '<p class="slip-loading__kicker">DRAWING THE NIGHT SLIP</p>',
        '<h2 class="slip-loading__title">今夜，<br>哪一句诗替你说话？</h2>',
        '<p class="slip-loading__shuffle" id="slipShuffle">月光翻签中</p>',
        '<p class="slip-loading__hint">月 光 正 在 翻 签</p>',
        '<div class="slip-dots" aria-hidden="true"><i></i><i></i><i></i></div>',
      '</div>'
    ].join('');
  }

  function renderSlip(p) {
    var on = cases.has(p.id);
    var fortune = String(p.fortune || '宜：慢慢看，慢慢选').replace(/^宜[：:]\s*/, '');
    slipContent.innerHTML = [
      '<div class="slip-layout" style="--glow:' + hexToRgba(p.accent, .36) + ';">',
        '<div class="slip-visual">',
          '<img src="' + poster(p) + '" alt="' + escapeHtml(p.alt) + '" width="1440" height="1080">',
          '<span class="slip-badge">月下签 · DRAWN TONIGHT</span>',
          '<span class="slip-visual__num" aria-hidden="true">' + p.id + '</span>',
        '</div>',
        '<div class="slip-copy">',
          '<p class="slip-kicker">THE MOON DREW THIS FOR YOU</p>',
          '<p class="slip-role">N°' + p.id + ' · ' + escapeHtml(p.role) + ' / ' + escapeHtml(p.source) + '</p>',
          '<h2 id="slipTitle" tabindex="-1">' + escapeHtml(p.title) + '</h2>',
          '<p class="slip-kind">' + escapeHtml(p.kind) + '</p>',
          '<blockquote class="slip-quote">「' + escapeHtml(p.quote) + '」</blockquote>',
          '<p class="slip-hook">' + escapeHtml(p.hook) + '</p>',
          '<p class="slip-fortune"><span>今夜宜</span>' + escapeHtml(fortune) + '</p>',
          '<div class="slip-price"><span>参考价</span><strong>¥' + p.price + '</strong></div>',
          '<div class="slip-actions">',
            '<button class="btn-gold" type="button" data-slip-again>再抽一支 ' + icon('spark') + '</button>',
            '<button class="btn-text" type="button" data-open-detail="' + p.id + '">走近看看 ' + icon('arrow') + '</button>',
            '<button class="collect-btn" type="button" data-toggle-case="' + p.id + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + icon(on ? 'check' : 'plus') + '<span class="js-case-label">' + (on ? '已入柜' : '收藏') + '</span></button>',
          '</div>',
          '<p class="slip-fine">月下签只是一句今晚的诗，不预知明天。</p>',
        '</div>',
      '</div>'
    ].join('');
    updateCaseUI();
  }

  function showSlip(p) {
    clearSlipTimers();
    currentSlipId = p.id;
    renderSlip(p);
    var title = $('#slipTitle');
    if (title) title.focus({ preventScroll: true });
  }

  function openSlip() {
    if (!slipDialog || !slipContent) return;
    clearSlipTimers();
    var picked = pickFromList(currentSlipId);
    if (!slipDialog.open) {
      slipContent.innerHTML = '';
      showDialog(slipDialog);
    }
    if (reduceMotion) { showSlip(picked); return; }
    renderSlipLoading();
    var labels = list.map(function (p) { return p.title + ' · ' + p.role; });
    var index = Math.floor(Math.random() * labels.length);
    var shuffleEl = $('#slipShuffle');
    if (shuffleEl) shuffleEl.textContent = labels[index];
    slipCycle = window.setInterval(function () {
      var el = $('#slipShuffle');
      if (!el) return;
      index = (index + 1 + Math.floor(Math.random() * 3)) % labels.length;
      el.textContent = labels[index];
    }, 95);
    slipTimer = window.setTimeout(function () { showSlip(picked); }, 760);
  }

  function renderCase() {
    if (!caseContent) return;
    var picked = caseList();
    var body;
    if (!picked.length) {
      body = [
        '<div class="case-empty">',
          '<span class="case-empty__num" aria-hidden="true">0</span>',
          '<p>展柜还是空的。<br>先靠近一件展品，按「收藏」留住它。</p>',
          '<button class="btn-gold" type="button" data-open-slip>抽一支今日诗签 ' + icon('spark') + '</button>',
        '</div>',
        '<p class="case-note">你的展柜只保存在本机浏览器里；本展为概念提案，不提供付款。</p>'
      ].join('');
    } else {
      var rows = picked.map(function (p) {
        return [
          '<div class="case-item">',
            '<div class="case-item__thumb"><img src="' + poster(p) + '" alt="" width="1440" height="1080" loading="lazy"></div>',
            '<div><div class="case-item__name">' + escapeHtml(p.title) + '</div><div class="case-item__meta">N°' + p.id + ' · ' + escapeHtml(p.role) + ' / ' + escapeHtml(p.kind) + '</div><div class="case-item__price">¥' + p.price + '</div></div>',
            '<button class="case-remove" type="button" data-remove-case="' + p.id + '" aria-label="从展柜移出 ' + escapeHtml(p.title) + '">移出</button>',
          '</div>'
        ].join('');
      }).join('');
      body = [
        '<div class="case-list">' + rows + '</div>',
        '<div class="case-total">共 ' + picked.length + ' 件 · 概念合计 <strong>¥' + caseTotal() + '</strong></div>',
        '<div class="case-actions">',
          '<button class="btn-gold" type="button" data-copy-case>复制清单 ' + icon('copy') + '</button>',
          '<button class="btn-text" type="button" data-open-slip>再抽一支今日诗签 ' + icon('spark') + '</button>',
          '<button class="btn-text" type="button" data-close-dialog>回到夜展</button>',
        '</div>',
        '<p class="case-note">参考价为建议零售价，仅作概念展示；展柜只保存在本机浏览器里。</p>'
      ].join('');
    }
    caseContent.innerHTML = [
      '<button class="drawer__close" type="button" data-close-dialog aria-label="关闭我的展柜">' + icon('close') + '</button>',
      '<div class="case-inner">',
        '<p class="case__kicker">YOUR NIGHT CASE / 本机收藏</p>',
        '<h2 id="caseTitle">我的展柜</h2>',
        '<p class="case__sub">' + (picked.length ? '这些是今夜想带回日常的藏品。' : '还没有收藏也没关系，先抽一支今日诗签。') + '</p>',
        body,
      '</div>'
    ].join('');
  }

  function openCase() {
    renderCase();
    showDialog(caseDialog);
  }

  function copyCase() {
    var picked = caseList();
    var text = ['我的月下展柜（概念清单）'];
    picked.forEach(function (p) { text.push('N°' + p.id + ' ' + p.title + ' · ' + p.kind + '  ¥' + p.price); });
    text.push('概念合计：¥' + caseTotal());
    text.push('— 诗经有物 / 叁零伍 STUDIO · 概念提案，不提供付款');
    var message = text.join('\n');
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
      showToast(ok ? '展柜清单已复制' : '复制没成功，请手动复制');
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(message).then(function () { showToast('展柜清单已复制'); }).catch(fallback);
    } else fallback();
  }

  /* ───────── events ───────── */
  document.addEventListener('click', function (event) {
    if (!(event.target instanceof Element)) return;
    var target = event.target;

    var closeBtn = target.closest('[data-close-dialog]');
    if (closeBtn) { var dlg = closeBtn.closest('dialog'); if (dlg) dlg.close(); return; }

    var openSlipBtn = target.closest('[data-open-slip]');
    if (openSlipBtn) { openSlip(); return; }

    var slipAgainBtn = target.closest('[data-slip-again]');
    if (slipAgainBtn) { openSlip(); return; }

    var openCaseBtn = target.closest('[data-open-case]');
    if (openCaseBtn) { openCase(); return; }

    var toggleBtn = target.closest('[data-toggle-case]');
    if (toggleBtn) { toggleCase(toggleBtn.getAttribute('data-toggle-case')); return; }

    var removeBtn = target.closest('[data-remove-case]');
    if (removeBtn) { removeCase(removeBtn.getAttribute('data-remove-case')); return; }

    var copyBtn = target.closest('[data-copy-case]');
    if (copyBtn) { copyCase(); return; }

    var detailBtn = target.closest('[data-open-detail]');
    if (detailBtn) { openDetail(detailBtn.getAttribute('data-open-detail')); return; }

    var gotoBtn = target.closest('[data-goto]');
    if (gotoBtn) { scrollToExhibit(gotoBtn.getAttribute('data-goto')); return; }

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
    }, { threshold: 0.08, rootMargin: '0px 0px -4% 0px' });
    items.forEach(function (el) { if (!el.classList.contains('is-visible')) observer.observe(el); });
  }

  /* ───────── boot ───────── */
  renderRail();
  renderExhibits();
  updateCaseUI();
  setActiveExhibit('01');
  updateScrollState();
})();
