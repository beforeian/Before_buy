/* ==========================================================================
   결제 전에 — 가전 유지비·전기요금 계산기 모음 스크립트
   - 가전 전기요금 계산기 (한전 주택용 저압 누진구간 반영, A vs B 비교)
   - 난방기구 겨울 유지비 비교 계산기 (1·3개월 차이, 총비용 역전 시점)
   - 가습기 물탱크 연속 가동시간 계산기 (수면 8시간 판정, 월 전기요금)
   기존 1~3탄 계산기와 같은 한전 주택용 저압 요금표 함수를 사용합니다.
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var fmt = new Intl.NumberFormat('ko-KR').format;
  var fmt1 = new Intl.NumberFormat('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format;

  /* ------------------------------------------------------------------
     공통: 한전 주택용 저압 요금표 (부가세·전력기금 제외)
     1구간 200kWh 이하 120.0원/kWh + 기본 910원
     2구간 201~400kWh 214.6원/kWh + 기본 1,600원
     3구간 400kWh 초과 307.3원/kWh + 기본 7,300원
     ------------------------------------------------------------------ */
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

  function tierName(kwh) {
    if (kwh <= 200) return '1구간';
    if (kwh <= 400) return '2구간';
    return '3구간';
  }

  function numVal(sel) {
    var el = $(sel);
    if (!el) return 0;
    var v = parseFloat(String(el.value).replace(/,/g, ''));
    if (!isFinite(v) || v < 0) return 0;
    var max = parseFloat(el.getAttribute('max'));
    if (isFinite(max) && v > max) v = max;
    return v;
  }

  function setText(sel, text) {
    var el = $(sel);
    if (el) el.textContent = text;
  }

  function setHidden(sel, hidden) {
    var el = $(sel);
    if (el) el.hidden = hidden;
  }

  function setMeters(barA, barB, addA, addB) {
    var max = Math.max(addA, addB);
    var pct = function (v) {
      if (!(v > 0) || !(max > 0)) return 0;
      return Math.max(2, Math.min(100, (v / max) * 100));
    };
    var a = $(barA), b = $(barB);
    if (a) a.style.width = pct(addA).toFixed(1) + '%';
    if (b) b.style.width = pct(addB).toFixed(1) + '%';
  }

  /* ------------------------------------------------------------------
     1) 가전 전기요금 계산기
     ------------------------------------------------------------------ */
  var pEls = null;

  function renderPower() {
    if (!pEls) return;
    var wattA = numVal('#p-wattA');
    var hours = numVal('#p-hours');
    var days = numVal('#p-days');
    var base = numVal('#p-base');
    var compare = pEls.compare.checked;
    var wattB = numVal('#p-wattB');

    var kwhA = wattA * hours * days / 1000;
    var baseBill = electricityBill(base);
    var addA = electricityBill(base + kwhA) - baseBill;

    setText('#p-wattAView', fmt(wattA) + 'W');
    setText('#p-costA', fmt(round100(addA)));
    setText('#p-kwhA', fmt1(kwhA));
    setText('#p-baseBill', fmt(Math.round(baseBill)) + '원');
    setText('#p-totalA', '약 ' + fmt(round100(baseBill + addA)) + '원');
    setText('#p-yearA', '약 ' + fmt(round100(addA * 12)) + '원');
    setText('#p-tierNote', '기존 ' + fmt(base) + 'kWh(' + tierName(base) + ') → 제품 A 사용 후 ' +
      fmt1(base + kwhA) + 'kWh(' + tierName(base + kwhA) + ')');

    if (compare) {
      var kwhB = wattB * hours * days / 1000;
      var addB = electricityBill(base + kwhB) - baseBill;
      setText('#p-wattBView', fmt(wattB) + 'W');
      setText('#p-costB', fmt(round100(addB)));
      setText('#p-kwhB', fmt1(kwhB));
      setText('#p-totalB', '약 ' + fmt(round100(baseBill + addB)) + '원');
      setText('#p-yearB', '약 ' + fmt(round100(addB * 12)) + '원');

      var diff = addA - addB;
      var absDiff = Math.abs(diff);
      setText('#p-diff', fmt(round100(absDiff)));
      if (absDiff < 0.01) {
        setText('#p-diffSub', '두 제품의 한 달 전기요금 차이가 거의 없어요.');
      } else {
        setText('#p-diffSub', (diff > 0 ? '제품 A' : '제품 B') + '가 한 달에 약 ' +
          fmt(round100(absDiff)) + '원 더 써요. 1년이면 약 ' + fmt(round100(absDiff * 12)) + '원 차이예요.');
      }

      setHidden('#p-bField', false);
      setHidden('#p-cardB', false);
      setHidden('#p-diffBox', false);
      setHidden('#p-totalBRow', false);
      setHidden('#p-yearBRow', false);
      setMeters('#p-barA', '#p-barB', addA, addB);

      setText('#p-insight', '제품 A는 한 달에 ' + fmt1(kwhA) + 'kWh, 제품 B는 ' + fmt1(kwhB) +
        'kWh를 더 써요. 기존 ' + fmt(base) + 'kWh에 더하면 A는 ' + fmt1(base + kwhA) + 'kWh(' +
        tierName(base + kwhA) + '), B는 ' + fmt1(base + kwhB) + 'kWh(' + tierName(base + kwhB) +
        ') 단가가 적용돼요.');
    } else {
      setHidden('#p-bField', true);
      setHidden('#p-cardB', true);
      setHidden('#p-diffBox', true);
      setHidden('#p-totalBRow', true);
      setHidden('#p-yearBRow', true);
      setMeters('#p-barA', '#p-barB', addA, 0);

      setText('#p-insight', '제품 A를 하루 ' + fmt(hours) + '시간씩 ' + fmt(days) + '일 쓰면 한 달에 ' +
        fmt1(kwhA) + 'kWh를 더 써요. 기존 ' + fmt(base) + 'kWh에 더하면 ' + fmt1(base + kwhA) +
        'kWh로 ' + tierName(base + kwhA) + ' 단가가 적용돼요.');
    }

    $$('.preset[data-p-hours]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(Number(btn.getAttribute('data-p-hours')) === hours));
    });
  }

  function initPower() {
    if (!$('#p-wattA')) return;
    pEls = { compare: $('#p-compare') };
    ['#p-wattA', '#p-hours', '#p-days', '#p-base', '#p-wattB'].forEach(function (sel) {
      var el = $(sel);
      if (el) el.addEventListener('input', renderPower);
    });
    if (pEls.compare) pEls.compare.addEventListener('change', renderPower);
    $$('.preset[data-p-hours]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var h = $('#p-hours');
        if (h) h.value = btn.getAttribute('data-p-hours');
        renderPower();
      });
    });
    renderPower();
  }

  /* ------------------------------------------------------------------
     2) 난방기구 겨울 유지비 비교 계산기
     ------------------------------------------------------------------ */
  var HEAT_DAYS = 30;     // 한 달 30일
  var HEAT_MONTHS = 3;    // 한 겨울 3개월(90일)

  function monthsText(months) {
    if (months < 1) return Math.max(1, Math.round(months * 30)) + '일';
    if (months >= 12) return (Math.round((months / 12) * 10) / 10) + '년';
    return (Math.round(months * 10) / 10) + '개월';
  }

  function renderHeating() {
    if (!$('#h-wattA')) return;
    var wattA = numVal('#h-wattA');
    var priceA = numVal('#h-priceA');
    var wattB = numVal('#h-wattB');
    var priceB = numVal('#h-priceB');
    var hours = numVal('#h-hours');
    var base = numVal('#h-base');

    var kwhA = wattA * hours * HEAT_DAYS / 1000;
    var kwhB = wattB * hours * HEAT_DAYS / 1000;
    var baseBill = electricityBill(base);
    var addA = electricityBill(base + kwhA) - baseBill;
    var addB = electricityBill(base + kwhB) - baseBill;

    setText('#h-wattAView', fmt(wattA) + 'W');
    setText('#h-wattBView', fmt(wattB) + 'W');
    setText('#h-costA', fmt(round100(addA)));
    setText('#h-costB', fmt(round100(addB)));
    setText('#h-kwhA', fmt1(kwhA));
    setText('#h-kwhB', fmt1(kwhB));
    setMeters('#h-barA', '#h-barB', addA, addB);

    setText('#h-tierNote', '기존 ' + fmt(base) + 'kWh(' + tierName(base) + ') → A 사용 후 ' +
      fmt1(base + kwhA) + 'kWh(' + tierName(base + kwhA) + ') · B 사용 후 ' +
      fmt1(base + kwhB) + 'kWh(' + tierName(base + kwhB) + ')');

    var diff = addA - addB;
    var absDiff = Math.abs(diff);
    setText('#h-diffMonth', fmt(round100(absDiff)));
    if (absDiff < 0.01) {
      setText('#h-diffSub', '두 제품의 한 달 전기요금이 같아요.');
    } else {
      setText('#h-diffSub', (diff > 0 ? '제품 A' : '제품 B') + '가 한 달에 약 ' +
        fmt(round100(absDiff)) + '원 더 써요. 한 겨울(' + HEAT_MONTHS + '개월·' + (HEAT_DAYS * HEAT_MONTHS) +
        '일)이면 약 ' + fmt(round100(absDiff * HEAT_MONTHS)) + '원 차이예요.');
    }

    var threeA = addA * HEAT_MONTHS;
    var threeB = addB * HEAT_MONTHS;
    var totalA = priceA + threeA;
    var totalB = priceB + threeB;

    setText('#h-threeA', '약 ' + fmt(round100(threeA)) + '원');
    setText('#h-threeB', '약 ' + fmt(round100(threeB)) + '원');
    setText('#h-totalA', '약 ' + fmt(Math.round(totalA)) + '원');
    setText('#h-totalB', '약 ' + fmt(Math.round(totalB)) + '원');
    setText('#h-priceANote', fmt(Math.round(priceA)) + '원 + 3개월 전기요금');
    setText('#h-priceBNote', fmt(Math.round(priceB)) + '원 + 3개월 전기요금');

    // 제품가 + 전기요금 총비용이 언제 역전되는지: priceA + addA·t = priceB + addB·t
    var denom = addA - addB;
    var numer = priceB - priceA;
    var crossoverText;
    if (Math.abs(denom) < 1e-9) {
      if (Math.abs(priceA - priceB) < 1e-9) {
        crossoverText = '두 제품의 제품 가격과 한 달 전기요금이 같아 총비용 차이가 없어요.';
      } else {
        crossoverText = '두 제품의 한 달 전기요금이 같아서 제품 가격이 더 싼 ' +
          (priceA < priceB ? '제품 A' : '제품 B') + '가 항상 유리해요. 역전 시점은 없어요.';
      }
    } else if (numer / denom > 0) {
      var longRunner = addA < addB ? '제품 A' : '제품 B';
      var upfront = priceA < priceB ? '제품 A' : '제품 B';
      crossoverText = upfront + '는 본체값이 ' + fmt(Math.round(Math.abs(priceA - priceB))) +
        '원 더 싸지만 한 달 전기요금이 ' + fmt(round100(Math.abs(denom))) + '원 더 나와요. 약 ' +
        monthsText(numer / denom) + ' 뒤에 ' + longRunner +
        '의 총비용(제품가+전기요금)이 더 낮아져 역전돼요.';
    } else if (priceA <= priceB && addA <= addB) {
      crossoverText = '제품 A는 제품 가격도 더 싸고 한 달 전기요금도 더 적게 나와요. 어느 사용량에서도 총비용이 더 낮아 역전 시점은 없어요.';
    } else if (priceB <= priceA && addB <= addA) {
      crossoverText = '제품 B는 제품 가격도 더 싸고 한 달 전기요금도 더 적게 나와요. 어느 사용량에서도 총비용이 더 낮아 역전 시점은 없어요.';
    } else {
      crossoverText = '이 조건에서는 총비용 역전 시점이 없어요.';
    }
    setText('#h-crossover', crossoverText);
    setText('#h-summary', '한 겨울(' + HEAT_MONTHS + '개월·' + (HEAT_DAYS * HEAT_MONTHS) +
      '일)을 이 사용량으로 쓰면 전기요금 차이는 약 ' + fmt(round100(absDiff * HEAT_MONTHS)) +
      '원이에요. 제품가에 3개월 전기요금을 더한 총비용은 제품 A 약 ' + fmt(Math.round(totalA)) +
      '원, 제품 B 약 ' + fmt(Math.round(totalB)) + '원이에요.');
  }

  function initHeating() {
    if (!$('#h-wattA')) return;
    ['#h-wattA', '#h-priceA', '#h-wattB', '#h-priceB', '#h-hours', '#h-base'].forEach(function (sel) {
      var el = $(sel);
      if (el) el.addEventListener('input', renderHeating);
    });

    var presets = {
      heater: { wattA: 2000, priceA: 39990, wattB: 1000, priceB: 29990, hours: 4, base: 250 },
      low: { wattA: 1400, priceA: 39990, wattB: 500, priceB: 29990, hours: 4, base: 250 }
    };
    $$('.preset[data-h-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var p = presets[btn.getAttribute('data-h-preset')];
        if (!p) return;
        var set = function (sel, v) { var el = $(sel); if (el) el.value = String(v); };
        set('#h-wattA', p.wattA); set('#h-priceA', p.priceA);
        set('#h-wattB', p.wattB); set('#h-priceB', p.priceB);
        set('#h-hours', p.hours); set('#h-base', p.base);
        renderHeating();
      });
    });
    renderHeating();
  }

  /* ------------------------------------------------------------------
     3) 가습기 물탱크 연속 가동시간 계산기
     ------------------------------------------------------------------ */
  var HUM_DAYS = 30;
  var SLEEP_HOURS = 8;

  function renderHumidifier() {
    if (!$('#m-tank')) return;
    var tank = numVal('#m-tank');
    var rate = numVal('#m-rate');
    var watt = numVal('#m-watt');
    var hours = numVal('#m-hours');
    var base = numVal('#m-base');

    var run = rate > 0 ? (tank * 1000) / rate : 0;   // 1회 급수 최대 가동시간(h)
    var dailyUse = (rate * hours) / 1000;            // 하루 물 사용량(L)

    setText('#m-run', fmt1(run));
    setText('#m-tankView', fmt(tank));
    setText('#m-rateView', fmt(rate));
    setText('#m-dailyUse', fmt1(dailyUse) + 'L');

    var sleepEl = $('#m-sleep');
    if (rate <= 0 || tank <= 0) {
      setText('#m-sleep', '물탱크 용량과 시간당 분무량을 입력하면 8시간 수면 가동 가능 여부를 알려 드려요.');
      if (sleepEl) sleepEl.classList.add('is-warn');
    } else if (run >= SLEEP_HOURS) {
      var left = Math.max(0, tank - (SLEEP_HOURS * rate) / 1000);
      setText('#m-sleep', '8시간 수면 가동 가능 — 8시간 가동 후 물통에 약 ' + fmt1(left) + 'L 남아요.');
      if (sleepEl) sleepEl.classList.remove('is-warn');
    } else {
      var shortage = (SLEEP_HOURS * rate) / 1000 - tank;
      setText('#m-sleep', '8시간 수면에는 물이 부족해요 — 1회 급수로 약 ' + fmt1(run) +
        '시간까지 가요. 8시간을 채우려면 약 ' + fmt1(shortage) + 'L가 더 필요해요.');
      if (sleepEl) sleepEl.classList.add('is-warn');
    }

    var refills = 0;
    if (run > 0) {
      refills = Math.max(0, Math.ceil((hours / run) - 1e-9) - 1);
    }
    setText('#m-refills', run > 0 ? refills + '회' : '-');

    var kwh = watt * hours * HUM_DAYS / 1000;
    var baseBill = electricityBill(base);
    var add = electricityBill(base + kwh) - baseBill;
    setText('#m-cost', '약 ' + fmt(round100(add)) + '원');
    setText('#m-total', '약 ' + fmt(round100(baseBill + add)) + '원');
    setText('#m-insight', '물통 ' + fmt(tank) + 'L에 시간당 ' + fmt(rate) + 'mL를 뿜으면 한 번 급수로 최대 ' +
      fmt1(run) + '시간 가동할 수 있어요. 하루 ' + fmt(hours) + '시간, 월 30일 기준 전기요금은 한 달 약 ' +
      fmt(round100(add)) + '원이에요.');
  }

  function initHumidifier() {
    if (!$('#m-tank')) return;
    ['#m-tank', '#m-rate', '#m-watt', '#m-hours', '#m-base'].forEach(function (sel) {
      var el = $(sel);
      if (el) el.addEventListener('input', renderHumidifier);
    });

    var presets = {
      xb40: { tank: 4.5, rate: 366, watt: 300 },
      rd210: { tank: 4, rate: 250, watt: 18 }
    };
    $$('.preset[data-m-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var p = presets[btn.getAttribute('data-m-preset')];
        if (!p) return;
        var set = function (sel, v) { var el = $(sel); if (el) el.value = String(v); };
        set('#m-tank', p.tank); set('#m-rate', p.rate); set('#m-watt', p.watt);
        renderHumidifier();
      });
    });
    renderHumidifier();
  }

  /* ------------------------------------------------------------------
     Init
     ------------------------------------------------------------------ */
  function init() {
    initPower();
    initHeating();
    initHumidifier();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
