/* ==========================================================================
   결제 전에 — 공기청정기 비교 가이드 스크립트 (4탄)
   - 3년 총비용 계산기 (본체값 + 필터값 + 한전 주택용 저압 누진 전기요금)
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
  var W_A = 27;              // 샤오미 스마트 공기청정기4 컴팩트 AC-M18-SC 최대 27W
  var W_B = 26;              // 삼성 블루스카이 3100 AP70F03102RTD 26W
  var PRICE_A = 117800;      // AC-M18-SC 판매가(원, 2026-12-20 쿠팡)
  var PRICE_B = 199000;      // AP70F03102RTD 판매가(원, 2026-12-20 쿠팡)
  var PRICE_GAP = PRICE_B - PRICE_A;   // 81,200원
  var DAYS = 30;             // 한 달 30일 기준
  var MONTHS = 36;           // 3년

  var FILTERS = {
    genuine: { a: 39900, b: 39810 },   // 정품: 샤오미 본사직영 39,900원 · 삼성 CFX-K100D 쿠팡 39,810원
    compat: { a: 18800, b: 12250 }     // 호환: 2026-12 최저가 18,800원 · 12,250원
  };
  var FILTER_COUNT = { yearly: 3, half: 6 };  // 3년간 교체 개수(연 1회 3개, 6개월마다 6개)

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
    filterOut: $('#filterOut'),
    ftypeOut: $('#ftypeOut'),
    wattA: $('#wattA'), wattB: $('#wattB'),
    baseline: $('#baseline'),
    baselineOut: $('#baselineOut'),
    baselineView: $('#baselineView'),
    costA: $('#costA'), costB: $('#costB'),
    elecA: $('#elecA'), elecB: $('#elecB'),
    filterA: $('#filterA'), filterB: $('#filterB'),
    barA: $('#barA'), barB: $('#barB'),
    diffCost: $('#diffCost'), diffSub: $('#diffSub'),
    bodyA: $('#bodyA'), bodyB: $('#bodyB'), elecDiff: $('#elecDiff'),
    paybackLine: $('#paybackLine'), yearLine: $('#yearLine')
  };

  var HOUR_KEY = 'beforeBuy.airpurifier.hours';
  var BASE_KEY = 'beforeBuy.airpurifier.baseline';
  var FILTER_KEY = 'beforeBuy.airpurifier.filter';
  var FTYPE_KEY = 'beforeBuy.airpurifier.ftype';

  var currentFilter = 'yearly';
  var currentFtype = 'genuine';

  function renderCalculator() {
    var hoursEl = calcEls.hours;
    var baselineEl = calcEls.baseline;
    if (!hoursEl || !baselineEl) return;

    var hours = Number(hoursEl.value);
    var baseline = Number(baselineEl.value);
    var fCount = FILTER_COUNT[currentFilter] || 3;
    var f = FILTERS[currentFtype] || FILTERS.genuine;

    var kwhA = W_A * hours * DAYS / 1000;
    var kwhB = W_B * hours * DAYS / 1000;
    var baseBill = electricityBill(baseline);
    var addA = electricityBill(baseline + kwhA) - baseBill;   // 원/월
    var addB = electricityBill(baseline + kwhB) - baseBill;

    var elec3A = round100(addA * MONTHS);
    var elec3B = round100(addB * MONTHS);
    var filtA = f.a * fCount;
    var filtB = f.b * fCount;

    var costA = round100(PRICE_A + elec3A + filtA);
    var costB = round100(PRICE_B + elec3B + filtB);
    var diff = costB - costA;
    var diffAbs = Math.abs(diff);

    if (calcEls.hoursOut) calcEls.hoursOut.textContent = hours + '시간';
    if (calcEls.filterOut) calcEls.filterOut.textContent = currentFilter === 'half' ? '6개월마다' : '연 1회';
    if (calcEls.ftypeOut) calcEls.ftypeOut.textContent = currentFtype === 'compat' ? '호환' : '정품';
    if (calcEls.wattA) calcEls.wattA.textContent = W_A + 'W';
    if (calcEls.wattB) calcEls.wattB.textContent = W_B + 'W';
    if (calcEls.baselineOut) calcEls.baselineOut.textContent = fmt(baseline) + 'kWh';
    if (calcEls.baselineView) calcEls.baselineView.textContent = fmt(baseline) + 'kWh';

    if (calcEls.costA) calcEls.costA.textContent = fmt(costA);
    if (calcEls.costB) calcEls.costB.textContent = fmt(costB);
    if (calcEls.elecA) calcEls.elecA.textContent = fmt(elec3A);
    if (calcEls.elecB) calcEls.elecB.textContent = fmt(elec3B);
    if (calcEls.filterA) calcEls.filterA.textContent = fmt(filtA);
    if (calcEls.filterB) calcEls.filterB.textContent = fmt(filtB);
    if (calcEls.diffCost) calcEls.diffCost.textContent = fmt(diffAbs);
    if (calcEls.diffSub) {
      if (diff > 0) calcEls.diffSub.textContent = '블루스카이 3100이 3년 동안 약 ' + fmt(diffAbs) + '원 더 들어요.';
      else if (diff < 0) calcEls.diffSub.textContent = '샤오미 4 컴팩트가 3년 동안 약 ' + fmt(diffAbs) + '원 더 들어요.';
      else calcEls.diffSub.textContent = '3년 총비용이 거의 같아요.';
    }

    var maxCost = Math.max(costA, costB);
    if (calcEls.barA) calcEls.barA.style.width = (maxCost > 0 ? (costA / maxCost) * 100 : 0).toFixed(1) + '%';
    if (calcEls.barB) calcEls.barB.style.width = (maxCost > 0 ? (costB / maxCost) * 100 : 0).toFixed(1) + '%';

    if (calcEls.bodyA) calcEls.bodyA.textContent = fmt(PRICE_A) + '원';
    if (calcEls.bodyB) calcEls.bodyB.textContent = fmt(PRICE_B) + '원';
    if (calcEls.elecDiff) calcEls.elecDiff.textContent = fmt(Math.abs(elec3A - elec3B)) + '원';

    if (calcEls.paybackLine) {
      var filtGap = Math.abs(filtA - filtB);
      var tail = diff > 0 ? '샤오미 4 컴팩트가 약 ' + fmt(diffAbs) + '원 적어요.' : (diff < 0 ? '블루스카이 3100이 약 ' + fmt(diffAbs) + '원 적어요.' : '두 모델 차이가 없어요.');
      calcEls.paybackLine.textContent = '3년 총비용은 ' + tail + ' 본체값 차이 ' + fmt(PRICE_GAP) + '원에 전기요금 차이 ' +
        fmt(Math.abs(elec3A - elec3B)) + '원, 필터값 차이 ' + fmt(filtGap) + '원이 더해진 차이예요.';
    }

    if (calcEls.yearLine) {
      var yA = round100(addA * 12) + f.a * fCount / 3;
      var yB = round100(addB * 12) + f.b * fCount / 3;
      calcEls.yearLine.textContent = '이 조건에서 1년 유지비(전기+필터)는 샤오미 약 ' + fmt(round100(yA)) + '원, 삼성 약 ' + fmt(round100(yB)) + '원이에요.';
    }

    setRangeFill(hoursEl);
    setRangeFill(baselineEl);

    $$('.preset[data-hours]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(Number(btn.getAttribute('data-hours')) === hours));
    });
    $$('.preset[data-filter]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-filter') === currentFilter));
    });
    $$('.preset[data-ftype]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-ftype') === currentFtype));
    });
  }

  function initCalculator() {
    var hoursEl = calcEls.hours;
    var baselineEl = calcEls.baseline;
    if (!hoursEl || !baselineEl) return;

    var savedHours = parseInt(readStore(localStorage, HOUR_KEY), 10);
    if (Number.isFinite(savedHours) && savedHours >= 1 && savedHours <= 24) {
      hoursEl.value = String(savedHours);
    }
    var savedBaseline = parseInt(readStore(localStorage, BASE_KEY), 10);
    if (Number.isFinite(savedBaseline) && savedBaseline >= 150 && savedBaseline <= 500) {
      baselineEl.value = String(Math.round(savedBaseline / 10) * 10);
    }
    var savedFilter = readStore(localStorage, FILTER_KEY);
    if (savedFilter === 'yearly' || savedFilter === 'half') currentFilter = savedFilter;
    var savedFtype = readStore(localStorage, FTYPE_KEY);
    if (savedFtype === 'genuine' || savedFtype === 'compat') currentFtype = savedFtype;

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
    $$('.preset[data-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        currentFilter = btn.getAttribute('data-filter') === 'half' ? 'half' : 'yearly';
        renderCalculator();
        writeStore(localStorage, FILTER_KEY, currentFilter);
      });
    });
    $$('.preset[data-ftype]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        currentFtype = btn.getAttribute('data-ftype') === 'compat' ? 'compat' : 'genuine';
        renderCalculator();
        writeStore(localStorage, FTYPE_KEY, currentFtype);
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
