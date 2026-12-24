/* ==========================================================================
   결제 전에 — 전동칫솔 비교 가이드 스크립트 (11탄)
   - 3년 총비용 계산기 (본체값 + 칫솔모 교체 횟수 × 정품 칫솔모 단가)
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
     1) 3년 총비용 계산기
     ------------------------------------------------------------------ */
  var PRICE_A = 54900;       // 필립스 HX4031/21 판매가(원, 2026-12-21 쿠팡)
  var PRICE_B = 49500;       // 오랄비 PRO 1000 블랙 판매가(원, 2026-12-21 쿠팡)
  var REFILL_A = 5475;       // 필립스 HX6014/14 4개입 21,900원 → 개당 5,475원 (12/7 로우차트)
  var REFILL_B = 5525;       // 오랄비 크로스액션 EB50-4 4개입 22,100원 → 개당 5,525원 (12/21 에누리)
  var MONTHS3 = 36;          // 3년

  var calcEls = {
    users: $('#users'),
    usersOut: $('#usersOut'),
    interval: $('#interval'),
    intervalOut: $('#intervalOut'),
    monthA: $('#monthA'), monthB: $('#monthB'),
    costA: $('#costA'), costB: $('#costB'),
    refillA: $('#refillA'), refillB: $('#refillB'),
    barA: $('#barA'), barB: $('#barB'),
    diffCost: $('#diffCost'), diffSub: $('#diffSub'),
    bodyDiff: $('#bodyDiff'), refillDiff: $('#refillDiff'), totalDiff: $('#totalDiff'),
    paybackLine: $('#paybackLine'), yearLine: $('#yearLine')
  };

  var USERS_KEY = 'beforeBuy.toothbrush.users';
  var INTERVAL_KEY = 'beforeBuy.toothbrush.interval';

  function renderCalculator() {
    var usersEl = calcEls.users;
    var intervalEl = calcEls.interval;
    if (!usersEl || !intervalEl) return;

    var users = Number(usersEl.value);
    var interval = Number(intervalEl.value);
    var refillCount = Math.floor(MONTHS3 / interval) * users;

    var refillA = refillCount * REFILL_A;
    var refillB = refillCount * REFILL_B;
    var costA = PRICE_A + refillA;
    var costB = PRICE_B + refillB;
    var diff = Math.abs(costA - costB);
    var monthA = Math.round(REFILL_A / interval);
    var monthB = Math.round(REFILL_B / interval);
    var bodyDiff = PRICE_A - PRICE_B;
    var refillDiff = refillB - refillA;

    if (calcEls.usersOut) calcEls.usersOut.textContent = users + '명';
    if (calcEls.intervalOut) calcEls.intervalOut.textContent = interval + '개월';
    if (calcEls.monthA) calcEls.monthA.textContent = '월 ' + fmt(monthA) + '원';
    if (calcEls.monthB) calcEls.monthB.textContent = '월 ' + fmt(monthB) + '원';
    if (calcEls.costA) calcEls.costA.textContent = fmt(costA);
    if (calcEls.costB) calcEls.costB.textContent = fmt(costB);
    if (calcEls.refillA) calcEls.refillA.textContent = fmt(refillA);
    if (calcEls.refillB) calcEls.refillB.textContent = fmt(refillB);
    if (calcEls.bodyDiff) calcEls.bodyDiff.textContent = fmt(bodyDiff) + '원';
    if (calcEls.refillDiff) calcEls.refillDiff.textContent = fmt(Math.abs(refillDiff)) + '원';
    if (calcEls.totalDiff) calcEls.totalDiff.textContent = fmt(diff) + '원';
    if (calcEls.diffCost) calcEls.diffCost.textContent = fmt(diff);

    if (calcEls.diffSub) {
      if (costA > costB) calcEls.diffSub.textContent = '필립스 HX4031/21이 3년 동안 약 ' + fmt(diff) + '원 더 들어요.';
      else if (costB > costA) calcEls.diffSub.textContent = '오랄비 PRO 1000이 3년 동안 약 ' + fmt(diff) + '원 더 들어요.';
      else calcEls.diffSub.textContent = '두 모델의 3년 총비용이 같아요.';
    }

    var maxCost = Math.max(costA, costB);
    if (calcEls.barA) calcEls.barA.style.width = (maxCost > 0 ? (costA / maxCost) * 100 : 0).toFixed(1) + '%';
    if (calcEls.barB) calcEls.barB.style.width = (maxCost > 0 ? (costB / maxCost) * 100 : 0).toFixed(1) + '%';

    if (calcEls.paybackLine) {
      calcEls.paybackLine.textContent = '본체값 차이 ' + fmt(bodyDiff) + '원과 3년 칫솔모값 차이 ' + fmt(Math.abs(refillDiff)) +
        '원을 합치면 3년 총비용 차이는 ' + fmt(diff) + '원뿐이에요. 두 모델은 사실상 같은 값이고, 음파식 vs 회전식·강도 3단계·소리·배터리에서 갈려요.';
    }

    if (calcEls.yearLine) {
      calcEls.yearLine.textContent = '1인 기준 1년 칫솔모값은 필립스 약 ' + fmt(REFILL_A * 4) + '원(HX6014 4개입), 오랄비 약 ' +
        fmt(REFILL_B * 4) + '원(크로스액션 EB50 4개입)이에요. 오랄비 iO 라인은 iO 전용 리필 4개입 37,100원(개당 9,275원)이라 3년이면 약 11만 원 더 들어요.';
    }

    $$('.preset[data-users]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(Number(btn.getAttribute('data-users')) === users));
    });
    $$('.preset[data-interval]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(Number(btn.getAttribute('data-interval')) === interval));
    });
  }

  function initCalculator() {
    var usersEl = calcEls.users;
    var intervalEl = calcEls.interval;
    if (!usersEl || !intervalEl) return;

    var savedUsers = parseInt(readStore(localStorage, USERS_KEY), 10);
    if (Number.isFinite(savedUsers) && savedUsers >= 1 && savedUsers <= 3) {
      usersEl.value = String(savedUsers);
    }
    var savedInterval = parseInt(readStore(localStorage, INTERVAL_KEY), 10);
    if (Number.isFinite(savedInterval) && savedInterval >= 1 && savedInterval <= 6) {
      intervalEl.value = String(savedInterval);
    }

    usersEl.addEventListener('input', function () {
      renderCalculator();
      writeStore(localStorage, USERS_KEY, usersEl.value);
    });
    intervalEl.addEventListener('input', function () {
      renderCalculator();
      writeStore(localStorage, INTERVAL_KEY, intervalEl.value);
    });
    $$('.preset[data-users]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        usersEl.value = btn.getAttribute('data-users');
        renderCalculator();
        writeStore(localStorage, USERS_KEY, usersEl.value);
      });
    });
    $$('.preset[data-interval]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        intervalEl.value = btn.getAttribute('data-interval');
        renderCalculator();
        writeStore(localStorage, INTERVAL_KEY, intervalEl.value);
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
