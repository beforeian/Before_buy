/* ==========================================================================
   결제 전에 — 온도조절 전기포트 비교 가이드 스크립트 (15탄)
   - 3년 총비용 계산기 (하루 끓이는 물 양·본체값, 한전 주택용 저압 누진)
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
  var W_A = 1000;            // 다룸 멜로우 표기 소비전력 1,000W
  var W_B = 800;             // 보아르 아가맘마 표기 소비전력 800W
  var PRICE_A = 42210;       // 다룸 멜로우 퓨어 화이트 판매가(원, 2026-12-22 쿠팡)
  var PRICE_B = 69000;       // 보아르 아가맘마 판매가(원, 2026-12-22 쿠팡)
  var KWH_PER_L = 0.1163;    // 물 1L를 20℃→100℃로 올리는 이론 열량 0.093kWh ÷ 효율 0.8
  var DAYS = 30;             // 한 달 30일 기준

  // 한전 주택용 저압 요금표 (부가세·전력기금 제외)
  function electricityBill(kwh) {
    var cost;
    if (kwh <= 200) cost = 910;
    else if (kwh <= 400) cost = 1600;
    else cost = 7300;

    var prev = 0;
    var tiers = [[200, 120.0], [400, 214.6], [Infinity, 307.3]];
    for (var i = 0; i < tiers.length; i++) {
      var limit = tiers[i][0];
      var rate = tiers[i][1];
      var upper = Math.min(kwh, limit);
      if (upper > prev) {
        cost += (upper - prev) * rate;
        prev = upper;
      }
      if (kwh <= limit) break;
    }
    return cost;
  }

  function round100(n) { return Math.round(n / 100) * 100; }
  function setRangeFill(el) {
    var min = Number(el.min), max = Number(el.max), val = Number(el.value);
    var pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
    el.style.setProperty('--fill', pct.toFixed(1) + '%');
  }

  var calcEls = {
    liters: $('#liters'),
    litersOut: $('#litersOut'),
    baseline: $('#baseline'),
    baselineOut: $('#baselineOut'),
    baselineView: $('#baselineView'),
    wattA: $('#wattA'), wattB: $('#wattB'),
    costA: $('#costA'), costB: $('#costB'),
    kwhA: $('#kwhA'), kwhB: $('#kwhB'),
    yearA: $('#yearA'), yearB: $('#yearB'),
    barA: $('#barA'), barB: $('#barB'),
    diffCost: $('#diffCost'), diffSub: $('#diffSub'),
    bodyA: $('#bodyA'), bodyB: $('#bodyB'),
    total3A: $('#total3A'), total3B: $('#total3B'),
    paybackLine: $('#paybackLine'), yearLine: $('#yearLine')
  };

  var LITER_KEY = 'beforeBuy.kettle.liters';
  var BASE_KEY = 'beforeBuy.kettle.baseline';

  function renderCalculator() {
    var litersEl = calcEls.liters;
    var baselineEl = calcEls.baseline;
    if (!litersEl || !baselineEl) return;

    var liters = Number(litersEl.value);
    var baseline = Number(baselineEl.value);

    var kwhDay = liters * KWH_PER_L;
    var kwhMonth = kwhDay * DAYS;
    var baseBill = electricityBill(baseline);
    var add = electricityBill(baseline + kwhMonth) - baseBill;   // 원/월
    var cost3 = round100(add * 36);
    var year = round100(add * 12);
    var total3A = Math.round(PRICE_A + add * 36);
    var total3B = Math.round(PRICE_B + add * 36);
    var totalDiff = Math.abs(total3B - total3A);

    if (calcEls.litersOut) calcEls.litersOut.textContent = liters + 'L';
    if (calcEls.baselineOut) calcEls.baselineOut.textContent = fmt(baseline) + 'kWh';
    if (calcEls.baselineView) calcEls.baselineView.textContent = fmt(baseline) + 'kWh';
    if (calcEls.wattA) calcEls.wattA.textContent = fmt(W_A) + 'W';
    if (calcEls.wattB) calcEls.wattB.textContent = fmt(W_B) + 'W';

    if (calcEls.costA) calcEls.costA.textContent = fmt(cost3);
    if (calcEls.costB) calcEls.costB.textContent = fmt(cost3);
    if (calcEls.kwhA) calcEls.kwhA.textContent = kwhMonth.toFixed(1);
    if (calcEls.kwhB) calcEls.kwhB.textContent = kwhMonth.toFixed(1);
    if (calcEls.yearA) calcEls.yearA.textContent = fmt(year);
    if (calcEls.yearB) calcEls.yearB.textContent = fmt(year);
    if (calcEls.bodyA) calcEls.bodyA.textContent = fmt(PRICE_A) + '원';
    if (calcEls.bodyB) calcEls.bodyB.textContent = fmt(PRICE_B) + '원';
    if (calcEls.total3A) calcEls.total3A.textContent = fmt(total3A) + '원';
    if (calcEls.total3B) calcEls.total3B.textContent = fmt(total3B) + '원';
    if (calcEls.diffCost) calcEls.diffCost.textContent = '0';

    if (calcEls.diffSub) {
      calcEls.diffSub.textContent = '같은 양의 물을 끓이면 두 모델 전기요금이 같아요.';
    }

    if (calcEls.barA) calcEls.barA.style.width = '100%';
    if (calcEls.barB) calcEls.barB.style.width = '100%';

    if (calcEls.paybackLine) {
      calcEls.paybackLine.textContent = '3년 전기요금은 두 모델 모두 약 ' + fmt(cost3) +
        '원으로 같아요. 본체값 차이 ' + fmt(Math.abs(PRICE_B - PRICE_A)) + '원이 3년 총비용 차이의 전부예요. 하루 ' +
        liters + 'L 기준 3년 총비용은 ' + fmt(total3A) + '원 vs ' + fmt(total3B) + '원이에요.';
    }

    if (calcEls.yearLine) {
      var minA = (liters * 4.186 * 80 / 3600 / 0.8) / (W_A / 1000) * 60;
      var minB = (liters * 4.186 * 80 / 3600 / 0.8) / (W_B / 1000) * 60;
      calcEls.yearLine.textContent = '1L를 20℃에서 100℃까지 끓이는 데 이론 0.116kWh(효율 80% 가정)로, 다룸 1,000W 약 7.0분, ' +
        '보아르 800W 약 8.7분이 걸려요. ' + liters + 'L를 한 번에 끓이면 다룸 약 ' + minA.toFixed(1) +
        '분, 보아르 약 ' + minB.toFixed(1) + '분이에요.';
    }

    setRangeFill(litersEl);
    setRangeFill(baselineEl);

    $$('.preset[data-liters]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(Number(btn.getAttribute('data-liters')) === liters));
    });
  }

  function initCalculator() {
    var litersEl = calcEls.liters;
    var baselineEl = calcEls.baseline;
    if (!litersEl || !baselineEl) return;

    var savedLiters = Number(readStore(localStorage, LITER_KEY));
    if (Number.isFinite(savedLiters) && savedLiters >= 0.5 && savedLiters <= 3) {
      litersEl.value = String(savedLiters);
    }
    var savedBaseline = parseInt(readStore(localStorage, BASE_KEY), 10);
    if (Number.isFinite(savedBaseline) && savedBaseline >= 150 && savedBaseline <= 500) {
      baselineEl.value = String(savedBaseline);
    }

    litersEl.addEventListener('input', function () {
      renderCalculator();
      writeStore(localStorage, LITER_KEY, litersEl.value);
    });
    baselineEl.addEventListener('input', function () {
      renderCalculator();
      writeStore(localStorage, BASE_KEY, baselineEl.value);
    });
    $$('.preset[data-liters]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        litersEl.value = btn.getAttribute('data-liters');
        renderCalculator();
        writeStore(localStorage, LITER_KEY, litersEl.value);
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
