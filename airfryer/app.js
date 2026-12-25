/* ==========================================================================
   결제 전에 — 올스텐 에어프라이어 비교 가이드 스크립트 (13탄)
   - 3년 총비용 계산기 (하루 조리 시간·표기 소비전력, 한전 주택용 저압 누진)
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
  var W_A = 1400;            // 아이닉 iSA6L 표기 소비전력 1,400W
  var W_B = 1700;            // 리빙웰 AF16 표기 소비전력 1,700W
  var PRICE_A = 82770;       // 아이닉 iSA6L 화이트 판매가(원, 2026-12-22 쿠팡)
  var PRICE_B = 147700;      // 리빙웰 AF16 화이트 판매가(원, 2026-12-22 쿠팡)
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
    minutes: $('#minutes'),
    minutesOut: $('#minutesOut'),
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

  var MIN_KEY = 'beforeBuy.airfryer.minutes';
  var BASE_KEY = 'beforeBuy.airfryer.baseline';

  function renderCalculator() {
    var minutesEl = calcEls.minutes;
    var baselineEl = calcEls.baseline;
    if (!minutesEl || !baselineEl) return;

    var minutes = Number(minutesEl.value);
    var baseline = Number(baselineEl.value);

    var kwhA = (W_A / 1000) * (minutes / 60) * DAYS;
    var kwhB = (W_B / 1000) * (minutes / 60) * DAYS;
    var baseBill = electricityBill(baseline);
    var addA = electricityBill(baseline + kwhA) - baseBill;
    var addB = electricityBill(baseline + kwhB) - baseBill;

    var costA = round100(addA), costB = round100(addB);
    var yearA = round100(addA * 12), yearB = round100(addB * 12);
    var total3A = round100(PRICE_A + addA * 36), total3B = round100(PRICE_B + addB * 36);
    var diff = Math.abs(costA - costB);
    var threeElecDiff = round100(Math.abs(addA - addB) * 36);
    var totalDiff = Math.abs(total3A - total3B);

    if (calcEls.minutesOut) calcEls.minutesOut.textContent = minutes + '분';
    if (calcEls.baselineOut) calcEls.baselineOut.textContent = fmt(baseline) + 'kWh';
    if (calcEls.baselineView) calcEls.baselineView.textContent = fmt(baseline) + 'kWh';
    if (calcEls.wattA) calcEls.wattA.textContent = fmt(W_A) + 'W';
    if (calcEls.wattB) calcEls.wattB.textContent = fmt(W_B) + 'W';

    if (calcEls.costA) calcEls.costA.textContent = fmt(costA);
    if (calcEls.costB) calcEls.costB.textContent = fmt(costB);
    if (calcEls.kwhA) calcEls.kwhA.textContent = kwhA.toFixed(1);
    if (calcEls.kwhB) calcEls.kwhB.textContent = kwhB.toFixed(1);
    if (calcEls.yearA) calcEls.yearA.textContent = fmt(yearA);
    if (calcEls.yearB) calcEls.yearB.textContent = fmt(yearB);
    if (calcEls.bodyA) calcEls.bodyA.textContent = fmt(PRICE_A) + '원';
    if (calcEls.bodyB) calcEls.bodyB.textContent = fmt(PRICE_B) + '원';
    if (calcEls.total3A) calcEls.total3A.textContent = fmt(total3A) + '원';
    if (calcEls.total3B) calcEls.total3B.textContent = fmt(total3B) + '원';
    if (calcEls.diffCost) calcEls.diffCost.textContent = fmt(diff);

    if (calcEls.diffSub) {
      if (costA > costB) calcEls.diffSub.textContent = '아이닉 iSA6L이 한 달 약 ' + fmt(diff) + '원 더 들어요.';
      else if (costB > costA) calcEls.diffSub.textContent = '리빙웰 AF16이 한 달 약 ' + fmt(diff) + '원 더 들어요.';
      else calcEls.diffSub.textContent = '두 모델의 한 달 전기요금이 같아요.';
    }

    var maxCost = Math.max(costA, costB);
    if (calcEls.barA) calcEls.barA.style.width = (maxCost > 0 ? (costA / maxCost) * 100 : 0).toFixed(1) + '%';
    if (calcEls.barB) calcEls.barB.style.width = (maxCost > 0 ? (costB / maxCost) * 100 : 0).toFixed(1) + '%';

    if (calcEls.paybackLine) {
      var cheaper = total3A > total3B ? '아이닉 iSA6L' : (total3B > total3A ? '리빙웰 AF16' : '두 모델');
      calcEls.paybackLine.textContent = '하루 ' + minutes + '분 기준 3년 전기요금 차이는 약 ' + fmt(threeElecDiff) +
        '원이에요. 본체값 차이 ' + fmt(Math.abs(PRICE_A - PRICE_B)) + '원과 합치면 3년 총비용은 ' + cheaper +
        '이 약 ' + fmt(totalDiff) + '원 더 들어요. 대신 AF16은 16L 3단·로티세리, iSA6L은 6L 바스켓·26cm 폭이에요.';
    }

    if (calcEls.yearLine) {
      var yearlyA = Math.round(addA * 12 / 100) * 100;
      var yearlyB = Math.round(addB * 12 / 100) * 100;
      calcEls.yearLine.textContent = '하루 ' + minutes + '분 기준 1년 전기요금은 아이닉 약 ' + fmt(yearlyA) +
        '원, 리빙웰 약 ' + fmt(yearlyB) + '원이에요. 두 모델 모두 최고 200℃까지 설정할 수 있어요.';
    }

    setRangeFill(minutesEl);
    setRangeFill(baselineEl);

    $$('.preset[data-minutes]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(Number(btn.getAttribute('data-minutes')) === minutes));
    });
  }

  function initCalculator() {
    var minutesEl = calcEls.minutes;
    var baselineEl = calcEls.baseline;
    if (!minutesEl || !baselineEl) return;

    var savedMinutes = parseInt(readStore(localStorage, MIN_KEY), 10);
    if (Number.isFinite(savedMinutes) && savedMinutes >= 5 && savedMinutes <= 60) {
      minutesEl.value = String(savedMinutes);
    }
    var savedBaseline = parseInt(readStore(localStorage, BASE_KEY), 10);
    if (Number.isFinite(savedBaseline) && savedBaseline >= 150 && savedBaseline <= 500) {
      baselineEl.value = String(savedBaseline);
    }

    minutesEl.addEventListener('input', function () {
      renderCalculator();
      writeStore(localStorage, MIN_KEY, minutesEl.value);
    });
    baselineEl.addEventListener('input', function () {
      renderCalculator();
      writeStore(localStorage, BASE_KEY, baselineEl.value);
    });
    $$('.preset[data-minutes]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        minutesEl.value = btn.getAttribute('data-minutes');
        renderCalculator();
        writeStore(localStorage, MIN_KEY, minutesEl.value);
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
