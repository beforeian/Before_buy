/* ==========================================================================
   결제 전에 — 우리 집 평수별 가전 용량 판정기
   (/tools/room-sizing/)
   - 공기청정기: 적정 CADR(㎥/h)·표준사용면적(㎡)
     (KS C 9314:2019 표준사용면적 = 7.7 × 청정화능력(㎥/min), 천장 2.4m 기준)
   - 제습기: 적정 일일 제습량(L/일)
     (한국공기청정협회 실내용 제습기 단체표준 서울 기준 아파트 0.232·주택 0.309L/㎡·일)
   - 에어컨: 적정 냉방능력(kW·BTU/h·평형) (평당 400W 관행)
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var fmt0 = new Intl.NumberFormat('ko-KR').format;
  var fmt1 = new Intl.NumberFormat('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format;
  var fmt2 = new Intl.NumberFormat('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format;

  var PYEONG = 3.305785;                          // 1평 = 3.305785㎡
  var AIR_K = 60 / 7.7;                           // 7.7 × 청정화능력(㎥/min) → ㎥/h per ㎡ (천장 2.4m)
  var AIR_REF_H = 2.4;
  var AIR_MARGIN_LOW = 1.3;                       // 한국소비자원 권장 (사용 공간의 130%)
  var AIR_MARGIN_MID = 1.4;                       // 계산기 대표값
  var AIR_MARGIN_HIGH = 1.5;                      // 공기청정기협회·업계 여유
  var AIR_COND = { normal: 1.0, sun: 1.0, cond: 1.1 };
  var AIR_XIAOMI_CADR = 230;                      // 샤오미 4 컴팩트 AC-M18-SC
  var AIR_XIAOMI_STD = AIR_XIAOMI_CADR / AIR_K;   // 29.5㎡ (표준사용면적 환산)
  var AIR_SAMSUNG_CLAIM = 33.1;                   // 삼성 블루스카이 3100 표기 사용면적

  var DEHUM_COEF = { apt: 0.232, house: 0.309 };  // L/㎡·일 (서울 기준)
  var DEHUM_COND = { normal: 1.0, sun: 1.0, cond: 1.3 };
  var DEHUM_LAUNDRY = 1.25;

  var AC_W_PER_PYEONG = 400;                      // W/평 (국내 평형 환산 관행)
  var AC_REF_H = 2.4;
  var AC_COND = { normal: 1.0, sun: 1.15, cond: 1.05 };
  var AC_FLOOR = { normal: 1.0, top: 1.15 };
  var BTU_PER_KW = 3412.142;

  var HOME_LABEL = { apt: '아파트', house: '주택·빌라' };
  var FLOOR_LABEL = { normal: '일반층', top: '최상층·옥탑' };
  var COND_LABEL = { normal: '일반', sun: '햇빛 강함', cond: '결로 많음' };

  function trim1(n) { return String(Math.round(n * 10) / 10); }
  function fmtPyeong(p) {
    return (Math.abs(p - Math.round(p)) < 0.05) ? fmt0(Math.round(p)) : fmt1(p);
  }
  function round10(n) { return Math.round(n / 10) * 10; }
  function areaText(m2) { return fmtPyeong(m2 / PYEONG) + '평 · ' + fmt1(m2) + '㎡'; }

  function setText(sel, text) {
    var el = $(sel);
    if (el) el.textContent = text;
  }

  function compute(s) {
    var areaM2 = s.areaM2;
    var pyeong = areaM2 / PYEONG;
    var ceil = s.ceiling;
    var cond = s.cond;

    /* 공기청정기 */
    var airCeilF = ceil / AIR_REF_H;
    var airCondF = AIR_COND[cond] || 1;
    var airBase = areaM2 * airCeilF * airCondF * AIR_K;
    var airLow = airBase * AIR_MARGIN_LOW;
    var airMid = airBase * AIR_MARGIN_MID;
    var airHigh = airBase * AIR_MARGIN_HIGH;
    var airStdBase = areaM2 * airCeilF * airCondF;
    var stdLow = airStdBase * AIR_MARGIN_LOW;
    var stdMid = airStdBase * AIR_MARGIN_MID;
    var stdHigh = airStdBase * AIR_MARGIN_HIGH;

    /* 제습기 */
    var dehumCoef = DEHUM_COEF[s.home] || DEHUM_COEF.apt;
    var dehumCeilF = ceil / AIR_REF_H;
    var dehumBase = areaM2 * dehumCeilF * dehumCoef;
    var dehumCondF = DEHUM_COND[cond] || 1;
    var dehumLaundryF = s.laundry ? DEHUM_LAUNDRY : 1;
    var dehumFinal = dehumBase * dehumCondF * dehumLaundryF;
    var dehumSize = Math.ceil(dehumFinal - 1e-9);

    /* 에어컨 */
    var acCeilF = Math.max(1, ceil / AC_REF_H);
    var acCondF = AC_COND[cond] || 1;
    var acFloorF = AC_FLOOR[s.floor] || 1;
    var acStdW = pyeong * AC_W_PER_PYEONG;
    var acW = acStdW * acCeilF * acCondF * acFloorF;
    var acKw = acW / 1000;
    var acBtu = acKw * BTU_PER_KW;
    var acPyeong = acW / AC_W_PER_PYEONG;
    var acClass = Math.ceil(acPyeong - 1e-9);

    return {
      areaM2: areaM2,
      pyeong: pyeong,
      ceil: ceil,
      cond: cond,
      air: {
        base: airBase, low: airLow, mid: airMid, high: airHigh,
        stdLow: stdLow, stdMid: stdMid, stdHigh: stdHigh,
        volume: areaM2 * ceil, condF: airCondF, ceilF: airCeilF
      },
      dehum: {
        coef: dehumCoef, base: dehumBase, condF: dehumCondF, laundryF: dehumLaundryF,
        final: dehumFinal, size: dehumSize, ceilF: dehumCeilF
      },
      ac: {
        stdW: acStdW, w: acW, kw: acKw, btu: round10(acBtu), pyeong: acPyeong,
        klass: acClass, ceilF: acCeilF, condF: acCondF, floorF: acFloorF
      }
    };
  }

  /* 브라우저 기본값 — HTML의 입력값과 같음 */
  var state = {
    unit: 'pyeong',
    areaM2: 10 * PYEONG,
    ceiling: 2.4,
    cond: 'normal',
    purpose: 'air',
    home: 'apt',
    floor: 'normal',
    laundry: false
  };

  var PANELS = {
    air: ['rs-panel-air', 'rs-recoAir'],
    dehum: ['rs-panel-dehum', 'rs-recoDehum'],
    ac: ['rs-panel-ac', 'rs-recoAc']
  };

  function airMatchText(s, r) {
    var adj = s.areaM2 * (s.ceiling / AIR_REF_H) * (AIR_COND[s.cond] || 1);
    var xStd = AIR_XIAOMI_STD;                    // 29.5㎡
    var x13 = xStd / AIR_MARGIN_LOW;              // 22.7㎡
    var x15 = xStd / AIR_MARGIN_HIGH;             // 19.7㎡
    var label = fmtPyeong(s.areaM2 / PYEONG) + '평(' + fmt1(s.areaM2) + '㎡)';
    var t;
    if (adj <= x15) {
      t = label + '에는 샤오미 4 컴팩트(230㎥/h)가 1.5배 여유 기준까지 맞아요. 제조사 적정 청정 16~27㎡(5~8평) 안에 들어요.';
    } else if (adj <= x13) {
      t = label + '에는 샤오미 4 컴팩트(230㎥/h)가 1.3배 권장(한국소비자원 기준)까지 맞아요.';
    } else if (adj <= xStd) {
      t = label + '에는 샤오미 4 컴팩트(230㎥/h)가 표준 사용면적(29.5㎡)까지는 들어요. 1.3배 여유 기준에는 살짝 부족하니, 예민하면 삼성 블루스카이 3100이나 한 등급 위를 보세요.';
    } else if (adj <= AIR_SAMSUNG_CLAIM) {
      t = label + '에는 삼성 블루스카이 3100(표기 33.1㎡·권장 22.1㎡)이 표기 면적 안에 들어요. 다만 1.3~1.5배 여유 기준에는 부족해요.';
    } else {
      t = label + '는 두 제품 한 대의 표기 사용면적(최대 33.1㎡)을 넘어요. 20평 이상 거실이면 더 큰 CADR 제품이나 2대 분산이 필요해요.';
    }
    var notes = [];
    if (Math.abs(s.ceiling - AIR_REF_H) > 0.001) notes.push('천장 ' + trim1(s.ceiling) + 'm');
    if (s.cond === 'cond') notes.push('결로 ×1.1');
    if (notes.length) t += ' (' + notes.join('·') + ' 기준)';
    return t;
  }

  function dehumMatchText(s, r) {
    var flags = [];
    if (s.cond === 'cond') flags.push('결로 보정');
    if (s.laundry) flags.push('빨래 건조 겸용');
    if (Math.abs(s.ceiling - 2.4) > 0.01) flags.push('천장 ' + trim1(s.ceiling) + 'm');
    var flagTxt = flags.length ? ' · ' + flags.join(' · ') : '';
    return areaText(s.areaM2) + ' ' + HOME_LABEL[s.home] + flagTxt + ' 기준 적정 일일 제습량은 약 ' +
      fmt1(r.dehum.final) + 'L/일이에요. 표기 제습량 ' + fmt0(r.dehum.size) +
      'L/일급 이상 제품이 맞아요. 제품별 1일 제습량·소비전력·소음을 비교한 가이드는 준비 중(곧 발행)이에요.';
  }

  function acMatchText(s, r) {
    var flags = [];
    if (s.cond !== 'normal') flags.push(COND_LABEL[s.cond]);
    if (s.floor === 'top') flags.push('최상층·옥탑');
    if (Math.abs(s.ceiling - 2.4) > 0.01) flags.push('천장 ' + trim1(s.ceiling) + 'm');
    var flagTxt = flags.length ? ' · ' + flags.join(' · ') : '';
    return areaText(s.areaM2) + flagTxt + ' 기준 적정 냉방능력은 ' + fmt1(r.ac.kw) + 'kW(' +
      fmt0(r.ac.btu) + 'BTU/h), 400W/평 환산으로 ' + fmt0(r.ac.klass) +
      '평형급 이상이에요. 제품별 냉방능력·소비전력·소음을 비교한 가이드는 준비 중(곧 발행)이에요.';
  }

  function render() {
    if (!$('#rs-area')) return;

    var s = state;
    var r = compute(s);
    var air = r.air;
    var dehum = r.dehum;
    var ac = r.ac;
    var condTxt = COND_LABEL[s.cond] || '일반';
    var condSuffix = s.cond === 'normal' ? '' : ' · ' + condTxt + ' 보정';

    /* 입력 컨트롤 동기화 */
    var unit = s.unit;
    var input = $('#rs-area');
    var range = $('#rs-areaRange');
    if (input) {
      input.min = unit === 'pyeong' ? '5' : '16.5';
      input.max = unit === 'pyeong' ? '40' : '132.3';
      input.step = unit === 'pyeong' ? '0.1' : '0.1';
      if (document.activeElement !== input) {
        input.value = unit === 'pyeong' ? trim1(r.pyeong) : trim1(s.areaM2);
      }
    }
    if (range) {
      range.min = unit === 'pyeong' ? '5' : '16.5';
      range.max = unit === 'pyeong' ? '40' : '132.3';
      range.step = '0.5';
      if (document.activeElement !== range) {
        range.value = unit === 'pyeong' ? trim1(r.pyeong) : trim1(s.areaM2);
      }
    }
    setText('#rs-areaUnit', unit === 'pyeong' ? '평' : '㎡');
    setText('#rs-areaView', areaText(s.areaM2));
    if (unit === 'pyeong') {
      setText('#rs-scaleMin', '5평 · 16.5㎡');
      setText('#rs-scaleMax', '40평 · 132.2㎡');
    } else {
      setText('#rs-scaleMin', '16.5㎡ (5평)');
      setText('#rs-scaleMax', '132.3㎡ (40평)');
    }

    /* 공기청정기 결과 */
    setText('#rs-airHead', areaText(s.areaM2) + ' · 천장 ' + trim1(s.ceiling) + 'm');
    setText('#rs-airCadr', fmt0(Math.round(air.mid)));
    setText('#rs-airBase', fmt0(Math.round(air.base)));
    setText('#rs-airMargin', '1.4');
    var cover = AIR_XIAOMI_CADR / air.mid * 100;
    setText('#rs-airCover', fmt0(Math.round(cover)));
    var bar = $('#rs-airBar');
    if (bar) bar.style.width = Math.max(2, Math.min(100, cover)).toFixed(1) + '%';
    setText('#rs-airArea', fmt1(air.stdMid));
    setText('#rs-airArea13', fmt1(air.stdLow));
    setText('#rs-airArea15', fmt1(air.stdHigh));
    setText('#rs-airRange', fmt0(Math.round(air.low)) + '~' + fmt0(Math.round(air.high)));
    setText('#rs-airLow', fmt0(Math.round(air.low)));
    setText('#rs-airHigh', fmt0(Math.round(air.high)));
    setText('#rs-airMid', fmt0(Math.round(air.mid)));
    setText('#rs-airAreaNote', areaText(s.areaM2));
    setText('#rs-airRowArea', fmt1(s.areaM2) + '㎡');
    setText('#rs-airVolNote', '천장 ' + trim1(s.ceiling) + 'm 기준');
    setText('#rs-airVol', fmt1(air.volume) + '㎥');
    setText('#rs-airRowBase', fmt0(Math.round(air.base)) + '㎥/h');
    setText('#rs-airCondNote', condTxt + ' ×' + fmt2(air.condF));
    setText('#rs-airRowCond', '×' + fmt2(air.condF));
    setText('#rs-airRowRec', fmt0(Math.round(air.mid)) + '㎥/h');
    setText('#rs-airRowStd', fmt1(air.stdLow) + '~' + fmt1(air.stdHigh) + '㎡');
    setText('#rs-airStdNote', '우리 집 면적의 1.3~1.5배 · ' + fmt1(air.stdLow / PYEONG) + '~' + fmt1(air.stdHigh / PYEONG) + '평');
    setText('#rs-airInsight',
      areaText(s.areaM2) + ', 천장 ' + trim1(s.ceiling) + 'm' + condSuffix + ' 기준 표준 CADR은 ' +
      fmt0(Math.round(air.base)) + '㎥/h예요. 한국소비자원 권장(1.3배)~협회 여유(1.5배)를 적용하면 권장 CADR ' +
      fmt0(Math.round(air.low)) + '~' + fmt0(Math.round(air.high)) + '㎥/h, 표준사용면적 ' +
      fmt1(air.stdLow) + '~' + fmt1(air.stdHigh) + '㎡(' + fmt1(air.stdLow / PYEONG) + '~' + fmt1(air.stdHigh / PYEONG) + '평)예요. 판매 페이지 표기 면적의 절반~1/3을 실제 권장 면적으로 보고 고르세요.');

    /* 제습기 결과 */
    setText('#rs-dehumHead', areaText(s.areaM2) + ' · ' + HOME_LABEL[s.home]);
    setText('#rs-dehumL', fmt1(dehum.final));
    setText('#rs-dehumBase', fmt1(dehum.base));
    setText('#rs-dehumFactor', fmt2(dehum.condF * dehum.laundryF));
    setText('#rs-dehumSize', fmt0(dehum.size));
    setText('#rs-dehumMain', fmt1(dehum.final));
    setText('#rs-dehumDiffSub',
      fmt1(s.areaM2) + '㎡ × ' + dehum.coef.toFixed(3) + ' × 천장 ×' + fmt2(dehum.ceilF) +
      ' × 결로 ×' + fmt2(dehum.condF) + ' × 빨래 ×' + fmt2(dehum.laundryF) + ' = ' + fmt1(dehum.final) + 'L/일');
    setText('#rs-dehumAreaNote', areaText(s.areaM2) + ' · ' + HOME_LABEL[s.home]);
    setText('#rs-dehumRowArea', fmt1(s.areaM2) + '㎡');
    setText('#rs-dehumBaseNote', '면적 × ' + dehum.coef.toFixed(3) + '(' + HOME_LABEL[s.home] + ') × 천장 ×' + fmt2(dehum.ceilF));
    setText('#rs-dehumRowBase', fmt1(dehum.base) + 'L/일');
    setText('#rs-dehumCondNote', condTxt + ' ×' + fmt2(dehum.condF));
    setText('#rs-dehumRowCond', '×' + fmt2(dehum.condF));
    setText('#rs-dehumLaundryNote', s.laundry ? '빨래 건조 겸용 ×1.25' : '빨래 건조 안 함');
    setText('#rs-dehumRowLaundry', '×' + fmt2(dehum.laundryF));
    setText('#rs-dehumRowFinal', fmt1(dehum.final) + 'L/일');
    setText('#rs-dehumRowSize', fmt0(dehum.size) + 'L/일 이상');
    setText('#rs-dehumInsight',
      areaText(s.areaM2) + ' ' + HOME_LABEL[s.home] + ', 천장 ' + trim1(s.ceiling) + 'm' + condSuffix +
      (s.laundry ? ' · 빨래 건조 겸용' : '') + ' 기준 적정 일일 제습량은 약 ' + fmt1(dehum.final) +
      'L/일이에요. 표기 용량 ' + fmt0(dehum.size) + 'L/일급 이상 제품을 고르면 돼요.');

    /* 에어컨 결과 */
    setText('#rs-acHead', areaText(s.areaM2) + ' · ' + FLOOR_LABEL[s.floor]);
    setText('#rs-acKw', fmt1(ac.kw));
    setText('#rs-acBtu', fmt0(ac.btu));
    setText('#rs-acPyeong', fmt1(ac.pyeong));
    setText('#rs-acClass', fmt0(ac.klass));
    setText('#rs-acClassKw', fmt1(ac.klass * 0.4));
    setText('#rs-acMain', fmt1(ac.kw));
    setText('#rs-acDiffSub',
      fmtPyeong(r.pyeong) + '평 × 400W × 천장 ×' + fmt2(ac.ceilF) + ' × 환경 ×' + fmt2(ac.condF) +
      ' × 층수 ×' + fmt2(ac.floorF) + ' = ' + fmt1(ac.kw) + 'kW (' + fmt0(ac.btu) + 'BTU/h · ' + fmt1(ac.pyeong) + '평형)');
    setText('#rs-acAreaNote', areaText(s.areaM2) + ' · ' + FLOOR_LABEL[s.floor]);
    setText('#rs-acRowArea', fmt1(s.areaM2) + '㎡');
    setText('#rs-acBaseNote', fmtPyeong(r.pyeong) + '평 × 400W · ' + fmt0(round10(ac.stdW * BTU_PER_KW / 1000)) + 'BTU/h');
    setText('#rs-acRowBase', fmt1(ac.stdW / 1000) + 'kW');
    setText('#rs-acCeilNote', '천장 ' + trim1(s.ceiling) + 'm 기준' + (s.ceiling > 2.4 ? ' ×' + fmt2(ac.ceilF) : ''));
    setText('#rs-acRowCeil', '×' + fmt2(ac.ceilF));
    setText('#rs-acCondNote', condTxt + ' ×' + fmt2(ac.condF));
    setText('#rs-acRowCond', '×' + fmt2(ac.condF));
    setText('#rs-acFloorNote', FLOOR_LABEL[s.floor]);
    setText('#rs-acRowFloor', '×' + fmt2(ac.floorF));
    setText('#rs-acRowFinal', fmt1(ac.kw) + 'kW');
    setText('#rs-acClassNote', '약 ' + fmt1(ac.pyeong) + '평형 · ' + fmt1(ac.kw) + 'kW');
    setText('#rs-acRowClass', fmt0(ac.klass) + '평형 이상');
    setText('#rs-acInsight',
      areaText(s.areaM2) + ' · ' + FLOOR_LABEL[s.floor] + ' · ' + condTxt + ' 조건이면 적정 냉방능력은 ' +
      fmt1(ac.kw) + 'kW(' + fmt0(ac.btu) + 'BTU/h), 400W/평 기준 ' + fmt1(ac.pyeong) +
      '평형이에요. 냉방능력 ' + fmt1(ac.klass * 0.4) + 'kW 이상(' + fmt0(ac.klass) + '평형급) 제품을 고르면 돼요.');

    /* 추천 카드 */
    setText('#rs-recoAirText', airMatchText(s, r));
    setText('#rs-recoDehumText', dehumMatchText(s, r));
    setText('#rs-recoAcText', acMatchText(s, r));
    var recoLabel = {
      air: '방금 계산한 면적에 맞는 공기청정기 제품',
      dehum: '방금 계산한 면적에 맞는 제습기 · 비교 가이드 준비 중',
      ac: '방금 계산한 면적에 맞는 에어컨 · 비교 가이드 준비 중'
    };
    setText('#rs-recoLabel', recoLabel[s.purpose] || recoLabel.air);

    /* 목적별 결과 패널·추천 카드 토글 */
    Object.keys(PANELS).forEach(function (key) {
      var on = key === s.purpose;
      PANELS[key].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) el.hidden = !on;
      });
    });

    /* 추가 조건 요약 */
    setText('#rs-extraVal', HOME_LABEL[s.home] + ' · ' + FLOOR_LABEL[s.floor] + ' · ' + (s.laundry ? '빨래 건조 겸용' : '빨래 건조 안 함'));

    /* 프리셋 상태 */
    $$('.preset[data-rs-unit]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-rs-unit') === s.unit));
    });
    $$('.preset[data-rs-ceil]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(Math.abs(parseFloat(b.getAttribute('data-rs-ceil')) - s.ceiling) < 0.001));
    });
    $$('.preset[data-rs-cond]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-rs-cond') === s.cond));
    });
    $$('.preset[data-rs-purpose]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-rs-purpose') === s.purpose));
    });
    $$('.preset[data-rs-home]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-rs-home') === s.home));
    });
    $$('.preset[data-rs-floor]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-rs-floor') === s.floor));
    });
  }

  function onAreaInput() {
    var el = $('#rs-area');
    var raw = parseFloat(String(el.value).replace(/,/g, '').trim());
    if (!isFinite(raw) || raw <= 0) return;
    var min = parseFloat(el.min);
    var max = parseFloat(el.max);
    if (isFinite(min) && raw < min) raw = min;
    if (isFinite(max) && raw > max) raw = max;
    state.areaM2 = state.unit === 'pyeong' ? raw * PYEONG : raw;
    render();
  }

  function onRangeInput() {
    var el = $('#rs-areaRange');
    var raw = parseFloat(el.value);
    if (!isFinite(raw)) return;
    state.areaM2 = state.unit === 'pyeong' ? raw * PYEONG : raw;
    render();
  }

  function onCeilInput() {
    var el = $('#rs-ceil');
    var raw = parseFloat(String(el.value).replace(/,/g, '').trim());
    if (!isFinite(raw)) return;
    if (raw < 2) raw = 2;
    if (raw > 4) raw = 4;
    state.ceiling = raw;
    render();
  }

  function init() {
    if (!$('#rs-area')) return;

    var area = $('#rs-area');
    var range = $('#rs-areaRange');
    var ceil = $('#rs-ceil');
    var laundry = $('#rs-laundry');
    if (area) area.addEventListener('input', onAreaInput);
    if (range) range.addEventListener('input', onRangeInput);
    if (ceil) ceil.addEventListener('input', onCeilInput);
    if (laundry) laundry.addEventListener('change', function () { state.laundry = !!laundry.checked; render(); });

    $$('.preset[data-rs-unit]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.unit = btn.getAttribute('data-rs-unit');
        render();
      });
    });
    $$('.preset[data-rs-ceil]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var v = parseFloat(btn.getAttribute('data-rs-ceil'));
        if (!isFinite(v)) return;
        state.ceiling = v;
        if (ceil) ceil.value = trim1(v);
        render();
      });
    });
    $$('.preset[data-rs-cond]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.cond = btn.getAttribute('data-rs-cond');
        render();
      });
    });
    $$('.preset[data-rs-purpose]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.purpose = btn.getAttribute('data-rs-purpose');
        render();
      });
    });
    $$('.preset[data-rs-home]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.home = btn.getAttribute('data-rs-home');
        render();
      });
    });
    $$('.preset[data-rs-floor]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.floor = btn.getAttribute('data-rs-floor');
        render();
      });
    });

    render();
  }

  if (typeof window !== 'undefined') {
    window.RoomSizingCalc = {
      compute: compute,
      state: state,
      render: render,
      airMatchText: airMatchText,
      dehumMatchText: dehumMatchText,
      acMatchText: acMatchText
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
