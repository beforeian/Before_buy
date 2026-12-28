/* ==========================================================================
   결제 전에 — /compare/ 통합 비교표 (1~15탄 · 30개 모델)
   - 카테고리 필터 (전체 / 난방·계절 / 청정·청소 / 주방·생활)
   - 정렬 (기본순 · 본체가 낮은순 · 본체가 높은순 · 연간 유지비 낮은순 · 3년 총비용 낮은순)
   - 텍스트 검색 (제품명 · 모델명 · 카테고리 · 편 주제)
   - 모든 행은 HTML에 정적으로 들어 있고, 이 스크립트는 순서·표시만 바꿉니다.
   ========================================================================== */
(function () {
  'use strict';

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  var input = $('#ctSearch');
  var clearBtn = $('#ctSearchClear');
  var status = $('#ctStatus');
  var empty = $('#ctEmpty');
  var resetBtn = $('#ctReset');
  var tbody = $('#ctBody');
  if (!tbody) return;

  var rows = $$('tr.ct-row', tbody);
  if (!rows.length) return;

  var catButtons = $$('[data-cat-filter]');
  var sortButtons = $$('[data-sort]');

  var state = { cat: 'all', sort: 'default', q: '' };

  function norm(s) {
    return (s || '').toLowerCase().replace(/\s+/g, ' ').trim();
  }

  function num(el, key) {
    var v = parseInt(el.getAttribute('data-' + key), 10);
    return isFinite(v) ? v : Number.MAX_SAFE_INTEGER;
  }

  rows.forEach(function (row) {
    row._rank = num(row, 'rank');
    row._price = num(row, 'price');
    row._yearly = num(row, 'yearly');
    row._total3 = num(row, 'total3');
    row._cat = row.getAttribute('data-cat') || '';
    row._hay = norm((row.textContent || '') + ' ' + (row.getAttribute('data-keywords') || ''));
  });

  var comparators = {
    'default': function (a, b) { return a._rank - b._rank; },
    'price-asc': function (a, b) { return (a._price - b._price) || (a._rank - b._rank); },
    'price-desc': function (a, b) { return (b._price - a._price) || (a._rank - b._rank); },
    'yearly-asc': function (a, b) { return (a._yearly - b._yearly) || (a._price - b._price) || (a._rank - b._rank); },
    'total3-asc': function (a, b) { return (a._total3 - b._total3) || (a._price - b._price) || (a._rank - b._rank); }
  };

  function setPressed(buttons, attr, value) {
    buttons.forEach(function (btn) {
      var on = btn.getAttribute(attr) === value;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function apply() {
    var tokens = norm(state.q).split(' ').filter(Boolean);
    var shown = 0;

    rows.forEach(function (row) {
      var catOk = state.cat === 'all' || row._cat === state.cat;
      var textOk = tokens.every(function (t) { return row._hay.indexOf(t) !== -1; });
      var show = catOk && textOk;
      row.hidden = !show;
      if (show) shown++;
    });

    // 정렬: 화면에 보이는 행까지 포함해 전체 순서를 다시 붙입니다.
    var sorted = rows.slice().sort(comparators[state.sort] || comparators['default']);
    sorted.forEach(function (row) { tbody.appendChild(row); });

    if (empty) empty.hidden = shown !== 0;
    if (clearBtn) clearBtn.hidden = !state.q;
    if (status) {
      if (!tokens.length && state.cat === 'all') {
        status.textContent = '전체 ' + rows.length + '개 모델';
      } else {
        status.textContent = '조건에 맞는 ' + shown + '개 모델 / 전체 ' + rows.length + '개';
      }
    }
  }

  if (input) {
    input.addEventListener('input', function () {
      state.q = input.value;
      apply();
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', function () {
      if (input) { input.value = ''; input.focus(); }
      state.q = '';
      apply();
    });
  }

  catButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.cat = btn.getAttribute('data-cat-filter') || 'all';
      setPressed(catButtons, 'data-cat-filter', state.cat);
      apply();
    });
  });

  sortButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var next = btn.getAttribute('data-sort') || 'default';
      if (!comparators[next]) next = 'default';
      state.sort = next;
      setPressed(sortButtons, 'data-sort', state.sort);
      apply();
    });
  });

  if (resetBtn) {
    resetBtn.addEventListener('click', function () {
      if (input) input.value = '';
      state.q = '';
      state.cat = 'all';
      state.sort = 'default';
      setPressed(catButtons, 'data-cat-filter', 'all');
      setPressed(sortButtons, 'data-sort', 'default');
      apply();
    });
  }

  apply();
})();
