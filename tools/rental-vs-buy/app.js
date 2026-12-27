/* ==========================================================================
   결제 전에 — 렌탈 vs 일시불 총비용 계산기
   (/tools/rental-vs-buy/)
   - 렌탈: 초기 설치·등록비 + 월 렌탈료 × 개월 - 제휴카드 월 할인액
   - 일시불: 본체 구매가 + 초기 설치비 + 연간 필터·소모품 유지비 × (개월 - 무상관리)/12
   - 손익분기점(일시불이 더 싸지는 개월), 연차별 누적 비용 비교표
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var fmt = new Intl.NumberFormat('ko-KR').format;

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

  function setText(sel, text) { var el = $(sel); if (el) el.textContent = text; }
  function setHTML(sel, html) { var el = $(sel); if (el) el.innerHTML = html; }
  function setVal(sel, v) { var el = $(sel); if (el) el.value = String(v); }

  function fmtWon(n) { return fmt(Math.round(n)) + '원'; }
  function signedWon(n) {
    var r = Math.round(n);
    if (r === 0) return '0원';
    return (r > 0 ? '+' : '−') + fmt(Math.abs(r)) + '원';
  }
  function monthsLabel(m) {
    var y = Math.floor(m / 12);
    var r = m % 12;
    if (y <= 0) return r + '개월';
    if (r === 0) return y + '년';
    return y + '년 ' + r + '개월';
  }

  /* 2026년 12월 공개 가격 기준 프리셋
     코웨이 아이콘 정수기 3 냉온정(CHP-7220N): 5년 약정 자가관리 월 32,900원 · 방문관리 월 35,900원
       (프로모션 제외), 일시불 1,310,000원(1년 무상 방문관리 포함), 자가교체키트 6개월차 140,000원
     쿠쿠 인스퓨어 코크살균 냉온정(CP-WS601SW): 60개월 월 22,900원(기본 27,900원), 구매 최저가 643,070원
       (자가관리), 필터 세트 CPFS-8M802T 135,000원(연 1회 가정)
     비데(예시): 코웨이 프라임 비데 BA52-A 5년 약정 월 21,400원 vs 대림바스 S1550AI 268,000원
     음식물처리기(예시): 미닉스 더 플렌더 MAX 3L 60개월 월 13,200원 vs 미닉스 더 플렌더 PRO 2L 358,000원
       + 필터 38,600원 × 연 3회(115,800원) */
  var PRESETS = {
    'coway-icon3-self': {
      years: 5, monthly: 32900, upfront: 0, card: 0,
      price: 1310000, annualFilter: 280000, buyInstall: 0,
      promoMonths: 0, promoMonthly: 0, freeCare: 12,
      note: '코웨이 아이콘 정수기 3 냉온정(CHP-7220N) · 자가관리 기준이에요. 5년 약정 월 32,900원(프로모션 제외), 일시불 1,310,000원(1년 무상 방문관리 포함), 자가교체키트 6개월차 140,000원 × 연 2회 = 연 280,000원.'
    },
    'coway-icon3-visit': {
      years: 5, monthly: 35900, upfront: 0, card: 0,
      price: 1310000, annualFilter: 280000, buyInstall: 0,
      promoMonths: 0, promoMonthly: 0, freeCare: 12,
      note: '코웨이 아이콘 정수기 3 냉온정(CHP-7220N) · 방문관리 기준이에요. 5년 약정 월 35,900원(4개월마다 기사 방문·필터 교체 포함, 프로모션 제외). 일시불 쪽은 같은 모델 1,310,000원 + 자가관리 필터 연 280,000원을 가정했어요.'
    },
    'cuckoo-inspure': {
      years: 5, monthly: 22900, upfront: 0, card: 0,
      price: 643070, annualFilter: 135000, buyInstall: 0,
      promoMonths: 0, promoMonthly: 0, freeCare: 0,
      note: '쿠쿠 인스퓨어 코크살균 냉온정(CP-WS601SW) 기준이에요. 60개월 렌탈 월 22,900원(기본 27,900원에서 할인, 60개월 총 1,374,000원), 일시불 최저가 643,070원(자가관리). 필터 세트 CPFS-8M802T 135,000원을 연 1회 교체로 가정했어요(교체 주기는 모델·사용량에 따라 달라요).'
    },
    'bidet': {
      years: 5, monthly: 21400, upfront: 0, card: 0,
      price: 268000, annualFilter: 0, buyInstall: 0,
      promoMonths: 0, promoMonthly: 0, freeCare: 0,
      note: '비데 예시예요. 렌탈은 코웨이 프라임 비데 BA52-A 5년 약정 월 21,400원, 일시불은 1탄 대림바스 S1550AI 268,000원이에요. 서로 다른 제품·조건이니까 같은 제품 견적으로 바꿔 입력하세요.'
    },
    'foodwaste': {
      years: 5, monthly: 13200, upfront: 0, card: 0,
      price: 358000, annualFilter: 115800, buyInstall: 0,
      promoMonths: 0, promoMonthly: 0, freeCare: 0,
      note: '음식물처리기 예시예요. 렌탈은 미닉스 더 플렌더 MAX 3L 60개월 월 13,200원(총 79만 원), 일시불은 6탄 미닉스 더 플렌더 PRO 2L 358,000원이에요. 필터 38,600원을 4개월마다(연 3회 115,800원) 사는 것으로 가정했어요. 서로 다른 제품·조건이에요.'
    }
  };

  var DEFAULT_PRESET = 'coway-icon3-self';
  var lastPresetNote = PRESETS[DEFAULT_PRESET].note;

  function readState() {
    var years = Math.round(numVal('#rv-years'));
    if (years < 1) years = 1;
    if (years > 10) years = 10;
    var months = years * 12;
    var promoMonths = Math.min(Math.round(numVal('#rv-promoMonths')), months);
    var freeCare = Math.min(Math.round(numVal('#rv-freeCare')), months);
    return {
      years: years,
      months: months,
      monthly: numVal('#rv-monthly'),
      upfront: numVal('#rv-upfront'),
      card: numVal('#rv-card'),
      price: numVal('#rv-price'),
      annualFilter: numVal('#rv-filter'),
      buyInstall: numVal('#rv-install'),
      promoMonths: promoMonths,
      promoMonthly: numVal('#rv-promoMonthly'),
      freeCare: freeCare
    };
  }

  /* m개월째까지의 렌탈 누적 비용. useCard=false면 제휴카드 할인을 빼지 않은 금액 */
  function rentalAt(m, s, useCard) {
    var pm = s.promoMonths > 0 ? Math.min(s.promoMonths, m) : 0;
    var rm = m - pm;
    var fee = s.upfront + (pm > 0 ? s.promoMonthly * pm : 0) + s.monthly * rm;
    if (!useCard) return fee;
    var discount = (pm > 0 ? Math.min(s.card, s.promoMonthly) * pm : 0) + Math.min(s.card, s.monthly) * rm;
    return fee - discount;
  }

  function buyAt(m, s) {
    var payMonths = Math.max(0, m - s.freeCare);
    return s.buyInstall + s.price + s.annualFilter * payMonths / 12;
  }

  /* buy(m) < rental(m)이 되는 첫 달 (1~120개월). 없으면 null */
  function findBreakEven(s, useCard) {
    for (var m = 1; m <= 120; m++) {
      if (buyAt(m, s) < rentalAt(m, s, useCard)) return m;
    }
    return null;
  }

  function breakEvenText(be) {
    if (be === null) return '10년(120개월) 안에는 일시불이 더 싸지지 않아요';
    if (be === 1) return '처음부터 일시불이 더 저렴해요';
    return be + '개월째(' + monthsLabel(be) + ')부터 일시불이 더 저렴해요';
  }

  function winnerText(a, b) {
    var diff = a - b;
    if (Math.abs(diff) < 1) return '같아요';
    if (diff > 0) return '일시불이 ' + fmt(Math.round(diff)) + '원 저렴';
    return '렌탈이 ' + fmt(Math.round(-diff)) + '원 저렴';
  }

  function matchPreset(s) {
    var keys = Object.keys(PRESETS);
    for (var i = 0; i < keys.length; i++) {
      var p = PRESETS[keys[i]];
      if (p.years === s.years && p.monthly === s.monthly && p.upfront === s.upfront &&
          p.card === s.card && p.price === s.price && p.annualFilter === s.annualFilter &&
          p.buyInstall === s.buyInstall && p.promoMonths === s.promoMonths &&
          p.promoMonthly === s.promoMonthly && p.freeCare === s.freeCare) {
        return keys[i];
      }
    }
    return null;
  }

  function render() {
    if (!$('#rv-monthly')) return;

    var s = readState();
    var M = s.months;
    var years = s.years;

    var rental = rentalAt(M, s, true);
    var rentalGross = rentalAt(M, s, false);
    var buy = buyAt(M, s);
    var cardSave = rentalGross - rental;
    var diff = rental - buy;
    var diffGross = rentalGross - buy;

    /* 비교 기간 표시 */
    setText('#rv-yearsView', years + '년 · ' + M + '개월');
    $$('.preset[data-rv-years]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(Number(btn.getAttribute('data-rv-years')) === years));
    });

    /* 추천/추가 조건 요약 */
    setText('#rv-extraVal', (s.promoMonths > 0
      ? '프로모션 ' + s.promoMonths + '개월 · ' + fmtWon(s.promoMonthly)
      : '프로모션 없음') + ' · 무상관리 ' + s.freeCare + '개월');

    /* 결론 카드 */
    setText('#rv-conclusionLabel', years + '년(' + M + '개월) 기준 · 제휴카드 할인 반영');
    if (Math.abs(diff) < 1) {
      setHTML('#rv-conclusion', '두 방법의 총비용이 <strong>같아요</strong>');
    } else if (diff > 0) {
      setHTML('#rv-conclusion', '일시불이 <strong>' + fmt(Math.round(diff)) + '원</strong> 더 저렴해요');
    } else {
      setHTML('#rv-conclusion', '렌탈이 <strong>' + fmt(Math.round(-diff)) + '원</strong> 더 저렴해요');
    }
    var subText = '렌탈 ' + fmtWon(rental) + ' vs 일시불 ' + fmtWon(buy);
    if (cardSave > 0) {
      subText += ' · 카드 할인 제외 ' + winnerText(rentalGross, buy) + ' (렌탈 ' + fmtWon(rentalGross) + ')';
    }
    setText('#rv-conclusionSub', subText);

    /* 제휴카드 주의 배지 */
    var warnEl = $('#rv-cardWarn');
    if (warnEl) {
      if (s.card > 0) {
        warnEl.hidden = false;
        warnEl.textContent = '제휴카드 할인은 전월 실적을 채워야 받는 청구할인이라, 실적을 못 채운 달에는 할인이 줄거나 없어요. '
          + years + '년 기준 할인 합계 ' + fmtWon(cardSave) + '(월 ' + fmtWon(s.card) + ' × ' + M + '개월)을 빼면 렌탈은 '
          + fmtWon(rentalGross) + '이에요.';
      } else {
        warnEl.hidden = true;
      }
    }

    /* 카드 2장 */
    setText('#rv-rentalTotal', fmt(Math.round(rental)));
    var rentalUnit = $('#rv-rentalTotal + .calc-res__unit small');
    if (rentalUnit) rentalUnit.textContent = '/' + years + '년';
    var buyUnit = $('#rv-buyTotal + .calc-res__unit small');
    if (buyUnit) buyUnit.textContent = '/' + years + '년';
    setText('#rv-rentalMonthly', fmt(Math.round(rental / M)));
    setText('#rv-rentalGrossView', fmt(Math.round(rentalGross)));
    setText('#rv-buyTotal', fmt(Math.round(buy)));
    setText('#rv-buyPrice', fmt(Math.round(s.price)));
    setText('#rv-buyMaint', fmt(Math.round(buy - s.price - s.buyInstall)));
    var maxVal = Math.max(rental, buy, 1);
    var rentalBar = $('#rv-rentalBar');
    if (rentalBar) rentalBar.style.width = Math.max(2, Math.min(100, rental / maxVal * 100)).toFixed(1) + '%';
    var buyBar = $('#rv-buyBar');
    if (buyBar) buyBar.style.width = Math.max(2, Math.min(100, buy / maxVal * 100)).toFixed(1) + '%';

    /* 손익분기점 */
    var be = findBreakEven(s, true);
    var beGross = findBreakEven(s, false);
    setText('#rv-breakevenLabel', '손익분기점' + (s.card > 0 ? ' · 카드 할인 반영 기준' : ''));
    setText('#rv-breakeven', breakEvenText(be));
    var beSub;
    if (be === null) {
      beSub = '10년(120개월)까지 봐도 일시불이 렌탈보다 싸지는 달이 없어요';
    } else if (be === 1) {
      beSub = '처음부터 일시불이 더 저렴해요';
    } else if (be <= M) {
      beSub = '비교 기간(' + monthsLabel(M) + ') 안 ' + be + '개월째부터 일시불이 더 싸져요';
    } else {
      beSub = '비교 기간(' + monthsLabel(M) + ')보다 뒤인 ' + monthsLabel(be) + '(' + be + '개월째)부터 일시불이 더 싸져요';
    }
    if (s.card > 0) {
      beSub += ' · 카드 할인 제외 시 ' + (beGross === null ? '10년 안에는 없음' : breakEvenText(beGross).replace('일시불이 ', ''));
    } else {
      beSub += '.';
    }
    setText('#rv-breakevenSub', beSub);

    /* 상세 표 */
    var promoFee = s.promoMonths > 0 ? s.promoMonthly * s.promoMonths : 0;
    var restFee = s.monthly * (M - (s.promoMonths > 0 ? s.promoMonths : 0));
    setText('#rv-rowMonthlyNote', s.promoMonths > 0
      ? '프로모션 ' + s.promoMonths + '개월 월 ' + fmtWon(s.promoMonthly) + ' + 이후 월 ' + fmtWon(s.monthly) + ' × ' + (M - s.promoMonths) + '개월'
      : '월 ' + fmtWon(s.monthly) + ' × ' + M + '개월');
    setText('#rv-rowRentalFee', fmtWon(promoFee + restFee));
    setText('#rv-rowUpfront', fmtWon(s.upfront));
    setText('#rv-rowCardNote', s.card > 0
      ? '월 ' + fmtWon(s.card) + ' × ' + M + '개월 (전월 실적 조건)'
      : '미적용 (0원)');
    setText('#rv-rowCard', cardSave > 0 ? '−' + fmtWon(cardSave) : '0원');
    setText('#rv-rowRentalNote', s.card > 0 ? '카드 할인 반영' : '카드 할인 미적용');
    setText('#rv-rowRentalTotal', fmtWon(rental));
    setText('#rv-rowRentalGross', fmtWon(rentalGross));
    setText('#rv-rowPrice', fmtWon(s.price));
    setText('#rv-rowInstall', fmtWon(s.buyInstall));

    var payMonths = Math.max(0, M - s.freeCare);
    setText('#rv-rowFilterNote', s.freeCare > 0
      ? '연 ' + fmtWon(s.annualFilter) + ' · ' + M + '개월 중 무상 ' + s.freeCare + '개월 제외(' + payMonths + '개월분)'
      : '연 ' + fmtWon(s.annualFilter) + ' × ' + (M / 12) + '년');
    setText('#rv-rowFilter', fmtWon(buy - s.price - s.buyInstall));
    setText('#rv-rowBuyTotal', fmtWon(buy));
    setText('#rv-rowDiff', signedWon(diff));
    setText('#rv-rowDiffNote', winnerText(rental, buy));

    /* 연차별 누적 비용 비교표 */
    var rows = '';
    for (var y = 1; y <= years; y++) {
      var m = y * 12;
      var r = rentalAt(m, s, true);
      var rg = rentalAt(m, s, false);
      var b = buyAt(m, s);
      var d = r - b;
      var side = Math.abs(d) < 1 ? '동일' : (d > 0 ? '일시불' : '렌탈');
      rows += '<tr' + (y === years ? ' class="rv-current"' : '') + '>'
        + '<th scope="row">' + y + '년<small>' + m + '개월' + (y === years ? ' · 비교 기간' : '') + '</small></th>'
        + '<td>' + fmtWon(r) + '</td>'
        + '<td>' + fmtWon(rg) + '</td>'
        + '<td>' + fmtWon(b) + '</td>'
        + '<td><strong>' + signedWon(d) + '</strong></td>'
        + '<td>' + side + '</td>'
        + '</tr>';
    }
    setHTML('#rv-yearBody', rows);

    /* 해설 */
    var insight = years + '년(' + M + '개월) 기준 렌탈 ' + fmtWon(rental) + '(월 평균 ' + fmtWon(rental / M) +
      ') vs 일시불 ' + fmtWon(buy) + '(월 평균 ' + fmtWon(buy / M) + ')이에요. ';
    if (Math.abs(diff) < 1) {
      insight += '두 방법의 총비용이 같아요.';
    } else if (diff > 0) {
      insight += '일시불이 ' + fmtWon(diff) + ' 더 저렴해요.';
    } else {
      insight += '렌탈이 ' + fmtWon(-diff) + ' 더 저렴해요.';
    }
    if (s.card > 0) {
      var grossWin = Math.abs(diffGross) < 1 ? '두 방법의 비용이 같아요' : winnerText(rentalGross, buy) + '해요';
      insight += ' 제휴카드 할인 ' + fmtWon(cardSave) + '을 반영했고, 할인을 빼면 ' + grossWin + '.';
    }
    if (be === null) {
      insight += ' 손익분기점은 10년(120개월) 안에 없어요.';
    } else if (be === 1) {
      insight += ' 일시불은 처음부터 더 싸요.';
    } else if (be <= M) {
      insight += ' ' + be + '개월째(' + monthsLabel(be) + ')부터 일시불이 더 싸져요.';
    } else {
      insight += ' 손익분기점은 ' + be + '개월째(' + monthsLabel(be) + ')로 비교 기간 ' + monthsLabel(M) + '보다 뒤예요.';
    }
    setText('#rv-insight', insight);

    /* 프리셋 눌림 상태 + 안내 */
    var matched = matchPreset(s);
    $$('.preset[data-rv-preset]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-rv-preset') === matched));
    });
    setText('#rv-presetNote', lastPresetNote);
  }

  function init() {
    if (!$('#rv-monthly')) return;

    ['#rv-years', '#rv-monthly', '#rv-upfront', '#rv-card', '#rv-price', '#rv-filter', '#rv-install',
     '#rv-promoMonths', '#rv-promoMonthly', '#rv-freeCare'].forEach(function (sel) {
      var el = $(sel);
      if (el) el.addEventListener('input', render);
    });

    $$('.preset[data-rv-years]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setVal('#rv-years', btn.getAttribute('data-rv-years'));
        render();
      });
    });

    $$('.preset[data-rv-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var key = btn.getAttribute('data-rv-preset');
        var p = PRESETS[key];
        if (!p) return;
        lastPresetNote = p.note;
        setVal('#rv-years', p.years);
        setVal('#rv-monthly', p.monthly);
        setVal('#rv-upfront', p.upfront);
        setVal('#rv-card', p.card);
        setVal('#rv-price', p.price);
        setVal('#rv-filter', p.annualFilter);
        setVal('#rv-install', p.buyInstall);
        setVal('#rv-promoMonths', p.promoMonths);
        setVal('#rv-promoMonthly', p.promoMonthly);
        setVal('#rv-freeCare', p.freeCare);
        render();
      });
    });

    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
