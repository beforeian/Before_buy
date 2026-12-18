/* ==========================================================================
   결제 전에 — 비데 비교 프로토타입 스크립트
   - 전기요금 계산기 (한전 주택용 저압 누진구간 반영)
   - 스티키 최저가 바 · 읽기 진행률 · 목차 스크롤스파이
   - 후기 불만 바 차트 등장 애니메이션
   - 쿠팡 파트너스 CTA 자리 안내 시트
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
  var W_A = 1670;        // S1550AI 소비전력(W)
  var W_B = 870;         // S230A 소비전력(W)
  var DAYS = 30;         // 한 달 30일 기준
  var PRICE_GAP = 79000; // 두 모델 가격 차이(원)
  var S230A_LABEL_KWH = 17.9; // S230A 상세 이미지 에너지 라벨(월간 kWh)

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
  function fmtDuration(m) {
    if (m < 60) return m + '분';
    var h = Math.floor(m / 60);
    var r = m % 60;
    return r ? h + '시간 ' + r + '분' : h + '시간';
  }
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
    costA: $('#costA'), costB: $('#costB'),
    kwhA: $('#kwhA'), kwhB: $('#kwhB'),
    barA: $('#barA'), barB: $('#barB'),
    diffCost: $('#diffCost'), diffSub: $('#diffSub'),
    baseBill: $('#baseBill'), totalA: $('#totalA'), totalB: $('#totalB'),
    paybackLine: $('#paybackLine'), labelCost: $('#labelCost')
  };

  var MIN_KEY = 'beforeBuy.bidet.minutes';
  var BASE_KEY = 'beforeBuy.bidet.baseline';

  function renderCalculator() {
    var minutesEl = calcEls.minutes;
    var baselineEl = calcEls.baseline;
    if (!minutesEl || !baselineEl) return;

    var minutes = Number(minutesEl.value);
    var baseline = Number(baselineEl.value);

    var kwhA = W_A * (minutes / 60) * DAYS / 1000;
    var kwhB = W_B * (minutes / 60) * DAYS / 1000;
    var baseBill = electricityBill(baseline);
    var addA = electricityBill(baseline + kwhA) - baseBill;
    var addB = electricityBill(baseline + kwhB) - baseBill;
    var diffExact = addA - addB; // S1550AI가 더 쓰는 양
    var addLabel = electricityBill(baseline + S230A_LABEL_KWH) - baseBill;

    var costA = round100(addA);
    var costB = round100(addB);
    var diff = round100(diffExact);

    if (calcEls.minutesOut) calcEls.minutesOut.textContent = fmtDuration(minutes);
    if (calcEls.baselineOut) calcEls.baselineOut.textContent = fmt(baseline) + 'kWh';
    if (calcEls.baselineView) calcEls.baselineView.textContent = fmt(baseline) + 'kWh';

    if (calcEls.costA) calcEls.costA.textContent = fmt(costA);
    if (calcEls.costB) calcEls.costB.textContent = fmt(costB);
    if (calcEls.kwhA) calcEls.kwhA.textContent = (Math.round(kwhA * 10) / 10).toFixed(1);
    if (calcEls.kwhB) calcEls.kwhB.textContent = (Math.round(kwhB * 10) / 10).toFixed(1);
    if (calcEls.diffCost) calcEls.diffCost.textContent = fmt(diff);
    if (calcEls.diffSub) calcEls.diffSub.textContent = 'S1550AI가 한 달에 약 ' + fmt(diff) + '원 더 써요.';

    if (calcEls.barA) calcEls.barA.style.width = '100%';
    if (calcEls.barB) {
      var pct = addA > 0 ? Math.max(2, Math.min(100, (addB / addA) * 100)) : 0;
      calcEls.barB.style.width = pct.toFixed(1) + '%';
    }

    if (calcEls.baseBill) calcEls.baseBill.textContent = fmt(Math.round(baseBill)) + '원';
    if (calcEls.totalA) calcEls.totalA.textContent = '약 ' + fmt(round100(baseBill + addA)) + '원';
    if (calcEls.totalB) calcEls.totalB.textContent = '약 ' + fmt(round100(baseBill + addB)) + '원';

    if (calcEls.labelCost) calcEls.labelCost.textContent = fmt(round100(addLabel));

    if (calcEls.paybackLine) {
      var period;
      if (diffExact > 0) {
        var months = PRICE_GAP / diffExact;
        if (months >= 120) period = '약 ' + (months / 12).toFixed(1) + '년';
        else if (months < 1) period = '약 1개월';
        else period = '약 ' + Math.round(months) + '개월';
        calcEls.paybackLine.textContent = '가격 차이 79,000원은 이 사용량의 전기요금 차이로 ' + period +
          '에 해당해요. 두 모델의 가격 차이는 전기요금보다 살균·온수 방식에서 갈려요.';
      } else {
        calcEls.paybackLine.textContent = '두 모델의 가격 차이는 전기요금보다 살균·온수 방식에서 갈려요.';
      }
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

    // 저장된 값이 있으면 그대로 이어서 사용
    var savedMinutes = parseInt(readStore(localStorage, MIN_KEY), 10);
    if (Number.isFinite(savedMinutes) && savedMinutes >= 5 && savedMinutes <= 240) {
      minutesEl.value = String(Math.round(savedMinutes / 5) * 5);
    }
    var savedBaseline = parseInt(readStore(localStorage, BASE_KEY), 10);
    if (Number.isFinite(savedBaseline) && savedBaseline >= 150 && savedBaseline <= 500) {
      baselineEl.value = String(Math.round(savedBaseline / 10) * 10);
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
     2) 프로토타입 안내 바
     ------------------------------------------------------------------ */
  function initProtoBar() {
    var bar = $('#protoBar');
    var close = $('#protoClose');
    if (!bar || !close) return;
    if (readStore(sessionStorage, 'beforeBuy.proto.dismissed') === '1') {
      bar.hidden = true;
      return;
    }
    close.addEventListener('click', function () {
      bar.hidden = true;
      writeStore(sessionStorage, 'beforeBuy.proto.dismissed', '1');
    });
  }

  /* ------------------------------------------------------------------
     3) 읽기 진행률 · 스티키 바 · 목차 스크롤스파이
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
     4) 후기 불만 바 차트 등장 애니메이션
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
     5) 쿠팡 파트너스 CTA 자리 안내 시트
     ------------------------------------------------------------------ */
  var PARTNER_SLOTS = {
    S1550AI: {
      name: 'S1550AI',
      url: 'https://smartstore.naver.com/home_market1/products/6803960927'
    },
    S230A: {
      name: 'S230A',
      url: 'https://smartstore.naver.com/home_market1/products/9988749831'
    }
  };

  function initCtaSheet() {
    var sheet = $('#ctaSheet');
    if (!sheet) return;
    var panel = $('.sheet__panel', sheet);
    var desc = $('#sheetDesc', sheet);
    var link = $('#sheetLink', sheet);
    var lastOpener = null;

    function openSheet(slotKey) {
      var slot = PARTNER_SLOTS[slotKey];
      if (!slot) return;
      lastOpener = document.activeElement;
      if (desc) {
        desc.textContent = slot.name + ' 버튼은 쿠팡 파트너스 추적 링크가 들어갈 자리예요. 아직 쿠팡 파트너스 연동 전이라, 지금은 확인된 판매처(대림바스 비데 전문몰 · 네이버 스마트스토어) 페이지로 연결돼요.';
      }
      if (link) {
        link.href = slot.url;
        link.setAttribute('aria-label', slot.name + ' 확인된 판매처(네이버 스마트스토어)에서 보기');
      }
      sheet.hidden = false;
      document.body.classList.add('is-sheet-open');
      window.setTimeout(function () { if (link) link.focus(); }, 30);
    }

    function closeSheet() {
      if (sheet.hidden) return;
      sheet.hidden = true;
      document.body.classList.remove('is-sheet-open');
      if (lastOpener && typeof lastOpener.focus === 'function') lastOpener.focus();
    }

    $$('.js-cta').forEach(function (el) {
      el.addEventListener('click', function (event) {
        // 파트너스 링크가 실제로 연결되면 js-cta 클래스를 빼거나 data-partner-live="true"를 주면 기본 이동을 그대로 둡니다.
        if (el.getAttribute('data-partner-live') === 'true' && el.getAttribute('href') && el.getAttribute('href') !== '#') return;
        event.preventDefault();
        openSheet(el.getAttribute('data-slot'));
      });
      // <a role="button">도 스페이스 키로 열 수 있게 합니다.
      if (el.tagName === 'A') {
        el.addEventListener('keydown', function (event) {
          if (event.key === ' ' || event.key === 'Spacebar') {
            event.preventDefault();
            el.click();
          }
        });
      }
    });

    $$('[data-close]', sheet).forEach(function (el) {
      el.addEventListener('click', closeSheet);
    });

    document.addEventListener('keydown', function (event) {
      if (sheet.hidden) return;
      if (event.key === 'Escape') {
        closeSheet();
        return;
      }
      if (event.key !== 'Tab' || !panel) return;
      var focusables = $$('a[href], button:not([disabled])', panel).filter(function (el) {
        return el.offsetParent !== null;
      });
      if (!focusables.length) return;
      var first = focusables[0];
      var last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
  }

  /* ------------------------------------------------------------------
     Init
     ------------------------------------------------------------------ */
  function init() {
    initCalculator();
    initProtoBar();
    initScrollUi();
    initReviewBars();
    initCtaSheet();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
