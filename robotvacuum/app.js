/* ==========================================================================
   결제 전에 — 로봇청소기 비교 가이드 스크립트 (14탄)
   - 3년 유지비 계산기 (본체값 + 소모품 세트 교체 횟수 × 호환 세트 가격)
   - 스티키 최저가 바 · 읽기 진행률 · 목차 스크롤스파이
   - 후기 불만 바 차트 등장 애니메이션
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var fmt = new Intl.NumberFormat('ko-KR').format;

  function readStore(storage, key) {
    try { return storage.getItem(key); } catch (e) { return null; }
  }
  function writeStore(storage, key, value) {
    try { storage.setItem(key, value); } catch (e) { /* storage unavailable */ }
  }

  /* ------------------------------------------------------------------
     1) 3년 유지비 계산기
     ------------------------------------------------------------------ */
  var PRICE_A = 398800;      // 샤오미 H50 판매가(원, 2026-12-22 쿠팡)
  var PRICE_B = 789050;      // 로보락 Qrevo Curv 2 Flow 판매가(원, 2026-12-22 쿠팡)
  var KIT_A = 26900;         // H50/H50 Pro 호환 소모품 키트(12/22 쿠팡)
  var KIT_B = 80800;         // Qrevo Curv 2 Flow 호환 1년 세트·세제 포함(12/21 쿠팡)
  var YEARS3 = 36;           // 3년 = 36개월

  function round100(n) { return Math.round(n / 100) * 100; }
  function setRangeFill(el) {
    var min = Number(el.min), max = Number(el.max), val = Number(el.value);
    var pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
    el.style.setProperty('--fill', pct.toFixed(1) + '%');
  }

  var calcEls = {
    cycle: $('#cycle'),
    cycleOut: $('#cycleOut'),
    setOut: $('#setOut'),
    costA: $('#costA'), costB: $('#costB'),
    yearA: $('#yearA'), yearB: $('#yearB'),
    barA: $('#barA'), barB: $('#barB'),
    diffCost: $('#diffCost'), diffSub: $('#diffSub'),
    bodyA: $('#bodyA'), bodyB: $('#bodyB'),
    total3A: $('#total3A'), total3B: $('#total3B'),
    paybackLine: $('#paybackLine')
  };

  var CYCLE_KEY = 'beforeBuy.robotvacuum.cycle';

  function renderCalculator() {
    var cycleEl = calcEls.cycle;
    if (!cycleEl) return;

    var cycle = Number(cycleEl.value);
    var sets = Math.ceil(YEARS3 / cycle);
    var consA = sets * KIT_A;
    var consB = sets * KIT_B;
    var monthA = round100(consA / 36);
    var monthB = round100(consB / 36);
    var total3A = PRICE_A + consA;
    var total3B = PRICE_B + consB;
    var diffMonth = Math.abs(monthA - monthB);
    var consDiff = Math.abs(consA - consB);
    var totalDiff = Math.abs(total3A - total3B);

    if (calcEls.cycleOut) calcEls.cycleOut.textContent = cycle + '개월';
    if (calcEls.setOut) calcEls.setOut.textContent = sets + '세트';
    if (calcEls.costA) calcEls.costA.textContent = fmt(monthA);
    if (calcEls.costB) calcEls.costB.textContent = fmt(monthB);
    if (calcEls.yearA) calcEls.yearA.textContent = fmt(consA);
    if (calcEls.yearB) calcEls.yearB.textContent = fmt(consB);
    if (calcEls.bodyA) calcEls.bodyA.textContent = fmt(PRICE_A) + '원';
    if (calcEls.bodyB) calcEls.bodyB.textContent = fmt(PRICE_B) + '원';
    if (calcEls.total3A) calcEls.total3A.textContent = fmt(total3A) + '원';
    if (calcEls.total3B) calcEls.total3B.textContent = fmt(total3B) + '원';
    if (calcEls.diffCost) calcEls.diffCost.textContent = fmt(diffMonth);

    if (calcEls.diffSub) {
      if (monthA > monthB) calcEls.diffSub.textContent = '샤오미 H50이 한 달 약 ' + fmt(diffMonth) + '원 더 들어요.';
      else if (monthB > monthA) calcEls.diffSub.textContent = '로보락 Qrevo Curv 2 Flow가 한 달 약 ' + fmt(diffMonth) + '원 더 들어요.';
      else calcEls.diffSub.textContent = '두 모델의 월 환산 소모품비가 같아요.';
    }

    var maxMonth = Math.max(monthA, monthB);
    if (calcEls.barA) calcEls.barA.style.width = (maxMonth > 0 ? (monthA / maxMonth) * 100 : 0).toFixed(1) + '%';
    if (calcEls.barB) calcEls.barB.style.width = (maxMonth > 0 ? (monthB / maxMonth) * 100 : 0).toFixed(1) + '%';

    if (calcEls.paybackLine) {
      var cheaper = total3A > total3B ? '샤오미 H50' : (total3B > total3A ? '로보락 Qrevo Curv 2 Flow' : '두 모델');
      calcEls.paybackLine.textContent = '3년 소모품비는 약 ' + fmt(consDiff) + '원 차이예요. 본체값 차이 ' +
        fmt(Math.abs(PRICE_A - PRICE_B)) + '원과 합치면 3년 총비용은 ' + cheaper + '가 약 ' + fmt(totalDiff) +
        '원 더 들어요. 대신 20,000Pa·롤러 물걸레·75℃ 온수 세척·카메라 AI가 달라요.';
    }

    setRangeFill(cycleEl);

    $$('.preset[data-cycle]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(Number(btn.getAttribute('data-cycle')) === cycle));
    });
  }

  function initCalculator() {
    var cycleEl = calcEls.cycle;
    if (!cycleEl) return;

    var savedCycle = parseInt(readStore(localStorage, CYCLE_KEY), 10);
    if (Number.isFinite(savedCycle) && savedCycle >= 3 && savedCycle <= 24) {
      cycleEl.value = String(savedCycle);
    }

    cycleEl.addEventListener('input', function () {
      renderCalculator();
      writeStore(localStorage, CYCLE_KEY, cycleEl.value);
    });
    $$('.preset[data-cycle]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        cycleEl.value = btn.getAttribute('data-cycle');
        renderCalculator();
        writeStore(localStorage, CYCLE_KEY, cycleEl.value);
      });
    });

    renderCalculator();
  }

  /* ------------------------------------------------------------------
     2) 읽기 진행률 · 스티키 바 · 목차 스크롤스파이
     ------------------------------------------------------------------ */
  function initScrollUi() {
    var progressBar = $('#progressBar');
    var stickyBar = $('#stickyBar');
    var conclusion = $('#conclusion');
    var tocLinks = $$('.toc__list a');
    var tocSections = tocLinks
      .map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); })
      .filter(Boolean);
    var ticking = false;

    function update() {
      ticking = false;
      var scrollY = window.scrollY || window.pageYOffset || 0;

      if (progressBar) {
        var max = document.documentElement.scrollHeight - window.innerHeight;
        var ratio = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
        progressBar.style.width = (ratio * 100).toFixed(2) + '%';
      }

      if (stickyBar && conclusion) {
        var rect = conclusion.getBoundingClientRect();
        var shouldShow = rect.bottom < window.innerHeight * 0.55 && scrollY > 120;
        stickyBar.classList.toggle('is-visible', shouldShow);
      }

      if (tocSections.length) {
        var offset = 140;
        var activeIndex = 0;
        for (var i = 0; i < tocSections.length; i++) {
          if (tocSections[i].getBoundingClientRect().top - offset <= 0) activeIndex = i;
        }
        tocLinks.forEach(function (a, idx) {
          var isActive = idx === activeIndex;
          a.classList.toggle('is-active', isActive);
          if (isActive) a.setAttribute('aria-current', 'location');
          else a.removeAttribute('aria-current');
        });
      }
    }

    function onScroll() {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    update();
  }

  /* ------------------------------------------------------------------
     3) 후기 불만 바 차트 등장 애니메이션
     ------------------------------------------------------------------ */
  function initReviewBars() {
    var panels = $$('.rev-panel');
    if (!panels.length) return;
    if (!('IntersectionObserver' in window)) {
      panels.forEach(function (p) { p.classList.add('is-visible'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.2, rootMargin: '0px 0px -8% 0px' });
    panels.forEach(function (p) { io.observe(p); });
  }

  /* ------------------------------------------------------------------
     Init
     ------------------------------------------------------------------ */
  function init() {
    initCalculator();
    initScrollUi();
    initReviewBars();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
