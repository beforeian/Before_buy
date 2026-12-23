/* ==========================================================================
   결제 전에 — 겨울 탄소매트 비교 가이드 스크립트 (8탄)
   - 전기요금 계산기 (하루 사용 시간·사이즈별 표기 소비전력, 한전 주택용 저압 누진)
   - 스티키 최저가 바 · 읽기 진행률 · 목차 스크롤스파이
   - 후기 불만 바 차트 등장 애니메이션
   - 쿠팡 파트너스 링크 연결 전 CTA 안내 시트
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
  var W_SINGLE = 150;        // 싱글·중형 100×180cm 표기 소비전력 150W (두 모델 동일)
  var W_DOUBLE = 170;        // 더블·대형 135×180cm 표기 소비전력 170W (두 모델 동일)
  var PRICE_A = 54900;       // 27년형 탄소매트 판매가(원, 2026-12-21 쿠팡)
  var PRICE_B = 27900;       // HL-D205(25) M 판매가(원, 2026-12-19 쿠팡)
  var DAYS = 30;             // 한 달 30일 기준
  var WINTER_MONTHS = 4;     // 겨울 4개월
  var THREE_YEAR_MONTHS = WINTER_MONTHS * 3;   // 3년 겨울(12개월)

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

  var state = { watt: W_SINGLE };

  var calcEls = {
    hours: $('#hours'),
    hoursOut: $('#hoursOut'),
    sizeOut: $('#sizeOut'),
    baseline: $('#baseline'),
    baselineOut: $('#baselineOut'),
    baselineView: $('#baselineView'),
    wattA: $('#wattA'), wattB: $('#wattB'),
    costA: $('#costA'), costB: $('#costB'),
    kwhA: $('#kwhA'), kwhB: $('#kwhB'),
    seasonA: $('#seasonA'), seasonB: $('#seasonB'),
    barA: $('#barA'), barB: $('#barB'),
    diffCost: $('#diffCost'), diffSub: $('#diffSub'),
    bodyA: $('#bodyA'), bodyB: $('#bodyB'),
    threeSeason: $('#threeSeason'),
    paybackLine: $('#paybackLine'), seasonLine: $('#seasonLine')
  };

  var HOURS_KEY = 'beforeBuy.carbonmat.hours';
  var BASE_KEY = 'beforeBuy.carbonmat.baseline';
  var WATT_KEY = 'beforeBuy.carbonmat.watt';

  function renderCalculator() {
    var hoursEl = calcEls.hours;
    var baselineEl = calcEls.baseline;
    if (!hoursEl || !baselineEl) return;

    var hours = Number(hoursEl.value);
    var baseline = Number(baselineEl.value);
    var watt = state.watt;

    var kwh = (watt / 1000) * hours * DAYS;
    var baseBill = electricityBill(baseline);
    var add = electricityBill(baseline + kwh) - baseBill;   // 원/월
    var cost = round100(add);
    var season = round100(add * WINTER_MONTHS);
    var threeSeason = round100(add * THREE_YEAR_MONTHS);

    // 두 모델의 표기 소비전력이 같아 같은 값이 나온다
    var costA = cost, costB = cost;
    var kwhA = kwh, kwhB = kwh;
    var seasonA = season, seasonB = season;
    var diff = Math.abs(costA - costB);

    if (calcEls.hoursOut) calcEls.hoursOut.textContent = hours + '시간';
    if (calcEls.sizeOut) calcEls.sizeOut.textContent = (watt === W_DOUBLE ? '더블·대형 170W' : '싱글·중형 150W');
    if (calcEls.baselineOut) calcEls.baselineOut.textContent = fmt(baseline) + 'kWh';
    if (calcEls.baselineView) calcEls.baselineView.textContent = fmt(baseline) + 'kWh';
    if (calcEls.wattA) calcEls.wattA.textContent = fmt(watt) + 'W';
    if (calcEls.wattB) calcEls.wattB.textContent = fmt(watt) + 'W';

    if (calcEls.costA) calcEls.costA.textContent = fmt(costA);
    if (calcEls.costB) calcEls.costB.textContent = fmt(costB);
    if (calcEls.kwhA) calcEls.kwhA.textContent = kwhA.toFixed(1);
    if (calcEls.kwhB) calcEls.kwhB.textContent = kwhB.toFixed(1);
    if (calcEls.seasonA) calcEls.seasonA.textContent = fmt(seasonA);
    if (calcEls.seasonB) calcEls.seasonB.textContent = fmt(seasonB);
    if (calcEls.bodyA) calcEls.bodyA.textContent = fmt(PRICE_A) + '원';
    if (calcEls.bodyB) calcEls.bodyB.textContent = fmt(PRICE_B) + '원';
    if (calcEls.threeSeason) calcEls.threeSeason.textContent = fmt(threeSeason) + '원';
    if (calcEls.diffCost) calcEls.diffCost.textContent = fmt(diff);
    if (calcEls.diffSub) {
      calcEls.diffSub.textContent = '두 모델의 소비전력이 ' + fmt(watt) + 'W로 같아 한 달 전기요금 차이가 없어요.';
    }

    var maxCost = Math.max(costA, costB);
    if (calcEls.barA) calcEls.barA.style.width = (maxCost > 0 ? (costA / maxCost) * 100 : 0).toFixed(1) + '%';
    if (calcEls.barB) calcEls.barB.style.width = (maxCost > 0 ? (costB / maxCost) * 100 : 0).toFixed(1) + '%';

    if (calcEls.paybackLine) {
      calcEls.paybackLine.textContent = '전기요금은 두 모델이 똑같아요. 본체값 차이 ' + fmt(PRICE_A - PRICE_B) +
        '원은 전기요금으로 회수되지 않고, 도톰한 누빔과 온열 만족 81% vs 67%, 15시간 자동 차단·미끄럼방지에 내는 값이에요.';
    }

    if (calcEls.seasonLine) {
      var otherWatt = watt === W_SINGLE ? W_DOUBLE : W_SINGLE;
      var otherKwh = (otherWatt / 1000) * hours * DAYS;
      var otherAdd = electricityBill(baseline + otherKwh) - baseBill;
      var otherSeason = round100(otherAdd * WINTER_MONTHS);
      var otherThree = round100(otherAdd * THREE_YEAR_MONTHS);
      calcEls.seasonLine.textContent = '겨울 4개월(하루 ' + hours + '시간) 기준 한 모델당 약 ' + fmt(season) +
        '원, 3년이면 약 ' + fmt(threeSeason) + '원이에요. ' + otherWatt + 'W ' +
        (otherWatt === W_DOUBLE ? '더블·대형' : '싱글·중형') + '으로 바꾸면 겨울 4개월 약 ' + fmt(otherSeason) +
        '원, 3년 약 ' + fmt(otherThree) + '원이에요.';
    }

    setRangeFill(hoursEl);
    setRangeFill(baselineEl);

    $$('.preset[data-hours]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(Number(btn.getAttribute('data-hours')) === hours));
    });
    $$('.preset[data-watt]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(Number(btn.getAttribute('data-watt')) === watt));
    });
  }

  function initCalculator() {
    var hoursEl = calcEls.hours;
    var baselineEl = calcEls.baseline;
    if (!hoursEl || !baselineEl) return;

    var savedHours = parseInt(readStore(localStorage, HOURS_KEY), 10);
    if (Number.isFinite(savedHours) && savedHours >= 1 && savedHours <= 12) {
      hoursEl.value = String(savedHours);
    }
    var savedBaseline = parseInt(readStore(localStorage, BASE_KEY), 10);
    if (Number.isFinite(savedBaseline) && savedBaseline >= 150 && savedBaseline <= 500) {
      baselineEl.value = String(Math.round(savedBaseline / 10) * 10);
    }
    var savedWatt = parseInt(readStore(localStorage, WATT_KEY), 10);
    if (savedWatt === W_SINGLE || savedWatt === W_DOUBLE) {
      state.watt = savedWatt;
    }

    hoursEl.addEventListener('input', function () {
      renderCalculator();
      writeStore(localStorage, HOURS_KEY, hoursEl.value);
    });
    baselineEl.addEventListener('input', function () {
      renderCalculator();
      writeStore(localStorage, BASE_KEY, baselineEl.value);
    });
    $$('.preset[data-hours]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        hoursEl.value = btn.getAttribute('data-hours');
        renderCalculator();
        writeStore(localStorage, HOURS_KEY, hoursEl.value);
      });
    });
    $$('.preset[data-watt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.watt = Number(btn.getAttribute('data-watt'));
        renderCalculator();
        writeStore(localStorage, WATT_KEY, String(state.watt));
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
