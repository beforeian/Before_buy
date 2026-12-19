/* ==========================================================================
   결제 전에 — 가습기 비교 가이드 스크립트 (2탄)
   - 전기요금 계산기 (한전 주택용 저압 누진구간 반영)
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
  var W_A = 18;            // 홈플래닛 RD210 소비전력(W)
  var W_B = 300;           // 듀플렉스 DP-XB40SH 정격 소비전력(W)
  var DAYS = 30;           // 한 달 30일 기준
  var PRICE_A = 23690;     // RD210 판매가(원, 2026-12-18 쿠팡)
  var PRICE_B = 94000;     // DP-XB40SH 판매가(원, 2026-12-19 쿠팡)
  var PRICE_GAP = PRICE_B - PRICE_A;       // 70,310원
  var PRICE_B_LOW = 79000;                 // 12월 초 최저가
  var PRICE_GAP_LOW = PRICE_B_LOW - PRICE_A; // 55,310원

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
  function fmtDuration(h) {
    return h + '시간';
  }
  function setRangeFill(el) {
    var min = Number(el.min), max = Number(el.max), val = Number(el.value);
    var pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
    el.style.setProperty('--fill', pct.toFixed(1) + '%');
  }

  var calcEls = {
    hours: $('#hours'),
    hoursOut: $('#hoursOut'),
    baseline: $('#baseline'),
    baselineOut: $('#baselineOut'),
    baselineView: $('#baselineView'),
    costA: $('#costA'), costB: $('#costB'),
    kwhA: $('#kwhA'), kwhB: $('#kwhB'),
    barA: $('#barA'), barB: $('#barB'),
    diffCost: $('#diffCost'), diffSub: $('#diffSub'),
    baseBill: $('#baseBill'), totalA: $('#totalA'), totalB: $('#totalB'),
    paybackLine: $('#paybackLine'), seasonLine: $('#seasonLine'), lowPriceNote: $('#lowPriceNote')
  };

  var HOUR_KEY = 'beforeBuy.humidifier.hours';
  var BASE_KEY = 'beforeBuy.humidifier.baseline';

  function monthsText(months) {
    if (months >= 120) return '약 ' + (months / 12).toFixed(1) + '년';
    if (months < 1) return '약 1개월';
    if (months >= 12) return '약 ' + (months / 12).toFixed(1) + '년';
    return '약 ' + Math.round(months) + '개월';
  }

  function renderCalculator() {
    var hoursEl = calcEls.hours;
    var baselineEl = calcEls.baseline;
    if (!hoursEl || !baselineEl) return;

    var hours = Number(hoursEl.value);
    var baseline = Number(baselineEl.value);

    var kwhA = W_A * hours * DAYS / 1000;
    var kwhB = W_B * hours * DAYS / 1000;
    var baseBill = electricityBill(baseline);
    var addA = electricityBill(baseline + kwhA) - baseBill;
    var addB = electricityBill(baseline + kwhB) - baseBill;
    var diffExact = addB - addA; // DP-XB40SH가 더 쓰는 양

    var costA = round100(addA);
    var costB = round100(addB);
    var diff = round100(diffExact);

    if (calcEls.hoursOut) calcEls.hoursOut.textContent = fmtDuration(hours);
    if (calcEls.baselineOut) calcEls.baselineOut.textContent = fmt(baseline) + 'kWh';
    if (calcEls.baselineView) calcEls.baselineView.textContent = fmt(baseline) + 'kWh';

    if (calcEls.costA) calcEls.costA.textContent = fmt(costA);
    if (calcEls.costB) calcEls.costB.textContent = fmt(costB);
    if (calcEls.kwhA) calcEls.kwhA.textContent = (Math.round(kwhA * 10) / 10).toFixed(1);
    if (calcEls.kwhB) calcEls.kwhB.textContent = (Math.round(kwhB * 10) / 10).toFixed(1);
    if (calcEls.diffCost) calcEls.diffCost.textContent = fmt(diff);
    if (calcEls.diffSub) calcEls.diffSub.textContent = 'DP-XB40SH가 한 달에 약 ' + fmt(diff) + '원 더 써요.';

    if (calcEls.barA) {
      var pctA = addB > 0 ? Math.max(2, Math.min(100, (addA / addB) * 100)) : 0;
      calcEls.barA.style.width = pctA.toFixed(1) + '%';
    }
    if (calcEls.barB) calcEls.barB.style.width = '100%';

    if (calcEls.baseBill) calcEls.baseBill.textContent = fmt(Math.round(baseBill)) + '원';
    if (calcEls.totalA) calcEls.totalA.textContent = '약 ' + fmt(round100(baseBill + addA)) + '원';
    if (calcEls.totalB) calcEls.totalB.textContent = '약 ' + fmt(round100(baseBill + addB)) + '원';

    if (calcEls.paybackLine) {
      if (diffExact > 0) {
        var months = PRICE_GAP / diffExact;
        calcEls.paybackLine.textContent = '가격 차이 ' + fmt(PRICE_GAP) + '원은 이 사용량의 한 달 전기요금 차이(' +
          fmt(diff) + '원)의 ' + monthsText(months) + ' 치예요. DP-XB40SH를 고르면 본체값을 ' + fmt(PRICE_GAP) +
          '원 더 내고, 전기요금도 매달 ' + fmt(diff) + '원 더 내는 셈이에요.';
      } else {
        calcEls.paybackLine.textContent = '이 사용량에서는 두 모델의 전기요금 차이가 거의 없어요.';
      }
    }

    if (calcEls.seasonLine) {
      var seasonDiff = round100(diffExact * 4);
      var seasonTotal = round100(diffExact * 4 + PRICE_GAP);
      calcEls.seasonLine.textContent = '겨울 4개월(약 122일)을 이 사용량으로 쓰면 전기요금 차이가 약 ' +
        fmt(seasonDiff) + '원이에요. 본체 가격 차이 ' + fmt(PRICE_GAP) + '원을 더하면 DP-XB40SH를 고른 집은 RD210보다 약 ' +
        fmt(seasonTotal) + '원을 더 쓰게 돼요.';
    }

    if (calcEls.lowPriceNote && diffExact > 0) {
      var monthsLow = PRICE_GAP_LOW / diffExact;
      calcEls.lowPriceNote.textContent = '듀플렉스가 79,000원이던 12월 초 기준이면 가격 차이는 ' + fmt(PRICE_GAP_LOW) +
        '원으로, 이 사용량의 한 달 전기요금 차이의 ' + monthsText(monthsLow) + ' 치예요.';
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

    // 저장된 값이 있으면 그대로 이어서 사용
    var savedHours = parseInt(readStore(localStorage, HOUR_KEY), 10);
    if (Number.isFinite(savedHours) && savedHours >= 1 && savedHours <= 24) {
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
     4) 쿠팡 파트너스 링크 연결 전 CTA 안내
     - href="#" class="js-cta" 인 버튼은 안내 시트를 띄운다.
     - 간편링크가 연결되면 href를 실제 링크로 바꾸고 js-cta 클래스만 빼면
       이 스크립트가 가로채지 않고 새 탭으로 바로 열린다.
     ------------------------------------------------------------------ */
  var MODEL_COPY = {
    'RD210': {
      name: '홈플래닛 초음파 가습기 4L RD210',
      price: '23,690원'
    },
    'DP-XB40SH': {
      name: '듀플렉스 간편세척 포트형 가열식 가습기 4.5L DP-XB40SH',
      price: '94,000원'
    }
  };

  function initCtaPlaceholder() {
    var sheet = $('#ctaSheet');
    if (!sheet) return;
    var title = $('#ctaSheetTitle');
    var body = $('#ctaSheetBody');
    var backdrop = $('.sheet__backdrop', sheet);
    var closeBtn = $('.sheet__close', sheet);
    var lastFocus = null;

    function open(model) {
      var info = MODEL_COPY[model];
      if (title) title.textContent = (info ? info.name : '선택한 모델') + ' 쿠팡 링크는 아직 준비 중이에요';
      if (body) body.textContent = '지금은 쿠팡 파트너스 링크가 연결되기 전이라 쿠팡으로 이동하지 않아요. 링크가 연결되면 이 버튼으로 바로 이동해요.' +
        (info ? ' (' + info.price + ' · 가격은 실시간으로 바뀔 수 있어요)' : '');
      lastFocus = document.activeElement;
      sheet.hidden = false;
      document.body.classList.add('is-sheet-open');
      if (closeBtn) closeBtn.focus();
    }

    function close() {
      sheet.hidden = true;
      document.body.classList.remove('is-sheet-open');
      if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
    }

    $$('a.js-cta').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var href = a.getAttribute('href') || '';
        if (href.indexOf('http') === 0 && a.classList.contains('js-cta') === false) return;
        e.preventDefault();
        open(a.getAttribute('data-model') || '');
      });
    });

    if (backdrop) backdrop.addEventListener('click', close);
    if (closeBtn) closeBtn.addEventListener('click', close);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !sheet.hidden) close();
    });
  }

  /* ------------------------------------------------------------------
     Init
     ------------------------------------------------------------------ */
  function init() {
    initCalculator();
    initScrollUi();
    initReviewBars();
    initCtaPlaceholder();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
