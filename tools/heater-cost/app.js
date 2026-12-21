/* ==========================================================================
   결제 전에 — 겨울 난방기구 전기세 계산기 (/tools/heater-cost/)
   - 온풍기·전기히터·탄소매트 소비전력 빠른 입력
   - 한 달·한 겨울(3개월·90일) 전기요금, 제품가 포함 총비용 역전 시점
   - 한국전력 주택용 저압 누진제(부가세·전력기금 제외) 반영
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var fmt = new Intl.NumberFormat('ko-KR').format;
  var fmt1 = new Intl.NumberFormat('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format;

  /* 한전 주택용 저압 요금표 (부가세·전력기금 제외) */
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
    var raw = String(el.value).replace(/,/g, '').trim();
    if (raw === '') return 0;
    var v = parseFloat(raw);
    if (!isFinite(v) || v < 0) return 0;
    var max = parseFloat(el.getAttribute('max'));
    if (isFinite(max) && v > max) v = max;
    return v;
  }

  function setText(sel, text) {
    var el = $(sel);
    if (el) el.textContent = text;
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
    var hasPrices = priceA > 0 && priceB > 0;

    setText('#h-threeA', '약 ' + fmt(round100(threeA)) + '원');
    setText('#h-threeB', '약 ' + fmt(round100(threeB)) + '원');
    var dispTotalA = priceA > 0 ? Math.round(totalA) : round100(totalA);
    var dispTotalB = priceB > 0 ? Math.round(totalB) : round100(totalB);
    setText('#h-totalA', '약 ' + fmt(dispTotalA) + '원');
    setText('#h-totalB', '약 ' + fmt(dispTotalB) + '원');
    setText('#h-priceANote', priceA > 0 ? fmt(Math.round(priceA)) + '원 + 3개월 전기요금' : '제품 가격 미입력 · 3개월 전기요금만');
    setText('#h-priceBNote', priceB > 0 ? fmt(Math.round(priceB)) + '원 + 3개월 전기요금' : '제품 가격 미입력 · 3개월 전기요금만');

    // 제품가 + 전기요금 총비용이 언제 역전되는지: priceA + addA·t = priceB + addB·t
    var denom = addA - addB;
    var numer = priceB - priceA;
    var crossoverText;
    if (!hasPrices) {
      crossoverText = '제품 A와 B의 가격을 모두 넣으면 본체값과 전기요금을 더한 총비용이 언제 역전되는지 계산해요.';
    } else if (Math.abs(denom) < 1e-9) {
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

    if (hasPrices) {
      setText('#h-summary', '한 겨울(' + HEAT_MONTHS + '개월·' + (HEAT_DAYS * HEAT_MONTHS) +
        '일)을 이 사용량으로 쓰면 전기요금 차이는 약 ' + fmt(round100(absDiff * HEAT_MONTHS)) +
        '원이에요. 제품가에 3개월 전기요금을 더한 총비용은 제품 A 약 ' + fmt(dispTotalA) +
        '원, 제품 B 약 ' + fmt(dispTotalB) + '원이에요.');
    } else {
      setText('#h-summary', '한 겨울(' + HEAT_MONTHS + '개월·' + (HEAT_DAYS * HEAT_MONTHS) +
        '일)을 이 사용량으로 쓰면 전기요금 차이는 약 ' + fmt(round100(absDiff * HEAT_MONTHS)) +
        '원이에요. 제품 가격을 넣으면 본체값까지 더한 총비용도 비교해 드려요.');
    }

    $$('.preset[data-h-type]').forEach(function (btn) {
      var target = btn.getAttribute('data-h-type');
      var watt = Number(btn.getAttribute('data-h-watt'));
      var current = target === 'b' ? wattB : wattA;
      btn.setAttribute('aria-pressed', String(watt === current));
    });
  }

  function initHeating() {
    if (!$('#h-wattA')) return;
    ['#h-wattA', '#h-priceA', '#h-wattB', '#h-priceB', '#h-hours', '#h-base'].forEach(function (sel) {
      var el = $(sel);
      if (el) el.addEventListener('input', renderHeating);
    });

    var presets = {
      dq: { wattA: 2000, priceA: 39990, wattB: 1000, priceB: 29990, hours: 4, base: 250 },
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

    $$('.preset[data-h-type]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var target = btn.getAttribute('data-h-type');
        var wattSel = target === 'b' ? '#h-wattB' : '#h-wattA';
        var priceSel = target === 'b' ? '#h-priceB' : '#h-priceA';
        var w = $(wattSel), pr = $(priceSel);
        if (w) w.value = btn.getAttribute('data-h-watt');
        if (pr) pr.value = '';   // 기기 종류를 바꾸면 이전 기기의 가격은 지워요
        renderHeating();
      });
    });

    renderHeating();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initHeating);
  } else {
    initHeating();
  }
})();
