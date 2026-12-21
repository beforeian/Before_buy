/* ==========================================================================
   결제 전에 — 가전 전기요금·누진세 계산기 (/tools/electricity-bill/)
   - 한국전력 주택용 저압 누진제(부가세·전력기금 제외) 반영
   - 제품 A 월 추가 전기요금·연간 예상 요금, 제품 B 비교
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var fmt = new Intl.NumberFormat('ko-KR').format;
  var fmt1 = new Intl.NumberFormat('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format;

  /* 한전 주택용 저압 요금표 (부가세·전력기금 제외)
     1구간 200kWh 이하 120.0원/kWh + 기본 910원
     2구간 201~400kWh 214.6원/kWh + 기본 1,600원
     3구간 400kWh 초과 307.3원/kWh + 기본 7,300원 */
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

  var compareEl = null;

  function renderPower() {
    if (!compareEl) return;
    var wattA = numVal('#p-wattA');
    var hours = numVal('#p-hours');
    var days = numVal('#p-days');
    var base = numVal('#p-base');
    var compare = compareEl.checked;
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
    $$('.preset[data-p-watt]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(Number(btn.getAttribute('data-p-watt')) === wattA));
    });
  }

  function initPower() {
    compareEl = $('#p-compare');
    if (!$('#p-wattA') || !compareEl) return;
    ['#p-wattA', '#p-hours', '#p-days', '#p-base', '#p-wattB'].forEach(function (sel) {
      var el = $(sel);
      if (el) el.addEventListener('input', renderPower);
    });
    compareEl.addEventListener('change', renderPower);
    $$('.preset[data-p-hours]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var h = $('#p-hours');
        if (h) h.value = btn.getAttribute('data-p-hours');
        renderPower();
      });
    });
    $$('.preset[data-p-watt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var w = $('#p-wattA');
        if (w) w.value = btn.getAttribute('data-p-watt');
        renderPower();
      });
    });
    renderPower();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPower);
  } else {
    initPower();
  }
})();
