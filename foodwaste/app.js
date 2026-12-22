/* ==========================================================================
   결제 전에 — 음식물처리기 비교 가이드 스크립트 (6탄)
   - 전기요금 계산기 (건조분쇄 하루 가동 시간 vs 미생물 24시간, 누진구간 반영)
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
     1) 전기요금 계산기
     ------------------------------------------------------------------ */
  var W_A = 500;            // 미닉스 더 플렌더 PRO MNFD-120G 소비전력 500W
  var W_B = 40;             // 린클 이지 RC-Easy100 평균 소비전력 40W (정격 110W)
  var HOURS_B = 24;         // 린클 이지는 24시간 상시 가동 기준
  var PRICE_A = 358000;     // MNFD-120G 판매가(원, 2026-12-20 쿠팡)
  var PRICE_B = 473100;     // RC-Easy100 판매가(원, 2026-12-20 쿠팡)
  var PRICE_GAP = PRICE_B - PRICE_A;   // 115,100원
  var DAYS = 30;            // 한 달 30일 기준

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
    hours: $('#hours'),
    hoursOut: $('#hoursOut'),
    wattA: $('#wattA'), wattB: $('#wattB'),
    baseline: $('#baseline'),
    baselineOut: $('#baselineOut'),
    baselineView: $('#baselineView'),
    costA: $('#costA'), costB: $('#costB'),
    kwhA: $('#kwhA'), kwhB: $('#kwhB'),
    yearA: $('#yearA'), yearB: $('#yearB'),
    barA: $('#barA'), barB: $('#barB'),
    diffCost: $('#diffCost'), diffSub: $('#diffSub'),
    bodyA: $('#bodyA'), bodyB: $('#bodyB'), yearDiff: $('#yearDiff'),
    paybackLine: $('#paybackLine'), yearLine: $('#yearLine')
  };

  var HOUR_KEY = 'beforeBuy.foodwaste.hours';
  var BASE_KEY = 'beforeBuy.foodwaste.baseline';

  function renderCalculator() {
    var hoursEl = calcEls.hours;
    var baselineEl = calcEls.baseline;
    if (!hoursEl || !baselineEl) return;

    var hours = Number(hoursEl.value);
    var baseline = Number(baselineEl.value);

    var kwhA = W_A * hours * DAYS / 1000;
    var kwhB = W_B * HOURS_B * DAYS / 1000;
    var baseBill = electricityBill(baseline);
    var addA = electricityBill(baseline + kwhA) - baseBill;   // 원/월
    var addB = electricityBill(baseline + kwhB) - baseBill;

    var costA = round100(addA);
    var costB = round100(addB);
    var diff = Math.abs(costA - costB);
    var yearA = round100(addA * 12);
    var yearB = round100(addB * 12);
    var yearDiff = Math.abs(yearA - yearB);

    if (calcEls.hoursOut) calcEls.hoursOut.textContent = hours + '시간';
    if (calcEls.wattA) calcEls.wattA.textContent = W_A + 'W';
    if (calcEls.wattB) calcEls.wattB.textContent = '평균 ' + W_B + 'W';
    if (calcEls.baselineOut) calcEls.baselineOut.textContent = fmt(baseline) + 'kWh';
    if (calcEls.baselineView) calcEls.baselineView.textContent = fmt(baseline) + 'kWh';

    if (calcEls.costA) calcEls.costA.textContent = fmt(costA);
    if (calcEls.costB) calcEls.costB.textContent = fmt(costB);
    if (calcEls.kwhA) calcEls.kwhA.textContent = kwhA.toFixed(1);
    if (calcEls.kwhB) calcEls.kwhB.textContent = kwhB.toFixed(1);
    if (calcEls.yearA) calcEls.yearA.textContent = fmt(yearA);
    if (calcEls.yearB) calcEls.yearB.textContent = fmt(yearB);
    if (calcEls.bodyA) calcEls.bodyA.textContent = fmt(PRICE_A) + '원';
    if (calcEls.bodyB) calcEls.bodyB.textContent = fmt(PRICE_B) + '원';
    if (calcEls.yearDiff) calcEls.yearDiff.textContent = fmt(yearDiff) + '원';
    if (calcEls.diffCost) calcEls.diffCost.textContent = fmt(diff);
    if (calcEls.diffSub) {
      if (costA > costB) calcEls.diffSub.textContent = '미닉스 더 플렌더 PRO가 한 달에 약 ' + fmt(diff) + '원 더 써요.';
      else if (costB > costA) calcEls.diffSub.textContent = '린클 이지가 한 달에 약 ' + fmt(diff) + '원 더 써요.';
      else calcEls.diffSub.textContent = '두 모델의 한 달 전기요금 차이가 거의 없어요.';
    }

    var maxCost = Math.max(costA, costB);
    if (calcEls.barA) calcEls.barA.style.width = (maxCost > 0 ? (costA / maxCost) * 100 : 0).toFixed(1) + '%';
    if (calcEls.barB) calcEls.barB.style.width = (maxCost > 0 ? (costB / maxCost) * 100 : 0).toFixed(1) + '%';

    if (calcEls.paybackLine) {
      if (addA > addB) {
        var months = PRICE_GAP / (addA - addB);
        calcEls.paybackLine.textContent = '본체값 차이 ' + fmt(PRICE_GAP) + '원은 이 전기요금 차이(한 달 약 ' + fmt(diff) +
          '원)의 약 ' + Math.round(months) + '개월 치예요. 전기요금만 보면 미닉스가 유리하지만, 미닉스는 하드필터(3~4개월 · 정가 38,600원), 린클 이지는 활성탄 필터(1년 · 19,800원)와 미생물제제가 따로 들어요.';
      } else {
        calcEls.paybackLine.textContent = '이 조건에서는 린클 이지의 전기요금이 더 적거나 같아요. 무선처럼 필터·미생물값까지 함께 따져 보세요.';
      }
    }

    if (calcEls.yearLine) {
      calcEls.yearLine.textContent = '이 조건에서 1년 전기요금은 미닉스 약 ' + fmt(yearA) + '원, 린클 이지 약 ' + fmt(yearB) +
        '원이에요. 필터·미생물값은 여기에 더해 계산하세요(미생물제제 가격은 판매처 확인 필요).';
    }

    setRangeFill(hoursEl);
    setRangeFill(baselineEl);

    $$('.preset[data-hours]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(Number(btn.getAttribute('data-hours')) === hours));
    });
  }

  function initCalculator() {
    var hoursEl = calcEls.hours;
    var baselineEl = calcEls.baseline;
    if (!hoursEl || !baselineEl) return;

    var savedHours = parseInt(readStore(localStorage, HOUR_KEY), 10);
    if (Number.isFinite(savedHours) && savedHours >= 1 && savedHours <= 8) {
      hoursEl.value = String(savedHours);
    }
    var savedBaseline = parseInt(readStore(localStorage, BASE_KEY), 10);
    if (Number.isFinite(savedBaseline) && savedBaseline >= 150 && savedBaseline <= 500) {
      baselineEl.value = String(Math.round(savedBaseline / 10) * 10);
    }

    hoursEl.addEventListener('input', function () {
      renderCalculator();
      writeStore(localStorage, HOUR_KEY, hoursEl.value);
    });
    baselineEl.addEventListener('input', function () {
      renderCalculator();
      writeStore(localStorage, BASE_KEY, baselineEl.value);
    });
    $$('.preset[data-hours]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        hoursEl.value = btn.getAttribute('data-hours');
        renderCalculator();
        writeStore(localStorage, HOUR_KEY, hoursEl.value);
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
