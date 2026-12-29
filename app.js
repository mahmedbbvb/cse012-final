(function () {
  'use strict';

  var SECS = window.APP_DATA.sections;
  var KEY = 'cse012-final-v1';
  var INTRO_KEY = 'cse012-final-intro-v1';

  var state = {
    view: 'quiz',            // quiz | bsm | mistakes
    scope: 'all',            // 'all' or a section id
    answers: {},             // { secId: { qi: chosen } }
    anchor: { quiz: null, bsm: null },
    mFilter: 'all'
  };

  var globalSeq = [];
  var bsmSeq = [];
  var optOrder = {};
  var currentOpts = [];

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function buildShuffles() {
    SECS.forEach(function (sec) {
      var idx = [];
      for (var i = 0; i < sec.q.length; i++) idx.push(i);
      shuffle(idx);
      idx.forEach(function (qi) {
        globalSeq.push({ s: sec.id, qi: qi });
        if (sec.q[qi].bs) bsmSeq.push({ s: sec.id, qi: qi });
      });
      sec.q.forEach(function (q, qi) {
        var oi = [];
        for (var k = 0; k < q.o.length; k++) oi.push(k);
        optOrder[sec.id + ':' + qi] = shuffle(oi);
      });
    });
  }

  var el = {
    tabQuiz: document.getElementById('tabQuiz'),
    tabBsm: document.getElementById('tabBsm'),
    tabMistakes: document.getElementById('tabMistakes'),
    badge: document.getElementById('mistakeBadge'),
    bsmBadge: document.getElementById('bsmBadge'),
    scopeBar: document.getElementById('scopeBar'),
    counter: document.getElementById('counter'),
    answered: document.getElementById('answeredCount'),
    progressBar: document.getElementById('progressBar'),
    progress: document.getElementById('progressFill'),
    quizView: document.getElementById('quizView'),
    modeNote: document.getElementById('modeNote'),
    noteTitle: document.getElementById('noteTitle'),
    noteBody: document.getElementById('noteBody'),
    runListBtn: document.getElementById('runListBtn'),
    noteToggle: document.getElementById('noteToggle'),
    topbar: document.querySelector('.topbar'),
    qhead: document.querySelector('.qhead'),
    qmain: document.querySelector('.qmain'),
    startRunBtn: document.getElementById('startRunBtn'),
    qChip: document.getElementById('qChip'),
    qLec: document.getElementById('qLec'),
    qPos: document.getElementById('qPos'),
    qCard: document.getElementById('qCard'),
    qCase: document.getElementById('qCase'),
    qText: document.getElementById('qText'),
    bsCard: document.getElementById('bsCard'),
    bsText: document.getElementById('bsText'),
    options: document.getElementById('options'),
    feedback: document.getElementById('feedback'),
    retry: document.getElementById('retryBtn'),
    qEx: document.getElementById('qEx'),
    qDup: document.getElementById('qDup'),
    study: document.getElementById('studyBlock'),
    sideHint: document.getElementById('sideHint'),
    terms: document.getElementById('termsList'),
    explain: document.getElementById('explainText'),
    mistakesView: document.getElementById('mistakesView'),
    mistakesSummary: document.getElementById('mistakesSummary'),
    mistakeFilters: document.getElementById('mistakeFilters'),
    mistakesList: document.getElementById('mistakesList'),
    navbar: document.getElementById('navbar'),
    prev: document.getElementById('prevBtn'),
    next: document.getElementById('nextBtn'),
    aboutBtn: document.getElementById('aboutBtn'),
    aboutBtnMistakes: document.getElementById('aboutBtnMistakes'),
    clearBtn: document.getElementById('clearBtn'),
    clearBtnMistakes: document.getElementById('clearBtnMistakes'),
    modal: document.getElementById('clearModal'),
    cancelClear: document.getElementById('cancelClear'),
    confirmClear: document.getElementById('confirmClear'),
    toast: document.getElementById('toast'),
    intro: document.getElementById('introModal'),
    introOk: document.getElementById('introOk'),
    about: document.getElementById('aboutModal'),
    aboutClose: document.getElementById('aboutClose'),
    aboutShowIntro: document.getElementById('aboutShowIntro')
  };

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // Arabic text with English terms inside: isolate every Latin run so the
  // sentence keeps its order on an RTL page.
  function mix(s) {
    var src = String(s == null ? '' : s);
    var out = '', last = 0, m;
    var re = /[A-Za-z0-9][\x20-\x7E]*[A-Za-z0-9]|[A-Za-z0-9]/g;
    while ((m = re.exec(src))) {
      out += esc(src.slice(last, m.index));
      out += '<bdi dir="ltr">' + esc(m[0]) + '</bdi>';
      last = m.index + m[0].length;
    }
    out += esc(src.slice(last));
    return out;
  }

  function clamp(n, lo, hi) { return Math.min(Math.max(n, lo), hi); }

  function byId(id) {
    for (var i = 0; i < SECS.length; i++) { if (SECS[i].id === id) return SECS[i]; }
    return null;
  }

  function label(i) { return 'ABCDEFGH'.charAt(i) + ')'; }

  function chosenOf(it) {
    var a = state.answers[it.s];
    if (!a) return undefined;
    var v = a[it.qi];
    return (v === undefined || v === null) ? undefined : v;
  }

  function isAnswered(it) { return chosenOf(it) !== undefined; }

  function isCorrect(it) {
    var v = chosenOf(it);
    if (v === undefined) return false;
    var sec = byId(it.s);
    return sec && v === sec.q[it.qi].a;
  }

  function baseSeq(view) { return view === 'bsm' ? bsmSeq : globalSeq; }

  function seqFor(view, scope) {
    var b = baseSeq(view);
    if (scope === 'all') return b;
    return b.filter(function (it) { return it.s === scope; });
  }

  function statsFor(arr) {
    var ans = 0, corr = 0;
    arr.forEach(function (it) {
      if (isAnswered(it)) { ans++; if (isCorrect(it)) corr++; }
    });
    return { total: arr.length, ans: ans, corr: corr };
  }

  function wrongItems(scope) {
    var out = [];
    globalSeq.forEach(function (it) {
      var v = chosenOf(it);
      if (v === undefined) return;
      var sec = byId(it.s), q = sec.q[it.qi];
      if (v !== q.a) out.push({ s: it.s, qi: it.qi, sec: sec, q: q, chosen: v });
    });
    if (scope !== 'all') out = out.filter(function (it) { return it.s === scope; });
    return out;
  }

  function firstUnanswered(arr) {
    for (var i = 0; i < arr.length; i++) { if (!isAnswered(arr[i])) return arr[i]; }
    return null;
  }

  function idxOfAnchor(arr) {
    var a = state.anchor[state.view];
    if (!a) return -1;
    for (var i = 0; i < arr.length; i++) {
      if (arr[i].s === a.s && arr[i].qi === a.qi) return i;
    }
    return -1;
  }

  /* ---------------- storage ---------------- */

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        v: 1,
        view: (state.view === 'mistakes' || state.view === 'run') ? 'quiz' : state.view,
        scope: state.scope,
        anchor: state.anchor,
        answers: state.answers
      }));
    } catch (e) { /* storage blocked: app still works for this session */ }
  }

  function load() {
    var raw;
    try { raw = localStorage.getItem(KEY); } catch (e) { return; }
    if (!raw) return;
    var p;
    try { p = JSON.parse(raw); } catch (e) { return; }
    if (!p || typeof p !== 'object') return;

    if (p.answers && typeof p.answers === 'object') {
      SECS.forEach(function (sec) {
        var src = p.answers[sec.id];
        if (!src || typeof src !== 'object') return;
        var dst = {};
        Object.keys(src).forEach(function (k) {
          var i = parseInt(k, 10), v = src[k];
          if (isFinite(i) && i >= 0 && i < sec.q.length &&
              typeof v === 'number' && v >= 0 && v < sec.q[i].o.length) {
            dst[i] = v;
          }
        });
        state.answers[sec.id] = dst;
      });
    }

    if (typeof p.scope === 'string' && (p.scope === 'all' || byId(p.scope))) {
      state.scope = p.scope;
    }
    if (p.view === 'bsm') state.view = 'bsm';

    if (p.anchor && typeof p.anchor === 'object') {
      ['quiz', 'bsm'].forEach(function (k) {
        var a = p.anchor[k];
        if (a && byId(a.s) && typeof a.qi === 'number' &&
            a.qi >= 0 && a.qi < byId(a.s).q.length) {
          state.anchor[k] = { s: a.s, qi: Math.floor(a.qi) };
        }
      });
    }
  }

  /* ---------------- shared bits ---------------- */

  var toastTimer = null;
  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.hidden = true; }, 2600);
  }

  function lockScroll(on) { document.body.classList.toggle('is-locked', on); }

  function updateBadge() {
    var n = wrongItems('all').length;
    el.badge.textContent = String(n);
    el.badge.style.display = n ? '' : 'none';
    el.bsmBadge.textContent = String(bsmSeq.length);
  }

  function setTabs(active) {
    el.tabQuiz.classList.toggle('is-active', active === 'quiz');
    el.tabBsm.classList.toggle('is-active', active === 'bsm');
    el.tabMistakes.classList.toggle('is-active', active === 'mistakes');
    el.tabQuiz.setAttribute('aria-pressed', active === 'quiz' ? 'true' : 'false');
    el.tabBsm.setAttribute('aria-pressed', active === 'bsm' ? 'true' : 'false');
    el.tabMistakes.setAttribute('aria-pressed', active === 'mistakes' ? 'true' : 'false');
  }

  function setProgress(done, total) {
    var pct = total ? Math.round((done / total) * 100) : 0;
    el.progress.style.width = pct + '%';
    el.progressBar.setAttribute('aria-valuenow', String(pct));
  }

  /* ---------------- scope filter ---------------- */

  function chip(text, active, onClick) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip' + (active ? ' is-active' : '');
    b.setAttribute('aria-pressed', active ? 'true' : 'false');
    b.textContent = text;
    b.addEventListener('click', onClick);
    return b;
  }

  function renderScopeBar() {
    el.scopeBar.innerHTML = '';
    var view = state.view === 'mistakes' ? 'quiz' : state.view;
    var all = seqFor(view, 'all');
    el.scopeBar.appendChild(chip('كل الأسئلة (' + all.length + ')', state.scope === 'all', function () {
      setScope('all');
    }));
    SECS.forEach(function (sec) {
      var n = seqFor(view, sec.id).length;
      if (!n) return;
      el.scopeBar.appendChild(chip('المحاضرة ' + sec.num + ' (' + n + ')', state.scope === sec.id, function () {
        setScope(sec.id);
      }));
    });
    var active = el.scopeBar.querySelector('.is-active');
    if (active && active.scrollIntoView) {
      active.scrollIntoView({ block: 'nearest', inline: 'center' });
    }
  }

  function setScope(scope) {
    if (scope !== 'all' && !byId(scope)) scope = 'all';
    var view = state.view === 'mistakes' ? 'quiz' : state.view;
    var arr = seqFor(view, scope);
    if (!arr.length) return;
    state.scope = scope;
    var a = state.anchor[view];
    var keep = a && arr.some(function (it) { return it.s === a.s && it.qi === a.qi; });
    if (!keep) {
      var next = firstUnanswered(arr) || arr[0];
      state.anchor[view] = { s: next.s, qi: next.qi };
    }
    save();
    render();
  }

  /* ---------------- quiz ---------------- */

  function renderStudy(q, chosen) {
    if (chosen === undefined) {
      el.study.hidden = true;
      el.terms.innerHTML = '';
      el.explain.textContent = '';
      if (el.sideHint) el.sideHint.hidden = false;
      return;
    }
    el.terms.innerHTML = '';
    (q.terms || []).forEach(function (pair) {
      var li = document.createElement('li');
      var en = document.createElement('span');
      en.className = 'term-en';
      en.dir = 'ltr';
      en.textContent = pair[0];
      var eq = document.createElement('span');
      eq.className = 'term-eq';
      eq.textContent = '=';
      var ar = document.createElement('span');
      ar.className = 'term-ar';
      ar.textContent = pair[1];
      li.appendChild(en);
      li.appendChild(eq);
      li.appendChild(ar);
      el.terms.appendChild(li);
    });
    el.explain.innerHTML = mix(q.explain || '');
    el.study.hidden = !(q.terms && q.terms.length) && !q.explain;
    if (el.sideHint) el.sideHint.hidden = !el.study.hidden;
  }

  function paintFeedback(q, chosen, correctPos) {
    if (chosen === undefined) {
      el.feedback.textContent = 'اختر الإجابة الصحيحة';
      el.feedback.className = 'feedback muted';
      el.retry.hidden = true;
    } else if (chosen === q.a) {
      el.feedback.textContent = 'إجابة صحيحة ✓';
      el.feedback.className = 'feedback ok';
      el.retry.hidden = true;
    } else {
      el.feedback.className = 'feedback no';
      el.feedback.innerHTML = 'إجابة خاطئة · الصح ' + label(correctPos) + ' <bdi dir="ltr">' + esc(q.o[q.a]) + '</bdi>';
      el.retry.hidden = false;
    }
  }

  /* ---------------- mistakes run ---------------- */

  function runKey(s, qi) { return s + ':' + qi; }

  function runArr() { return (state.run && state.run.items) ? state.run.items : []; }

  function runIndex() {
    if (!state.run || !state.run.items.length) return 0;
    return clamp(state.run.i, 0, state.run.items.length - 1);
  }

  function runStats() {
    var ans = 0, corr = 0;
    runArr().forEach(function (it) {
      if (state.run.redone[runKey(it.s, it.qi)]) {
        ans++;
        if (isCorrect(it)) corr++;
      }
    });
    return { total: runArr().length, ans: ans, corr: corr };
  }

  function currentArr() {
    if (state.view === 'run') return runArr();
    return seqFor(state.view, state.scope);
  }

  function currentIdx() {
    if (state.view === 'run') return runIndex();
    return idxOfAnchor(currentArr());
  }

  // In a run every question starts fresh, even one he already answered wrong.
  function currentChosen(it) {
    if (state.view === 'run' && state.run && !state.run.redone[runKey(it.s, it.qi)]) return undefined;
    return chosenOf(it);
  }

  function startRun() {
    var wrong = wrongItems('all');
    if (!wrong.length) { renderMistakes(); return; }
    state.run = {
      items: wrong.map(function (it) { return { s: it.s, qi: it.qi }; }),
      i: 0,
      redone: {}
    };
    state.view = 'run';
    save();
    renderQuiz(true);
  }

  function endRun() {
    state.run = null;
    state.view = 'quiz';
    save();
    render();
    toast('خلصت مراجعة الأخطاء');
  }

  /* ---------------- keep the question and its options on one screen ---------------- */

  var FIT_MAX = 4;

  function clearFit() {
    for (var i = 0; i <= FIT_MAX; i++) document.documentElement.classList.remove('fit-' + i);
    document.documentElement.classList.remove('fit-scroll');
  }

  function fitContentHeight() {
    var head = el.qhead.getBoundingClientRect();
    var top = head.height > 0 ? head.top : el.qmain.getBoundingClientRect().top;
    var bottom = el.qmain.getBoundingClientRect().bottom;
    return bottom - top;
  }

  function fitAvailable() {
    var navTop = el.navbar.getBoundingClientRect().top;
    var topBottom = el.topbar.getBoundingClientRect().bottom;
    return navTop - topBottom - 10;
  }

  function fitView() {
    clearFit();
    var available = fitAvailable();
    if (available < 120) return;
    // A long case study cannot be squeezed onto a short screen: let it scroll
    // instead of shrinking the whole page to unreadable sizes.
    var caseBox = document.getElementById('qCase');
    var longCase = caseBox && !caseBox.hidden && caseBox.offsetHeight > available * 0.45;
    if (longCase || fitContentHeight() > available * 2.2) {
      document.documentElement.classList.add('fit-scroll');
      return;
    }
    var level = 0;
    while (level < FIT_MAX && fitContentHeight() > available) {
      level++;
      document.documentElement.classList.add('fit-' + level);
    }
    if (fitContentHeight() > available) document.documentElement.classList.add('fit-scroll');
  }

  function renderQuiz(scrollTop) {
    if (state.view === 'run' && !state.run) state.view = 'quiz';
    var isRun = state.view === 'run';

    el.quizView.hidden = false;
    el.mistakesView.hidden = true;
    el.navbar.style.display = '';
    el.scopeBar.hidden = isRun;
    setTabs(isRun ? 'mistakes' : state.view);

    el.modeNote.hidden = !(isRun || state.view === 'bsm');
    el.runListBtn.hidden = !isRun;
    if (isRun) {
      el.noteTitle.textContent = 'مراجعة أخطائي';
      el.noteBody.textContent = 'دي الأسئلة اللي غلطت فيها. جاوب كل واحد تاني، وأول ما تجاوب صح بيخرج من قسم أخطائي على طول.';
    } else if (state.view === 'bsm') {
      el.noteTitle.textContent = 'قسم البصمجة';
      el.noteBody.innerHTML = 'الأسئلة اللي إجابتها الصح <b>مش</b> أطول اختيار. اقرأ البصمة، احفظ الربط بين كلمة السؤال والإجابة، وفي الامتحان لو شفت الكلمة دي اختارها على طول.';
    }
    if (el.modeNote.hidden) { el.noteBody.hidden = true; el.noteToggle.setAttribute('aria-expanded', 'false'); }

    var arr = currentArr();
    if (!isRun && !arr.length) { state.scope = 'all'; arr = seqFor(state.view, 'all'); }
    if (!arr.length) { state.run = null; state.view = 'quiz'; renderQuiz(scrollTop); return; }

    var idx;
    if (isRun) {
      idx = runIndex();
    } else {
      idx = idxOfAnchor(arr);
      if (idx < 0) {
        var pick = firstUnanswered(arr) || arr[0];
        state.anchor[state.view] = { s: pick.s, qi: pick.qi };
        save();
        idx = idxOfAnchor(arr);
      }
      if (idx < 0) idx = 0;
    }

    var it = arr[idx];
    var sec = byId(it.s);
    var q = sec.q[it.qi];
    var chosen = currentChosen(it);
    var st = isRun ? runStats() : statsFor(arr);

    el.qChip.textContent = 'Q' + q.n;
    el.qLec.textContent = 'المحاضرة ' + sec.num;
    el.qPos.textContent = (idx + 1) + ' / ' + arr.length;

    if (q.c) {
      el.qCase.hidden = false;
      el.qCase.textContent = q.c;
    } else {
      el.qCase.hidden = true;
      el.qCase.textContent = '';
    }
    el.qText.textContent = q.q;

    el.counter.textContent = (isRun ? 'خطأ ' : 'سؤال ') + (idx + 1) + ' من ' + arr.length;
    el.answered.textContent = st.ans + ' مُجاب · ' + st.corr + ' صح';
    setProgress(st.ans, st.total);

    el.options.innerHTML = '';
    currentOpts = [];
    var ord = optOrder[it.s + ':' + it.qi] || q.o.map(function (_, k) { return k; });
    var correctPos = ord.indexOf(q.a);
    if (correctPos < 0) correctPos = q.a;

    ord.forEach(function (k, pos) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt';

      var ol = document.createElement('span');
      ol.className = 'ol';
      ol.textContent = label(pos);

      var ot = document.createElement('span');
      ot.className = 'ot';
      ot.textContent = q.o[k];

      var mark = document.createElement('span');
      mark.className = 'mark';
      mark.setAttribute('aria-hidden', 'true');

      b.appendChild(ol);
      b.appendChild(ot);
      b.appendChild(mark);

      if (chosen === undefined) {
        b.addEventListener('click', function () { choose(k); });
      } else {
        b.disabled = true;
        if (k === q.a) { b.classList.add('correct'); mark.textContent = '✓'; }
        if (k === chosen && chosen !== q.a) { b.classList.add('wrong'); mark.textContent = '✕'; }
      }

      currentOpts.push({ btn: b, k: k, mark: mark, isCorrect: k === q.a });
      el.options.appendChild(b);
    });

    paintFeedback(q, chosen, correctPos);

    // Reveal the memory cue only after an answer, in both quiz views.
    var showTip = !!q.ex && chosen !== undefined;
    if (state.view === 'bsm') {
      el.bsCard.hidden = !(q.ex && chosen !== undefined);
      el.bsText.innerHTML = (q.ex && chosen !== undefined) ? mix(q.ex) : '';
    } else {
      el.bsCard.hidden = true;
      el.bsText.textContent = '';
    }
    el.qEx.hidden = !(showTip && state.view !== 'bsm');
    el.qEx.innerHTML = (showTip && state.view !== 'bsm') ? mix(q.ex) : '';

    if (q.dup) {
      el.qDup.hidden = false;
      el.qDup.textContent = 'السؤال ده مكرر في البنك الأصلي.';
    } else {
      el.qDup.hidden = true;
      el.qDup.textContent = '';
    }

    renderStudy(q, chosen);

    var last = idx === arr.length - 1;
    el.prev.disabled = idx === 0;
    el.next.disabled = false;
    el.next.textContent = last ? (isRun ? 'خلصت' : 'راجع أخطاءك') : 'التالي';
    el.next.classList.toggle('is-finish', last && chosen !== undefined);

    el.qCard.classList.remove('is-enter');
    el.options.classList.remove('is-enter');
    void el.qCard.offsetWidth;
    el.qCard.classList.add('is-enter');
    el.options.classList.add('is-enter');

    updateBadge();
    if (scrollTop) window.scrollTo({ top: 0, behavior: 'smooth' });
    fitView();
  }

  function choose(k) {
    var arr = currentArr();
    var idx = currentIdx();
    if (idx < 0) return;
    var it = arr[idx];
    if (currentChosen(it) !== undefined) return;

    if (!state.answers[it.s]) state.answers[it.s] = {};
    state.answers[it.s][it.qi] = k;
    if (state.view === 'run' && state.run) state.run.redone[runKey(it.s, it.qi)] = true;
    save();

    var sec = byId(it.s), q = sec.q[it.qi];
    var ord = optOrder[it.s + ':' + it.qi] || q.o.map(function (_, oi) { return oi; });
    var correctPos = ord.indexOf(q.a);
    if (correctPos < 0) correctPos = q.a;

    currentOpts.forEach(function (o) {
      o.btn.disabled = true;
      o.btn.classList.remove('correct', 'wrong');
      if (o.isCorrect) { o.btn.classList.add('correct'); o.mark.textContent = '✓'; }
      if (o.k === k && k !== q.a) { o.btn.classList.add('wrong'); o.mark.textContent = '✕'; }
    });

    paintFeedback(q, k, correctPos);
    renderStudy(q, k);
    if (state.view === 'bsm' && q.ex) {
      el.bsCard.hidden = false;
      el.bsText.innerHTML = mix(q.ex);
    }
    if (state.view !== 'bsm' && q.ex) {
      el.qEx.hidden = false;
      el.qEx.innerHTML = mix(q.ex);
    }

    var st = (state.view === 'run') ? runStats() : statsFor(arr);
    el.answered.textContent = st.ans + ' مُجاب · ' + st.corr + ' صح';
    setProgress(st.ans, st.total);

    var last = idx === arr.length - 1;
    el.next.classList.toggle('is-finish', last);
    if (k !== q.a) toast('السؤال ده اتضاف لقسم أخطائي');
    else if (wrongItems('all').length === 0) toast('مفيش أخطاء متبقية');

    updateBadge();
    fitView();
  }

  function step(delta) {
    var arr = currentArr();
    var idx = currentIdx();
    if (idx < 0) idx = 0;
    var next = clamp(idx + delta, 0, arr.length - 1);
    if (next === idx) return;
    if (state.view === 'run') {
      state.run.i = next;
    } else {
      state.anchor[state.view] = { s: arr[next].s, qi: arr[next].qi };
      save();
    }
    renderQuiz(true);
  }

  function nextAction() {
    var arr = currentArr();
    var idx = currentIdx();
    if (idx === arr.length - 1) {
      if (state.view === 'run') { endRun(); return; }
      state.view = 'mistakes'; renderMistakes(); return;
    }
    step(1);
  }

  function retryCurrent() {
    var arr = currentArr();
    var idx = currentIdx();
    if (idx < 0) return;
    var it = arr[idx];
    if (state.answers[it.s]) delete state.answers[it.s][it.qi];
    if (state.view === 'run' && state.run) delete state.run.redone[runKey(it.s, it.qi)];
    save();
    renderQuiz(false);
  }

  /* ---------------- mistakes ---------------- */

  function renderMistakes() {
    state.view = 'mistakes';
    el.quizView.hidden = true;
    el.mistakesView.hidden = false;
    el.navbar.style.display = 'none';
    el.scopeBar.hidden = true;
    setTabs('mistakes');

    var all = statsFor(globalSeq);
    var wrong = wrongItems('all');
    el.counter.textContent = 'أخطائي: ' + wrong.length;
    el.answered.textContent = all.ans + ' مُجاب · ' + all.corr + ' صح';
    setProgress(all.ans, all.total);

    el.mistakeFilters.innerHTML = '';
    el.mistakeFilters.appendChild(chip('الكل (' + wrong.length + ')', state.mFilter === 'all', function () {
      state.mFilter = 'all'; renderMistakes();
    }));
    SECS.forEach(function (sec) {
      var n = wrongItems(sec.id).length;
      if (!n) return;
      el.mistakeFilters.appendChild(chip('المحاضرة ' + sec.num + ' (' + n + ')', state.mFilter === sec.id, function () {
        state.mFilter = sec.id; renderMistakes();
      }));
    });

    var items = wrongItems(state.mFilter === 'all' ? 'all' : state.mFilter);
    el.mistakesSummary.textContent = items.length
      ? 'عندك ' + items.length + ' سؤال محتاج حل تاني.'
      : 'مفيش أخطاء لحد الآن.';

    el.mistakesList.innerHTML = '';
    el.startRunBtn.hidden = !wrong.length;

    if (!items.length) {
      var p = document.createElement('p');
      p.className = 'empty';
      p.textContent = 'كل ما تحل سؤال غلط هيظهر هنا مع إجابتك والإجابة الصح والبصمة والشرح.';
      el.mistakesList.appendChild(p);
      updateBadge();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    var lastGroup = null;
    items.forEach(function (it) {
      if (state.mFilter === 'all' && lastGroup !== it.s) {
        var g = document.createElement('div');
        g.className = 'm-group';
        var gt = document.createElement('strong');
        gt.textContent = 'المحاضرة ' + it.sec.num;
        var gn = document.createElement('span');
        gn.textContent = wrongItems(it.s).length + ' خطأ من ' + it.sec.q.length;
        g.appendChild(gt);
        g.appendChild(gn);
        el.mistakesList.appendChild(g);
        lastGroup = it.s;
      }

      var card = document.createElement('div');
      card.className = 'm-card';
      var body = document.createElement('div');
      body.className = 'm-body';

      var t = document.createElement('div');
      t.className = 'm-title';
      var src = document.createElement('bdi');
      src.setAttribute('dir', 'ltr');
      src.textContent = 'Q' + it.q.n + ' · المحاضرة ' + it.sec.num;
      t.appendChild(src);

      body.appendChild(t);

      if (it.q.c) {
        var cse = document.createElement('p');
        cse.className = 'm-case';
        cse.textContent = it.q.c;
        body.appendChild(cse);
      }

      var qt = document.createElement('p');
      qt.className = 'm-q';
      qt.textContent = it.q.q;
      body.appendChild(qt);

      var c = document.createElement('div');
      c.className = 'm-chosen';
      c.innerHTML = '<span class="m-lab">اخترت</span><bdi dir="ltr">' + esc(it.q.o[it.chosen]) + '</bdi>';
      body.appendChild(c);

      var r = document.createElement('div');
      r.className = 'm-right';
      r.innerHTML = '<span class="m-lab">الصح</span><bdi dir="ltr">' + esc(it.q.o[it.q.a]) + '</bdi>';
      body.appendChild(r);

      if (it.q.ex) {
        var ex = document.createElement('div');
        ex.className = 'm-ex';
        ex.innerHTML = mix(it.q.ex);
        body.appendChild(ex);
      }
      if (it.q.terms && it.q.terms.length) {
        var mt = document.createElement('div');
        mt.className = 'm-terms';
        mt.innerHTML = it.q.terms.map(function (p2) { return '<bdi dir="ltr">' + esc(p2[0]) + '</bdi> = ' + esc(p2[1]); }).join(' · ');
        body.appendChild(mt);
      }
      if (it.q.explain) {
        var mex = document.createElement('div');
        mex.className = 'm-explain';
        mex.innerHTML = mix(it.q.explain);
        body.appendChild(mex);
      }

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'm-jump';
      btn.textContent = 'حل تاني';
      btn.addEventListener('click', function () {
        if (state.answers[it.s]) delete state.answers[it.s][it.qi];
        state.view = 'quiz';
        state.anchor.quiz = { s: it.s, qi: it.qi };
        save();
        renderQuiz(true);
      });
      body.appendChild(btn);

      card.appendChild(body);
      el.mistakesList.appendChild(card);
    });

    updateBadge();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function render() {
    if (state.view === 'mistakes') { renderMistakes(); return; }
    if (state.view === 'run') { renderQuiz(false); return; }
    renderScopeBar();
    renderQuiz(false);
  }

  /* ---------------- modals ---------------- */

  function openModal() { el.modal.hidden = false; lockScroll(true); }
  function closeModal() { el.modal.hidden = true; lockScroll(false); }

  function introSeen() {
    try { return localStorage.getItem(INTRO_KEY) === '1'; } catch (e) { return false; }
  }
  function openIntro() { el.intro.hidden = false; lockScroll(true); }
  function closeIntro() {
    el.intro.hidden = true;
    lockScroll(false);
    try { localStorage.setItem(INTRO_KEY, '1'); } catch (e) {}
  }
  function openAbout() { el.about.hidden = false; lockScroll(true); }
  function closeAbout() { el.about.hidden = true; lockScroll(false); }

  function clearAll() {
    try { localStorage.removeItem(KEY); } catch (e) {}
    state.answers = {};
    state.anchor = { quiz: null, bsm: null };
    state.scope = 'all';
    state.mFilter = 'all';
    state.view = 'quiz';
    closeModal();
    render();
    toast('تم مسح كل البيانات');
  }

  /* ---------------- wiring ---------------- */

  el.prev.addEventListener('click', function () { step(-1); });
  el.next.addEventListener('click', nextAction);
  el.retry.addEventListener('click', retryCurrent);

  el.tabQuiz.addEventListener('click', function () {
    if (state.view === 'quiz') return;
    state.view = 'quiz'; save(); render();
  });
  el.tabBsm.addEventListener('click', function () {
    if (state.view === 'bsm') return;
    state.view = 'bsm'; save(); render();
  });
  el.tabMistakes.addEventListener('click', function () {
    if (state.view === 'mistakes') return;
    if (wrongItems('all').length) startRun();
    else renderMistakes();
  });

  el.runListBtn.addEventListener('click', function () { renderMistakes(); });
  el.noteToggle.addEventListener('click', function () {
    var open = el.noteBody.hidden;
    el.noteBody.hidden = !open;
    el.noteToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    fitView();
  });
  window.addEventListener('resize', function () { fitView(); });
  window.addEventListener('orientationchange', function () { setTimeout(fitView, 250); });
  el.startRunBtn.addEventListener('click', function () { startRun(); });

  el.clearBtn.addEventListener('click', openModal);
  el.clearBtnMistakes.addEventListener('click', openModal);
  el.cancelClear.addEventListener('click', closeModal);
  el.confirmClear.addEventListener('click', clearAll);
  el.modal.addEventListener('click', function (e) { if (e.target === el.modal) closeModal(); });

  el.aboutBtn.addEventListener('click', openAbout);
  el.aboutBtnMistakes.addEventListener('click', openAbout);
  el.aboutClose.addEventListener('click', closeAbout);
  el.about.addEventListener('click', function (e) { if (e.target === el.about) closeAbout(); });
  el.aboutShowIntro.addEventListener('click', function () { closeAbout(); openIntro(); });

  el.introOk.addEventListener('click', closeIntro);
  el.intro.addEventListener('click', function (e) { if (e.target === el.intro) closeIntro(); });

  document.addEventListener('keydown', function (e) {
    if (!el.intro.hidden) { if (e.key === 'Escape') closeIntro(); return; }
    if (!el.about.hidden) { if (e.key === 'Escape') closeAbout(); return; }
    if (!el.modal.hidden) { if (e.key === 'Escape') closeModal(); return; }
    if (state.view === 'mistakes') return;
    if (e.key === 'ArrowLeft') nextAction();
    if (e.key === 'ArrowRight') step(-1);
  });

  buildShuffles();
  load();
  render();
  if (!introSeen()) openIntro();
})();
