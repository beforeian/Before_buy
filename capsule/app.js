/* ==========================================================================
   결제 전에 — 캡슐커피머신 비교 가이드 스크립트 (10탄)
   - 3년 총비용 계산기 (본체값 + 캡슐값 + 한전 주택용 저압 누진 전기요금)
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
     1) 3년 총비용 계산기
     ------------------------------------------------------------------ */
  var PRICE_A = 65410;       // 돌체구스토 지니오S 베이직 9784 그라파이트(원, 2026-12-20 쿠팡)
  var PRICE_B = 89000;       // 네스프레소 버츄오 팝 플러스 GCV6 화이트(원, 2026-12-20 쿠팡)
  var DAYS3 = 365 * 3;       // 3년
  var KWH_PER_SHOT = 0.01;   // 1잔 추출 0.01kWh 가정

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

  var state = { capA: 534, capB: 850 };

  var calcEls = {
    shots: $('#shots'),
    shotsOut: $('#shotsOut'),
    capAView: $('#capAView'),
    capBView: $('#capBView'),
    baseline: $('#baseline'),
    baselineOut: $('#baselineOut'),
    baselineView: $('#baselineView'),
    costA: $('#costA'), costB: $('#costB'),
    capCostA: $('#capCostA'), capCostB: $('#capCostB'),
    perShotA: $('#perShotA'), perShotB: $('#perShotB'),
    barA: $('#barA'), barB: $('#barB'),
    diffCost: $('#diffCost'), diffSub: $('#diffSub'),
    shotsInline: $('#shotsInline'),
    totalShots: $('#totalShots'),
    bodyDiff: $('#bodyDiff'),
    paybackDays: $('#paybackDays'),
    paybackLine: $('#paybackLine'), yearLine: $('#yearLine')
  };

  var SHOTS_KEY = 'beforeBuy.capsule.shots';
  var BASE_KEY = 'beforeBuy.capsule.baseline';
  var CAPA_KEY = 'beforeBuy.capsule.capA';
  var CAPB_KEY = 'beforeBuy.capsule.capB';

  function renderCalculator() {
    var shotsEl = calcEls.shots;
    var baselineEl = calcEls.baseline;
    if (!shotsEl || !baselineEl) return;

    var shots = Number(shotsEl.value);
    var baseline = Number(baselineEl.value);
    var capA = state.capA;
    var capB = state.capB;

    var totalShots = shots * DAYS3;
    var kwh = totalShots * KWH_PER_SHOT;
    var baseBill = electricityBill(baseline);
    var elec = round100(electricityBill(baseline + kwh) - baseBill);   // 3년 전기요금
    var capCostA = totalShots * capA;
    var capCostB = totalShots * capB;
    var costA = PRICE_A + capCostA + elec;
    var costB = PRICE_B + capCostB + elec;
    var diff = Math.abs(costB - costA);
    var perShotA = Math.round(costA / totalShots);
    var perShotB = Math.round(costB / totalShots);
    var bodyDiff = PRICE_B - PRICE_A;
    var unitGap = capB - capA;
    var paybackText;

    if (unitGap > 0) {
      paybackText = '약 ' + Math.round(bodyDiff / (unitGap * shots)) + '일';
    } else {
      paybackText = '계산 불가';
    }

    if (calcEls.shotsOut) calcEls.shotsOut.textContent = shots + '잔';
    if (calcEls.shotsInline) calcEls.shotsInline.textContent = shots + '잔';
    if (calcEls.capAView) calcEls.capAView.textContent = '잔당 ' + fmt(capA) + '원';
    if (calcEls.capBView) calcEls.capBView.textContent = '잔당 ' + fmt(capB) + '원';
    if (calcEls.baselineOut) calcEls.baselineOut.textContent = fmt(baseline) + 'kWh';
    if (calcEls.baselineView) calcEls.baselineView.textContent = fmt(baseline) + 'kWh';

    if (calcEls.costA) calcEls.costA.textContent = fmt(costA);
    if (calcEls.costB) calcEls.costB.textContent = fmt(costB);
    if (calcEls.capCostA) calcEls.capCostA.textContent = fmt(capCostA);
    if (calcEls.capCostB) calcEls.capCostB.textContent = fmt(capCostB);
    if (calcEls.perShotA) calcEls.perShotA.textContent = fmt(perShotA);
    if (calcEls.perShotB) calcEls.perShotB.textContent = fmt(perShotB);
    if (calcEls.totalShots) calcEls.totalShots.textContent = fmt(totalShots) + '잔';
    if (calcEls.bodyDiff) calcEls.bodyDiff.textContent = fmt(bodyDiff) + '원';
    if (calcEls.paybackDays) calcEls.paybackDays.textContent = paybackText;
    if (calcEls.diffCost) calcEls.diffCost.textContent = fmt(diff);

    if (calcEls.diffSub) {
      if (costB > costA) calcEls.diffSub.textContent = '버츄오 팝 플러스가 3년 동안 약 ' + fmt(diff) + '원 더 들어요.';
      else if (costA > costB) calcEls.diffSub.textContent = '돌체구스토 지니오S가 3년 동안 약 ' + fmt(diff) + '원 더 들어요.';
      else calcEls.diffSub.textContent = '두 모델의 3년 총비용이 같아요.';
    }

    var maxCost = Math.max(costA, costB);
    if (calcEls.barA) calcEls.barA.style.width = (maxCost > 0 ? (costA / maxCost) * 100 : 0).toFixed(1) + '%';
    if (calcEls.barB) calcEls.barB.style.width = (maxCost > 0 ? (costB / maxCost) * 100 : 0).toFixed(1) + '%';

    if (calcEls.paybackLine) {
      if (unitGap > 0) {
        calcEls.paybackLine.textContent = '본체값은 돌체구스토가 ' + fmt(bodyDiff) + '원 싸고, 캡슐 단가도 잔당 ' +
          fmt(unitGap) + '원 싸요. 하루 ' + shots + '잔이면 ' + paybackText + ' 만에 본체값 차이를 넘어서고, 3년 총비용은 돌체구스토 약 ' +
          fmt(costA) + '원 vs 버츄오 약 ' + fmt(costB) + '원으로 약 ' + fmt(diff) + '원 차이예요.';
      } else {
        calcEls.paybackLine.textContent = '3년 총비용은 돌체구스토 약 ' + fmt(costA) + '원, 버츄오 약 ' + fmt(costB) +
          '원으로 약 ' + fmt(diff) + '원 차이예요.';
      }
    }

    if (calcEls.yearLine) {
      calcEls.yearLine.textContent = '전기요금은 1잔 0.01kWh 가정으로 3년 ' + fmt(totalShots) + '잔에 약 ' +
        kwh.toFixed(1) + 'kWh, 약 ' + fmt(elec) + '원으로 두 모델이 같아요. 이 계산에 포함했어요.';
    }

    setRangeFill(shotsEl);
    setRangeFill(baselineEl);

    $$('.preset[data-shots]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(Number(btn.getAttribute('data-shots')) === shots));
    });
    $$('.preset[data-cap-a]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(Number(btn.getAttribute('data-cap-a')) === capA));
    });
    $$('.preset[data-cap-b]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(Number(btn.getAttribute('data-cap-b')) === capB));
    });
  }

  function initCalculator() {
    var shotsEl = calcEls.shots;
    var baselineEl = calcEls.baseline;
    if (!shotsEl || !baselineEl) return;

    var savedShots = parseInt(readStore(localStorage, SHOTS_KEY), 10);
    if (Number.isFinite(savedShots) && savedShots >= 1 && savedShots <= 6) {
      shotsEl.value = String(savedShots);
    }
    var savedBaseline = parseInt(readStore(localStorage, BASE_KEY), 10);
    if (Number.isFinite(savedBaseline) && savedBaseline >= 150 && savedBaseline <= 500) {
      baselineEl.value = String(Math.round(savedBaseline / 10) * 10);
    }
    var savedCapA = parseInt(readStore(localStorage, CAPA_KEY), 10);
    if (Number.isFinite(savedCapA) && savedCapA >= 300 && savedCapA <= 1500) {
      state.capA = savedCapA;
    }
    var savedCapB = parseInt(readStore(localStorage, CAPB_KEY), 10);
    if (Number.isFinite(savedCapB) && savedCapB >= 300 && savedCapB <= 2000) {
      state.capB = savedCapB;
    }

    shotsEl.addEventListener('input', function () {
      renderCalculator();
      writeStore(localStorage, SHOTS_KEY, shotsEl.value);
    });
    baselineEl.addEventListener('input', function () {
      renderCalculator();
      writeStore(localStorage, BASE_KEY, baselineEl.value);
    });
    $$('.preset[data-shots]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        shotsEl.value = btn.getAttribute('data-shots');
        renderCalculator();
        writeStore(localStorage, SHOTS_KEY, shotsEl.value);
      });
    });
    $$('.preset[data-cap-a]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.capA = Number(btn.getAttribute('data-cap-a'));
        renderCalculator();
        writeStore(localStorage, CAPA_KEY, String(state.capA));
      });
    });
    $$('.preset[data-cap-b]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.capB = Number(btn.getAttribute('data-cap-b'));
        renderCalculator();
        writeStore(localStorage, CAPB_KEY, String(state.capB));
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
