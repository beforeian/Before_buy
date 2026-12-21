/* ==========================================================================
   결제 전에 — 가습기 물탱크 가동시간·물보충 횟수 계산기
   (/tools/humidifier-runtime/)
   - 1회 급수 최대 가동시간, 8시간 수면 가동 가능 여부
   - 하루 물 사용량·물보충 횟수, 한 달 전기요금(한전 주택용 저압 누진제)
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
    setText('#m-hoursView', fmt(hours));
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

    $$('.preset[data-m-preset]').forEach(function (btn) {
      var p = PRESETS[btn.getAttribute('data-m-preset')];
      var same = !!p && p.tank === tank && p.rate === rate && p.watt === watt;
      btn.setAttribute('aria-pressed', String(same));
    });
  }

  var PRESETS = {
    xb40: { tank: 4.5, rate: 366, watt: 300 },   // 듀플렉스 DP-XB40SH (4.5L·최대 366mL/h·300W)
    rd210: { tank: 4, rate: 250, watt: 18 }       // 홈플래닛 RD210 (4L·최대 16시간 → 250mL/h·18W)
  };

  function initHumidifier() {
    if (!$('#m-tank')) return;
    ['#m-tank', '#m-rate', '#m-watt', '#m-hours', '#m-base'].forEach(function (sel) {
      var el = $(sel);
      if (el) el.addEventListener('input', renderHumidifier);
    });

    $$('.preset[data-m-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var p = PRESETS[btn.getAttribute('data-m-preset')];
        if (!p) return;
        var set = function (sel, v) { var el = $(sel); if (el) el.value = String(v); };
        set('#m-tank', p.tank); set('#m-rate', p.rate); set('#m-watt', p.watt);
        renderHumidifier();
      });
    });
    renderHumidifier();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initHumidifier);
  } else {
    initHumidifier();
  }
})();
