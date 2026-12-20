/* ==========================================================================
   결제 전에 — 보조난방 히터 비교 가이드 스크립트 (3탄)
   - 전기요금 계산기 (한전 주택용 저압 누진구간 반영, 강/약 모드)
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
  var WATTS = {
    high: { a: 2000, b: 1000 },   // 홈플래닛 DQ2133R 강 2,000W · NDFKB2401 강 1,000W
    low: { a: 1400, b: 500 }      // DQ2133R 약 1,400W · NDFKB2401 약 500W (판매 페이지 표기)
  };
  var DAYS = 30;             // 한 달 30일 기준
  var PRICE_A = 39990;       // DQ2133R 판매가(원, 2026-12-20 쿠팡)
  var PRICE_B = 29990;       // NDFKB2401 판매가(원, 2026-12-20 쿠팡)
  var PRICE_GAP = PRICE_A - PRICE_B;   // 10,000원

  // 한전 주택용 저압 요금표 (부가세·전력기금 제외)
  // 1구간 200kWh 이하 120.0원/kWh + 기본 910원
  // 2구간 201~400kWh 214.6원/kWh + 기본 1,600원
  // 3구간 400kWh 초과 307.3원/kWh + 기본 7,300원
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
    modeOut: $('#modeOut'),
    wattA: $('#wattA'), wattB: $('#wattB'),
    baseline: $('#baseline'),
    baselineOut: $('#baselineOut'),
    baselineView: $('#baselineView'),
    costA: $('#costA'), costB: $('#costB'),
    kwhA: $('#kwhA'), kwhB: $('#kwhB'),
    barA: $('#barA'), barB: $('#barB'),
    diffCost: $('#diffCost'), diffSub: $('#diffSub'),
    baseBill: $('#baseBill'), totalA: $('#totalA'), totalB: $('#totalB'),
    paybackLine: $('#paybackLine'), seasonLine: $('#seasonLine')
  };

  var HOUR_KEY = 'beforeBuy.heater.hours';
  var BASE_KEY = 'beforeBuy.heater.baseline';
  var MODE_KEY = 'beforeBuy.heater.mode';

  var currentMode = 'high';

  function daysText(months) {
    if (months >= 12) return '약 ' + (months / 12).toFixed(1) + '년';
    if (months < 1) return '약 ' + Math.max(1, Math.round(months * 30)) + '일';
    return '약 ' + Math.round(months) + '개월';
  }

  function renderCalculator() {
    var hoursEl = calcEls.hours;
    var baselineEl = calcEls.baseline;
    if (!hoursEl || !baselineEl) return;

    var hours = Number(hoursEl.value);
    var baseline = Number(baselineEl.value);
    var mode = currentMode === 'low' ? 'low' : 'high';
    var wA = WATTS[mode].a;
    var wB = WATTS[mode].b;

    var kwhA = wA * hours * DAYS / 1000;
    var kwhB = wB * hours * DAYS / 1000;
    var baseBill = electricityBill(baseline);
    var addA = electricityBill(baseline + kwhA) - baseBill;
    var addB = electricityBill(baseline + kwhB) - baseBill;
    var diffExact = addA - addB; // DQ2133R이 더 쓰는 양

    var costA = round100(addA);
    var costB = round100(addB);
    var diff = round100(diffExact);

    if (calcEls.hoursOut) calcEls.hoursOut.textContent = hours + '시간';
    if (calcEls.modeOut) calcEls.modeOut.textContent = mode === 'low' ? '약' : '강(최대)';
    if (calcEls.wattA) calcEls.wattA.textContent = fmt(wA) + 'W';
    if (calcEls.wattB) calcEls.wattB.textContent = fmt(wB) + 'W';
    if (calcEls.baselineOut) calcEls.baselineOut.textContent = fmt(baseline) + 'kWh';
    if (calcEls.baselineView) calcEls.baselineView.textContent = fmt(baseline) + 'kWh';

    if (calcEls.costA) calcEls.costA.textContent = fmt(costA);
    if (calcEls.costB) calcEls.costB.textContent = fmt(costB);
    if (calcEls.kwhA) calcEls.kwhA.textContent = (Math.round(kwhA * 10) / 10).toFixed(1);
    if (calcEls.kwhB) calcEls.kwhB.textContent = (Math.round(kwhB * 10) / 10).toFixed(1);
    if (calcEls.diffCost) calcEls.diffCost.textContent = fmt(diff);
    if (calcEls.diffSub) calcEls.diffSub.textContent = 'DQ2133R이 한 달에 약 ' + fmt(diff) + '원 더 써요.';

    if (calcEls.barA) {
      var pctB = addA > 0 ? Math.max(2, Math.min(100, (addB / addA) * 100)) : 0;
      calcEls.barB.style.width = pctB.toFixed(1) + '%';
    }
    if (calcEls.barA) calcEls.barA.style.width = '100%';

    if (calcEls.baseBill) calcEls.baseBill.textContent = fmt(Math.round(baseBill)) + '원';
    if (calcEls.totalA) calcEls.totalA.textContent = '약 ' + fmt(round100(baseBill + addA)) + '원';
    if (calcEls.totalB) calcEls.totalB.textContent = '약 ' + fmt(round100(baseBill + addB)) + '원';

    if (calcEls.paybackLine) {
      if (diffExact > 0) {
        var months = PRICE_GAP / diffExact;
        calcEls.paybackLine.textContent = '본체 가격 차이 ' + fmt(PRICE_GAP) + '원은 이 사용량의 한 달 전기요금 차이(' +
          fmt(diff) + '원)의 ' + daysText(months) + ' 치예요. DQ2133R은 본체값도 ' + fmt(PRICE_GAP) +
          '원 더 내고, 전기요금도 매달 ' + fmt(diff) + '원 더 내는 셈이에요.';
      } else {
        calcEls.paybackLine.textContent = '이 사용량에서는 두 모델의 전기요금 차이가 거의 없어요.';
      }
    }

    if (calcEls.seasonLine) {
      var seasonDiff = round100(diffExact * 4);
      var seasonTotal = round100(diffExact * 4 + PRICE_GAP);
      calcEls.seasonLine.textContent = '겨울 4개월(약 120일)을 이 사용량으로 쓰면 전기요금 차이가 약 ' +
        fmt(seasonDiff) + '원이에요. 본체 가격 차이 ' + fmt(PRICE_GAP) + '원을 더하면 DQ2133R을 고른 집은 NDFKB2401보다 약 ' +
        fmt(seasonTotal) + '원을 더 쓰게 돼요.';
    }

    setRangeFill(hoursEl);
    setRangeFill(baselineEl);

    $$('.preset[data-hours]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(Number(btn.getAttribute('data-hours')) === hours));
    });
    $$('.preset[data-mode]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-mode') === mode));
    });
  }

  function initCalculator() {
    var hoursEl = calcEls.hours;
    var baselineEl = calcEls.baseline;
    if (!hoursEl || !baselineEl) return;

    // 저장된 값이 있으면 그대로 이어서 사용
    var savedHours = parseInt(readStore(localStorage, HOUR_KEY), 10);
    if (Number.isFinite(savedHours) && savedHours >= 1 && savedHours <= 12) {
      hoursEl.value = String(savedHours);
    }
    var savedBaseline = parseInt(readStore(localStorage, BASE_KEY), 10);
    if (Number.isFinite(savedBaseline) && savedBaseline >= 150 && savedBaseline <= 500) {
      baselineEl.value = String(Math.round(savedBaseline / 10) * 10);
    }
    var savedMode = readStore(localStorage, MODE_KEY);
    if (savedMode === 'high' || savedMode === 'low') {
      currentMode = savedMode;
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
    $$('.preset[data-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        currentMode = btn.getAttribute('data-mode') === 'low' ? 'low' : 'high';
        renderCalculator();
        writeStore(localStorage, MODE_KEY, currentMode);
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
