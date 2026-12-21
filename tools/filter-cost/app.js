/* ==========================================================================
   결제 전에 — 공기청정기 필터 교체·연간 유지비 계산기
   (/tools/filter-cost/)
   - 필터 교체 주기·가격으로 연간 필터값과 3년 필터값 계산
   - 소비전력·하루 사용시간으로 한전 주택용 저압 누진제 전기요금 계산
   - 연간 유지비, 3년 유지비, 3년 총비용(본체 포함)
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var fmt = new Intl.NumberFormat('ko-KR').format;
  var fmt1 = new Intl.NumberFormat('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format;
  var fmt2 = new Intl.NumberFormat('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format;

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

  var DAYS = 30;      // 한 달 30일
  var MONTHS_YEAR = 12;
  var MONTHS_3Y = 36;

  /* 2026-12-20 판매가 기준
     샤오미 AC-M18-SC: 본체 117,800원 · 최대 27W · 정품 AFEP7TFM01 39,900원 · 호환 18,800원
     삼성 AP70F03102RTD: 본체 199,000원 · 26W · 정품 CFX-K100D 39,810원 · 호환 12,250원 */
  var PRESETS = {
    'xm-genuine': { model: 'AC-M18-SC', watt: 27, body: 117800, filter: 39900 },
    'xm-compat': { model: 'AC-M18-SC', watt: 27, body: 117800, filter: 18800 },
    'ss-genuine': { model: 'AP70F03102RTD', watt: 26, body: 199000, filter: 39810 },
    'ss-compat': { model: 'AP70F03102RTD', watt: 26, body: 199000, filter: 12250 }
  };

  function cycleLabel(cycle) {
    if (cycle === 12) return '연 1회(12개월마다)';
    if (cycle === 6) return '6개월마다(연 2회)';
    return cycle + '개월마다(연 ' + fmt1(12 / cycle) + '회)';
  }

  function findModel(watt, body) {
    var keys = Object.keys(PRESETS);
    for (var i = 0; i < keys.length; i++) {
      var p = PRESETS[keys[i]];
      if (p.watt === watt && p.body === body) return p.model;
    }
    return '직접 입력 모델';
  }

  function renderFilter() {
    if (!$('#f-watt')) return;
    var watt = numVal('#f-watt');
    var body = numVal('#f-body');
    var filter = numVal('#f-filter');
    var cycle = numVal('#f-cycle');
    var hours = numVal('#f-hours');
    var base = numVal('#f-base');
    if (cycle < 1) cycle = 1;

    var kwhM = watt * hours * DAYS / 1000;
    var baseBill = electricityBill(base);
    var addM = electricityBill(base + kwhM) - baseBill;     // 한 달 추가 전기요금(정확값)

    var yearElec = round100(addM * MONTHS_YEAR);
    var threeElec = round100(addM * MONTHS_3Y);
    var yearFilter = Math.round(filter * MONTHS_YEAR / cycle);
    var threeFilter = Math.round(filter * MONTHS_3Y / cycle);

    var annual = yearFilter + yearElec;
    var maint3 = threeFilter + threeElec;
    var total3 = body + maint3;
    var share = annual > 0 ? (yearFilter / annual) * 100 : 0;

    var model = findModel(watt, body);

    setText('#f-model', model);
    setText('#f-wattView', fmt(watt) + 'W');
    setText('#f-annual', fmt(annual));
    setText('#f-yearFilter', fmt(yearFilter));
    setText('#f-yearElec', fmt(yearElec));
    setText('#f-filterShare', fmt1(share));
    setText('#f-threeTotal', fmt(total3));
    setText('#f-bodyView', fmt(body));
    setText('#f-maint3View', fmt(maint3));

    var bar = $('#f-barFilter');
    if (bar) bar.style.width = Math.max(2, Math.min(100, share)).toFixed(1) + '%';

    setText('#f-monthly', fmt(Math.round(annual / 12)));
    setText('#f-monthFilter', fmt(Math.round(yearFilter / 12)));
    setText('#f-monthElec', fmt(Math.round(yearElec / 12)));
    setText('#f-dayFilter', fmt(Math.round(yearFilter / 365)));
    setText('#f-dayElec', fmt(Math.round(yearElec / 365)));

    setText('#f-rowFilter', fmt(yearFilter) + '원');
    setText('#f-rowElec', '약 ' + fmt(yearElec) + '원');
    setText('#f-rowAnnual', '약 ' + fmt(annual) + '원');
    setText('#f-rowFilter3', fmt(threeFilter) + '원');
    setText('#f-rowElec3', '약 ' + fmt(threeElec) + '원');
    setText('#f-rowMaint3', '약 ' + fmt(maint3) + '원');
    setText('#f-rowTotal3', '약 ' + fmt(total3) + '원');

    setText('#f-filterNote', '필터 ' + fmt(filter) + '원 · ' + cycleLabel(cycle));
    setText('#f-elecNote', '하루 ' + fmt(hours) + '시간 · 월 ' + fmt2(kwhM) + 'kWh 추가');

    setText('#f-insight', '연간 유지비 약 ' + fmt(annual) + '원 중 필터값이 약 ' + fmt1(share) +
      '%(' + fmt(yearFilter) + '원)를 차지해요. 3년 총비용은 본체값 ' + fmt(body) +
      '원을 포함해 약 ' + fmt(total3) + '원이에요.');
    setText('#f-labelNote', '본체·필터 가격은 2026년 12월 20일 판매가 기준이에요. 샤오미 AC-M18-SC 정품 필터 AFEP7TFM01 39,900원·호환 18,800원, 삼성 AP70F03102RTD 정품 필터 CFX-K100D 39,810원·호환 12,250원.');

    $$('.preset[data-f-preset]').forEach(function (btn) {
      var p = PRESETS[btn.getAttribute('data-f-preset')];
      var same = !!p && p.watt === watt && p.body === body && p.filter === filter;
      btn.setAttribute('aria-pressed', String(same));
    });
    $$('.preset[data-f-cycle]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(Number(btn.getAttribute('data-f-cycle')) === cycle));
    });
  }

  function initFilter() {
    if (!$('#f-watt')) return;
    ['#f-watt', '#f-body', '#f-filter', '#f-cycle', '#f-hours', '#f-base'].forEach(function (sel) {
      var el = $(sel);
      if (el) el.addEventListener('input', renderFilter);
    });

    $$('.preset[data-f-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var p = PRESETS[btn.getAttribute('data-f-preset')];
        if (!p) return;
        var set = function (sel, v) { var el = $(sel); if (el) el.value = String(v); };
        set('#f-watt', p.watt); set('#f-body', p.body); set('#f-filter', p.filter);
        renderFilter();
      });
    });
    $$('.preset[data-f-cycle]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var el = $('#f-cycle');
        if (el) el.value = btn.getAttribute('data-f-cycle');
        renderFilter();
      });
    });

    renderFilter();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initFilter);
  } else {
    initFilter();
  }
})();
