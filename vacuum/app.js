/* ==========================================================================
   결제 전에 — 가성비 무선청소기 비교 가이드 스크립트 (5탄)
   - 전기요금 계산기 (한전 주택용 저압 누진구간 반영, 월·5년)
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
  var W_A = 160;            // 차이슨 AST009PLUSMAX 소비전력 160W (판매 페이지 고시)
  var W_B = 250;            // 비브르 V25000 DC 22.2V · 250W
  var PRICE_A = 98000;      // AST009PLUSMAX 판매가(원, 2026-12-20 쿠팡)
  var PRICE_B = 131100;     // V25000 판매가(원, 2026-12-20 쿠팡 최저, 평소 138,000원)
  var PRICE_GAP = PRICE_B - PRICE_A;   // 33,100원
  var WEEKS_PER_MONTH = 52 / 12;       // 한 달 평균 주 수(4.333…)
  var MONTHS_5Y = 60;                  // 5년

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
    minutes: $('#minutes'),
    minutesOut: $('#minutesOut'),
    weekOut: $('#weekOut'),
    wattA: $('#wattA'), wattB: $('#wattB'),
    baseline: $('#baseline'),
    baselineOut: $('#baselineOut'),
    baselineView: $('#baselineView'),
    costA: $('#costA'), costB: $('#costB'),
    kwhA: $('#kwhA'), kwhB: $('#kwhB'),
    fiveA: $('#fiveA'), fiveB: $('#fiveB'),
    barA: $('#barA'), barB: $('#barB'),
    diffCost: $('#diffCost'), diffSub: $('#diffSub'),
    fiveDiff: $('#fiveDiff'), priceGap: $('#priceGap'),
    paybackLine: $('#paybackLine'), usageLine: $('#usageLine')
  };

  var MIN_KEY = 'beforeBuy.vacuum.minutes';
  var BASE_KEY = 'beforeBuy.vacuum.baseline';
  var WEEK_KEY = 'beforeBuy.vacuum.week';

  var currentWeek = 3;

  function monthsText(months) {
    if (months >= 24) return '약 ' + (months / 12).toFixed(0) + '년';
    if (months >= 12) return '약 ' + (months / 12).toFixed(1) + '년';
    return '약 ' + Math.max(1, Math.round(months)) + '개월';
  }

  function renderCalculator() {
    var minutesEl = calcEls.minutes;
    var baselineEl = calcEls.baseline;
    if (!minutesEl || !baselineEl) return;

    var minutes = Number(minutesEl.value);
    var baseline = Number(baselineEl.value);
    var week = currentWeek;

    var hoursPerMonth = (minutes / 60) * week * WEEKS_PER_MONTH;
    var kwhA = W_A * hoursPerMonth / 1000;
    var kwhB = W_B * hoursPerMonth / 1000;
    var baseBill = electricityBill(baseline);
    var addA = electricityBill(baseline + kwhA) - baseBill;   // 원/월
    var addB = electricityBill(baseline + kwhB) - baseBill;

    var costA = Math.round(addA);
    var costB = Math.round(addB);
    var diff = Math.round(addB - addA);
    var diffAbs = Math.abs(diff);
    var fiveA = round100(addA * MONTHS_5Y);
    var fiveB = round100(addB * MONTHS_5Y);
    var fiveDiff = Math.abs(fiveB - fiveA);

    if (calcEls.minutesOut) calcEls.minutesOut.textContent = minutes + '분';
    if (calcEls.weekOut) calcEls.weekOut.textContent = week === 7 ? '매일' : '주 ' + week + '회';
    if (calcEls.wattA) calcEls.wattA.textContent = W_A + 'W';
    if (calcEls.wattB) calcEls.wattB.textContent = W_B + 'W';
    if (calcEls.baselineOut) calcEls.baselineOut.textContent = fmt(baseline) + 'kWh';
    if (calcEls.baselineView) calcEls.baselineView.textContent = fmt(baseline) + 'kWh';

    if (calcEls.costA) calcEls.costA.textContent = fmt(costA);
    if (calcEls.costB) calcEls.costB.textContent = fmt(costB);
    if (calcEls.kwhA) calcEls.kwhA.textContent = (Math.round(kwhA * 100) / 100).toFixed(2);
    if (calcEls.kwhB) calcEls.kwhB.textContent = (Math.round(kwhB * 100) / 100).toFixed(2);
    if (calcEls.fiveA) calcEls.fiveA.textContent = fmt(fiveA);
    if (calcEls.fiveB) calcEls.fiveB.textContent = fmt(fiveB);
    if (calcEls.fiveDiff) calcEls.fiveDiff.textContent = fmt(fiveDiff) + '원';
    if (calcEls.priceGap) calcEls.priceGap.textContent = fmt(PRICE_GAP) + '원';
    if (calcEls.diffCost) calcEls.diffCost.textContent = fmt(diffAbs);
    if (calcEls.diffSub) {
      if (diff > 0) calcEls.diffSub.textContent = '비브르 V25000이 한 달에 약 ' + fmt(diffAbs) + '원 더 써요.';
      else if (diff < 0) calcEls.diffSub.textContent = '차이슨 AST009PLUSMAX가 한 달에 약 ' + fmt(diffAbs) + '원 더 써요.';
      else calcEls.diffSub.textContent = '두 모델의 한 달 전기요금 차이가 거의 없어요.';
    }

    var maxCost = Math.max(costA, costB);
    if (calcEls.barA) calcEls.barA.style.width = (maxCost > 0 ? (costA / maxCost) * 100 : 0).toFixed(1) + '%';
    if (calcEls.barB) calcEls.barB.style.width = (maxCost > 0 ? (costB / maxCost) * 100 : 0).toFixed(1) + '%';

    if (calcEls.paybackLine) {
      if (diff > 0) {
        var months = PRICE_GAP / (addB - addA);
        calcEls.paybackLine.textContent = '본체값 차이 ' + fmt(PRICE_GAP) + '원을 이 전기요금 차이(한 달 약 ' + fmt(diffAbs) +
          '원)만으로 회수하려면 ' + monthsText(months) + '이 걸려요. 무선청소기는 전기요금보다 배터리·필터·A/S가 유지비를 좌우해요.';
      } else {
        calcEls.paybackLine.textContent = '이 조건에서는 전기요금 차이가 거의 없어요. 무선청소기는 전기요금보다 배터리·필터·A/S가 유지비를 좌우해요.';
      }
    }

    if (calcEls.usageLine) {
      calcEls.usageLine.textContent = '이 조건에서 한 달에 쓰는 전력은 차이슨 약 ' + kwhA.toFixed(2) + 'kWh, 비브르 약 ' +
        kwhB.toFixed(2) + 'kWh예요. 1회 청소 시간과 횟수를 바꿔 보세요.';
    }

    setRangeFill(minutesEl);
    setRangeFill(baselineEl);

    $$('.preset[data-minutes]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(Number(btn.getAttribute('data-minutes')) === minutes));
    });
    $$('.preset[data-week]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(Number(btn.getAttribute('data-week')) === week));
    });
  }

  function initCalculator() {
    var minutesEl = calcEls.minutes;
    var baselineEl = calcEls.baseline;
    if (!minutesEl || !baselineEl) return;

    var savedMinutes = parseInt(readStore(localStorage, MIN_KEY), 10);
    if (Number.isFinite(savedMinutes) && savedMinutes >= 10 && savedMinutes <= 60) {
      minutesEl.value = String(Math.round(savedMinutes / 5) * 5);
    }
    var savedBaseline = parseInt(readStore(localStorage, BASE_KEY), 10);
    if (Number.isFinite(savedBaseline) && savedBaseline >= 150 && savedBaseline <= 500) {
      baselineEl.value = String(Math.round(savedBaseline / 10) * 10);
    }
    var savedWeek = parseInt(readStore(localStorage, WEEK_KEY), 10);
    if (Number.isFinite(savedWeek) && savedWeek >= 1 && savedWeek <= 7) {
      currentWeek = savedWeek;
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
    $$('.preset[data-week]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        currentWeek = Number(btn.getAttribute('data-week')) || 3;
        renderCalculator();
        writeStore(localStorage, WEEK_KEY, currentWeek);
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
