/* ==========================================================================
   결제 전에 — 드럼세탁기 21kg 비교 가이드 스크립트 (16탄)
   - 3년 총비용 계산기 (주간 세탁 횟수·직렬설치 키트·한전 주택용 저압 누진)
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
  var KWH_A = 0.2535;        // LG 트롬 F21VDSKR 1회 세탁 소비전력량 (Wh→kWh, 한국에너지공단)
  var KWH_B = 0.3266;        // 삼성 그랑데 WF21T6000KV 1회 세탁 소비전력량 (Wh→kWh, 한국에너지공단)
  var PRICE_A = 995310;      // LG 트롬 F21VDSKR 판매가 (원, 2026-12-27 쿠팡)
  var PRICE_B = 861800;      // 삼성 그랑데 WF21T6000KV 판매가 (원, 2026-12-26 쿠팡)
  var KIT_B = 38440;         // 삼성 상단 설치 키트 SKK-ATV 최저가 (에누리 2026-12-27)
  var WEEKS_PER_MONTH = 365 / 12 / 7;   // 한 달 평균 주 수 (4.345주)
  var WEEKS_PER_YEAR = 365 / 7;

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
    washes: $('#washes'),
    washesOut: $('#washesOut'),
    baseline: $('#baseline'),
    baselineOut: $('#baselineOut'),
    baselineView: $('#baselineView'),
    kitOut: $('#kitOut'),
    costA: $('#costA'), costB: $('#costB'),
    kwhA: $('#kwhA'), kwhB: $('#kwhB'),
    yearA: $('#yearA'), yearB: $('#yearB'),
    barA: $('#barA'), barB: $('#barB'),
    diffCost: $('#diffCost'), diffSub: $('#diffSub'),
    bodyA: $('#bodyA'), bodyB: $('#bodyB'),
    total3A: $('#total3A'), total3B: $('#total3B'),
    paybackLine: $('#paybackLine'), yearLine: $('#yearLine')
  };

  var WASH_KEY = 'beforeBuy.drumwasher.washes';
  var BASE_KEY = 'beforeBuy.drumwasher.baseline';
  var KIT_KEY = 'beforeBuy.drumwasher.kit';
  var kitOn = false;

  function renderCalculator() {
    var washesEl = calcEls.washes;
    var baselineEl = calcEls.baseline;
    if (!washesEl || !baselineEl) return;

    var washes = Number(washesEl.value);
    var baseline = Number(baselineEl.value);

    var washesMonth = washes * WEEKS_PER_MONTH;
    var kwhMonthA = washesMonth * KWH_A;
    var kwhMonthB = washesMonth * KWH_B;
    var baseBill = electricityBill(baseline);
    var addA = electricityBill(baseline + kwhMonthA) - baseBill;   // 원/월
    var addB = electricityBill(baseline + kwhMonthB) - baseBill;   // 원/월
    var cost3A = round100(addA * 36);
    var cost3B = round100(addB * 36);
    var yearCostA = round100(addA * 12);
    var yearCostB = round100(addB * 12);

    var kitCost = kitOn ? KIT_B : 0;
    var bodyA = PRICE_A;
    var bodyB = PRICE_B + kitCost;
    var total3A = Math.round(bodyA + addA * 36);
    var total3B = Math.round(bodyB + addB * 36);

    var yearKwhA = washes * WEEKS_PER_YEAR * KWH_A;
    var yearKwhB = washes * WEEKS_PER_YEAR * KWH_B;
    var annualWashes = Math.round(washes * WEEKS_PER_YEAR);

    if (calcEls.washesOut) calcEls.washesOut.textContent = washes + '회';
    if (calcEls.baselineOut) calcEls.baselineOut.textContent = fmt(baseline) + 'kWh';
    if (calcEls.baselineView) calcEls.baselineView.textContent = fmt(baseline) + 'kWh';
    if (calcEls.kitOut) calcEls.kitOut.textContent = kitOn ? '삼성 키트 +38,440원' : '미포함';

    if (calcEls.costA) calcEls.costA.textContent = fmt(cost3A);
    if (calcEls.costB) calcEls.costB.textContent = fmt(cost3B);
    if (calcEls.kwhA) calcEls.kwhA.textContent = kwhMonthA.toFixed(1);
    if (calcEls.kwhB) calcEls.kwhB.textContent = kwhMonthB.toFixed(1);
    if (calcEls.yearA) calcEls.yearA.textContent = fmt(yearCostA);
    if (calcEls.yearB) calcEls.yearB.textContent = fmt(yearCostB);
    if (calcEls.bodyA) calcEls.bodyA.textContent = fmt(bodyA) + '원';
    if (calcEls.bodyB) calcEls.bodyB.textContent = fmt(bodyB) + '원';
    if (calcEls.total3A) calcEls.total3A.textContent = fmt(total3A) + '원';
    if (calcEls.total3B) calcEls.total3B.textContent = fmt(total3B) + '원';
    if (calcEls.diffCost) calcEls.diffCost.textContent = fmt(Math.abs(cost3B - cost3A));

    if (calcEls.diffSub) {
      calcEls.diffSub.textContent = 'LG가 1회 253.5Wh로 삼성(326.6Wh)보다 73.1Wh 적게 써요.' +
        (kitOn ? ' 직렬설치 키트 38,440원은 삼성 본체값에 넣었어요.' : '');
    }

    if (calcEls.barA && calcEls.barB) {
      var maxCost = Math.max(cost3A, cost3B);
      calcEls.barA.style.width = (maxCost > 0 ? Math.round((cost3A / maxCost) * 100) : 0) + '%';
      calcEls.barB.style.width = (maxCost > 0 ? Math.round((cost3B / maxCost) * 100) : 0) + '%';
    }

    if (calcEls.paybackLine) {
      var gapNote = kitOn
        ? '삼성 키트 38,440원까지 넣으면 본체값 차이는 ' + fmt(Math.abs(bodyA - bodyB)) + '원으로, 3년 전기요금 차이보다 훨씬 커요. '
        : '본체값 차이 ' + fmt(Math.abs(PRICE_A - PRICE_B)) + '원이 3년 전기요금 차이보다 훨씬 커요. ';
      calcEls.paybackLine.textContent = '3년 전기요금은 LG 약 ' + fmt(cost3A) + '원, 삼성 약 ' + fmt(cost3B) +
        '원으로 차이 ' + fmt(Math.abs(cost3B - cost3A)) + '원이에요. ' + gapNote +
        '주 ' + washes + '회' + (kitOn ? '·삼성 키트 38,440원 포함' : '') +
        ' 기준 3년 총비용은 ' + fmt(total3A) + '원 vs ' + fmt(total3B) + '원이에요.';
    }

    if (calcEls.yearLine) {
      calcEls.yearLine.textContent = '주 ' + washes + '회(연 ' + fmt(annualWashes) + '회)면 LG 연간 ' +
        yearKwhA.toFixed(1) + 'kWh, 삼성 ' + yearKwhB.toFixed(1) + 'kWh를 써요. ' +
        '한국에너지공단은 연 210회·kWh당 160원 기준으로 LG 9,000원, 삼성 11,000원으로 산정해요.';
    }

    setRangeFill(washesEl);
    setRangeFill(baselineEl);

    $$('.preset[data-washes]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(Number(btn.getAttribute('data-washes')) === washes));
    });
    $$('.preset[data-kit]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(Number(btn.getAttribute('data-kit')) === (kitOn ? 1 : 0)));
    });
  }

  function initCalculator() {
    var washesEl = calcEls.washes;
    var baselineEl = calcEls.baseline;
    if (!washesEl || !baselineEl) return;

    var savedWashes = parseInt(readStore(localStorage, WASH_KEY), 10);
    if (Number.isFinite(savedWashes) && savedWashes >= 1 && savedWashes <= 14) {
      washesEl.value = String(savedWashes);
    }
    var savedBaseline = parseInt(readStore(localStorage, BASE_KEY), 10);
    if (Number.isFinite(savedBaseline) && savedBaseline >= 150 && savedBaseline <= 500) {
      baselineEl.value = String(savedBaseline);
    }
    kitOn = readStore(localStorage, KIT_KEY) === '1';

    washesEl.addEventListener('input', function () {
      renderCalculator();
      writeStore(localStorage, WASH_KEY, washesEl.value);
    });
    baselineEl.addEventListener('input', function () {
      renderCalculator();
      writeStore(localStorage, BASE_KEY, baselineEl.value);
    });
    $$('.preset[data-washes]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        washesEl.value = btn.getAttribute('data-washes');
        renderCalculator();
        writeStore(localStorage, WASH_KEY, washesEl.value);
      });
    });
    $$('.preset[data-kit]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        kitOn = btn.getAttribute('data-kit') === '1';
        renderCalculator();
        writeStore(localStorage, KIT_KEY, kitOn ? '1' : '0');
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
