/* ==========================================================================
   결제 전에 — 무설치 식기세척기 비교 가이드 스크립트 (9탄)
   - 3년 총비용 계산기 (본체값 + 한전 주택용 저압 누진 전기요금, 에너지공단 1회 전력량 기준)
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
  var W_A = 850;             // 미닉스 MNDW-110G 최대 소비전력 850W
  var W_B = 780;             // 쿠쿠 CDW-BS0310TWE 소비전력 780W
  var ENERGY_A = 0.4042;     // 미닉스 1회 세척 전력량(에너지공단 신고 404.2Wh)
  var ENERGY_B = 0.3984;     // 쿠쿠 1회 세척 전력량(에너지공단 신고 398.4Wh)
  var PRICE_A = 329000;      // MNDW-110G 판매가(원, 2026-12-20 쿠팡)
  var PRICE_B = 277000;      // CDW-BS0310TWE 판매가(원, 2026-12-19 쿠팡)
  var DAYS = 30;             // 한 달 30일 기준
  var MONTHS3 = 36;          // 3년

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
    cycles: $('#cycles'),
    cyclesOut: $('#cyclesOut'),
    wattA: $('#wattA'), wattB: $('#wattB'),
    baseline: $('#baseline'),
    baselineOut: $('#baselineOut'),
    baselineView: $('#baselineView'),
    costA: $('#costA'), costB: $('#costB'),
    kwhA: $('#kwhA'), kwhB: $('#kwhB'),
    yearA: $('#yearA'), yearB: $('#yearB'),
    barA: $('#barA'), barB: $('#barB'),
    diffCost: $('#diffCost'), diffSub: $('#diffSub'),
    bodyA: $('#bodyA'), bodyB: $('#bodyB'),
    total3A: $('#total3A'), total3B: $('#total3B'),
    paybackLine: $('#paybackLine'), yearLine: $('#yearLine')
  };

  var CYCLE_KEY = 'beforeBuy.dishwasher.cycles';
  var BASE_KEY = 'beforeBuy.dishwasher.baseline';

  function renderCalculator() {
    var cyclesEl = calcEls.cycles;
    var baselineEl = calcEls.baseline;
    if (!cyclesEl || !baselineEl) return;

    var cycles = Number(cyclesEl.value);
    var baseline = Number(baselineEl.value);

    var kwhA = ENERGY_A * cycles * DAYS;
    var kwhB = ENERGY_B * cycles * DAYS;
    var baseBill = electricityBill(baseline);
    var addA = electricityBill(baseline + kwhA) - baseBill;   // 원/월
    var addB = electricityBill(baseline + kwhB) - baseBill;

    var costA = round100(addA);
    var costB = round100(addB);
    var diff = Math.abs(costA - costB);
    var yearA = round100(addA * 12);
    var yearB = round100(addB * 12);
    var threeA = round100(addA * MONTHS3);
    var threeB = round100(addB * MONTHS3);
    var total3A = PRICE_A + threeA;
    var total3B = PRICE_B + threeB;
    var threeDiff = Math.abs(threeA - threeB);

    if (calcEls.cyclesOut) calcEls.cyclesOut.textContent = cycles + '회';
    if (calcEls.wattA) calcEls.wattA.textContent = fmt(W_A) + 'W';
    if (calcEls.wattB) calcEls.wattB.textContent = fmt(W_B) + 'W';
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
    if (calcEls.total3A) calcEls.total3A.textContent = fmt(total3A) + '원';
    if (calcEls.total3B) calcEls.total3B.textContent = fmt(total3B) + '원';
    if (calcEls.diffCost) calcEls.diffCost.textContent = fmt(diff);
    if (calcEls.diffSub) {
      if (costA > costB) calcEls.diffSub.textContent = '미닉스 PRO가 한 달에 약 ' + fmt(diff) + '원 더 써요.';
      else if (costB > costA) calcEls.diffSub.textContent = '쿠쿠 마시멜로 2.0이 한 달에 약 ' + fmt(diff) + '원 더 써요.';
      else calcEls.diffSub.textContent = '두 모델의 한 달 전기요금 차이가 거의 없어요.';
    }

    var maxCost = Math.max(costA, costB);
    if (calcEls.barA) calcEls.barA.style.width = (maxCost > 0 ? (costA / maxCost) * 100 : 0).toFixed(1) + '%';
    if (calcEls.barB) calcEls.barB.style.width = (maxCost > 0 ? (costB / maxCost) * 100 : 0).toFixed(1) + '%';

    if (calcEls.paybackLine) {
      calcEls.paybackLine.textContent = '3년 전기요금 차이는 약 ' + fmt(threeDiff) +
        '원뿐이에요. 본체값 차이 ' + fmt(PRICE_A - PRICE_B) + '원은 전기요금으로 회수되지 않아요. 차이는 후기 1,230건·4.6 vs 204건·4.7, 1회 136분 vs 74분, 75℃ 열탕살균, 직수 전환 지원에서 확인하세요.';
    }

    if (calcEls.yearLine) {
      calcEls.yearLine.textContent = '이 조건에서 1년 전기요금은 미닉스 약 ' + fmt(yearA) + '원, 쿠쿠 약 ' + fmt(yearB) +
        '원이에요. 에너지공단 연간 에너지비용은 미닉스 24,000원(147.5kWh), 쿠쿠 23,000원(145.4kWh)이에요.';
    }

    setRangeFill(cyclesEl);
    setRangeFill(baselineEl);

    $$('.preset[data-cycles]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(Number(btn.getAttribute('data-cycles')) === cycles));
    });
  }

  function initCalculator() {
    var cyclesEl = calcEls.cycles;
    var baselineEl = calcEls.baseline;
    if (!cyclesEl || !baselineEl) return;

    var savedCycles = parseInt(readStore(localStorage, CYCLE_KEY), 10);
    if (Number.isFinite(savedCycles) && savedCycles >= 1 && savedCycles <= 3) {
      cyclesEl.value = String(savedCycles);
    }
    var savedBaseline = parseInt(readStore(localStorage, BASE_KEY), 10);
    if (Number.isFinite(savedBaseline) && savedBaseline >= 150 && savedBaseline <= 500) {
      baselineEl.value = String(Math.round(savedBaseline / 10) * 10);
    }

    cyclesEl.addEventListener('input', function () {
      renderCalculator();
      writeStore(localStorage, CYCLE_KEY, cyclesEl.value);
    });
    baselineEl.addEventListener('input', function () {
      renderCalculator();
      writeStore(localStorage, BASE_KEY, baselineEl.value);
    });
    $$('.preset[data-cycles]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        cyclesEl.value = btn.getAttribute('data-cycles');
        renderCalculator();
        writeStore(localStorage, CYCLE_KEY, cyclesEl.value);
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
