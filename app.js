(function () {
  'use strict';

  const D = window.KXF_DATA;
  const app = document.getElementById('app');

  // ---------- Storage (wrong answers, best scores, theme) ----------
  const LS_KEY = 'kxf_imtihon_state_v1';
  const loadState = () => {
    try {
      return JSON.parse(localStorage.getItem(LS_KEY) || '{}');
    } catch {
      return {};
    }
  };
  const saveState = (s) => localStorage.setItem(LS_KEY, JSON.stringify(s));
  const store = loadState();
  store.wrong = store.wrong || {}; // { subjectId: [questionId, ...] }
  store.best = store.best || {};   // { subjectId: { pct, correct, total, date } }
  store.theme = store.theme || 'dark';

  document.documentElement.setAttribute('data-theme', store.theme);
  const btnTheme = document.getElementById('btnTheme');
  const syncThemeBtn = () => {
    btnTheme.textContent = store.theme === 'dark' ? '☀️' : '🌙';
  };
  syncThemeBtn();
  btnTheme.addEventListener('click', () => {
    store.theme = store.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', store.theme);
    saveState(store);
    syncThemeBtn();
  });

  // ---------- Subjects Registry ----------
  const SUBJECTS = [
    {
      id: 'tarix',
      name: 'O‘zbekistonning eng yangi tarixi',
      short: 'Tarix',
      icon: '🏛️',
      color: '#f59e0b',
      desc: '300 talik javobli baza, 15 mavzu testi, 13 bob konspektlar, qonunlar, korxonalar va QuizBot testlar.',
      mcqs: D.tarix.mcqs,
      quizbot: D.quizbot.tarix || [],
      defaultTab: 'test',
      examCount: 30,
      examMins: 60
    },
    {
      id: 'dasturlash',
      name: 'Dasturlash - 1 (C / C++)',
      short: 'Dasturlash-1',
      icon: '💻',
      color: '#3b82f6',
      desc: '332 ta yozma va tekshirilgan C/C++ test savoli (baza + daftar + 2025 real imtihon) va 35 ta konspekt.',
      mcqs: D.dasturlash,
      quizbot: [],
      defaultTab: 'test',
      examCount: 30,
      examMins: 60
    },
    {
      id: 'hisob',
      name: 'Hisob - 1 (Calculus)',
      short: 'Hisob-1',
      icon: '📐',
      color: '#10b981',
      desc: '266 ta yozma yechimli test (Hisob 6kr + 2024 imtihon rasmlaridan olingan), 226 ta 14-tip misol va 20 konspekt.',
      mcqs: D.hisob_mcqs || [],
      quizbot: [],
      defaultTab: 'test',
      examCount: 30,
      examMins: 60
    },
    {
      id: 'fizika',
      name: 'Fizika - 1',
      short: 'Fizika-1',
      icon: '⚡',
      color: '#8b5cf6',
      desc: 'Barcha imtihon skrinshotlaridan yozma olingan 44 ta real TATU masalasi (yechimlari bilan) va QuizBot.',
      mcqs: D.fizika,
      quizbot: D.quizbot.fizika || [],
      defaultTab: 'test',
      examCount: 30,
      examMins: 60
    },
    {
      id: 'english',
      name: 'Ingliz tili - 1',
      short: 'Ingliz tili-1',
      icon: '🇬🇧',
      color: '#ec4899',
      desc: 'Real imtihon skrinshotlaridan yig‘ilgan 20 ta grammatika savoli va Solutions Unit 1–9 QuizBot testlari.',
      mcqs: D.english,
      quizbot: D.quizbot.english || [],
      defaultTab: 'test',
      examCount: 20,
      examMins: 60
    },
    {
      id: 'akademik',
      name: 'Akademik yozuv',
      short: 'Akademik yozuv',
      icon: '📝',
      color: '#06b6d4',
      desc: '49 ta to‘liq ishlangan imtihon varianti (tezisli reja, ilmiy taqriz, annotatsiya) va yakuniy savollar.',
      mcqs: [],
      quizbot: [],
      defaultTab: 'variants',
      examCount: 0,
      examMins: 60
    }
  ];

  // ---------- Helpers ----------
  const esc = (s) => String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  const formatTime = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const addWrong = (subjId, qId) => {
    const list = store.wrong[subjId] || [];
    if (!list.includes(qId)) {
      list.push(qId);
      store.wrong[subjId] = list;
      saveState(store);
    }
  };
  const removeWrong = (subjId, qId) => {
    if (!store.wrong[subjId]) return;
    store.wrong[subjId] = store.wrong[subjId].filter(id => id !== qId);
    saveState(store);
  };

  // ---------- Global View State ----------
  let activeSubj = null;
  let activeTab = null;
  let activeTimer = null;
  let quiz = null;
  let fc = null;
  let lightboxList = [];
  let lightboxIdx = 0;

  const stopTimer = () => {
    if (activeTimer) {
      clearInterval(activeTimer);
      activeTimer = null;
    }
  };

  // ---------- Lightbox ----------
  const lbModal = document.getElementById('lightboxModal');
  const lbImg = document.getElementById('lightboxImg');
  const lbTitle = document.getElementById('lightboxTitle');
  const lbCap = document.getElementById('lightboxCaption');

  const openLightbox = (list, idx) => {
    lightboxList = list;
    lightboxIdx = idx;
    renderLightbox();
    lbModal.classList.add('open');
  };
  const renderLightbox = () => {
    const item = lightboxList[lightboxIdx];
    if (!item) return;
    lbImg.src = item.src;
    lbTitle.textContent = `${lightboxIdx + 1} / ${lightboxList.length}` + (item.topic ? ` · ${item.topic}` : '');
    lbCap.textContent = item.caption || '';
  };
  const closeLightbox = () => lbModal.classList.remove('open');
  document.getElementById('lightboxClose').onclick = closeLightbox;
  document.getElementById('lightboxX').onclick = closeLightbox;
  document.getElementById('lightboxPrev').onclick = () => {
    lightboxIdx = (lightboxIdx - 1 + lightboxList.length) % lightboxList.length;
    renderLightbox();
  };
  document.getElementById('lightboxNext').onclick = () => {
    lightboxIdx = (lightboxIdx + 1) % lightboxList.length;
    renderLightbox();
  };

  // ---------- Global Search ----------
  const searchInput = document.getElementById('globalSearch');
  const searchModal = document.getElementById('searchModal');
  const searchResults = document.getElementById('searchResults');
  const closeSearch = () => searchModal.classList.remove('open');
  document.getElementById('searchClose').onclick = closeSearch;
  document.getElementById('searchX').onclick = closeSearch;

  searchInput.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const q = searchInput.value.trim().toLowerCase();
    if (q.length < 2) return;
    runGlobalSearch(q);
  });

  const runGlobalSearch = (q) => {
    const hits = [];
    for (const s of SUBJECTS) {
      for (const m of s.mcqs) {
        if ((m.q + ' ' + (m.options || []).join(' ')).toLowerCase().includes(q)) {
          hits.push({ subj: s.id, label: `${s.short} · Test`, text: m.q.slice(0, 150), tab: 'test' });
        }
      }
    }
    for (const n of D.tarix.notes) {
      if ((n.title + ' ' + n.text).toLowerCase().includes(q)) {
        hits.push({ subj: 'tarix', label: `Tarix · Konspekt (${n.title})`, text: n.text.slice(0, 160), tab: 'notes' });
      }
    }
    for (const v of D.akademik.variants) {
      if ((v.title + ' ' + v.text).toLowerCase().includes(q)) {
        hits.push({ subj: 'akademik', label: `Akademik yozuv · ${v.title}`, text: v.text.slice(0, 160), tab: 'variants' });
      }
    }
    for (const g of D.hisob_guides) {
      if ((g.title + ' ' + g.text).toLowerCase().includes(q)) {
        hits.push({ subj: 'hisob', label: `Hisob-1 · ${g.title}`, text: g.text.slice(0, 160), tab: 'guides' });
      }
    }
    for (const n of (D.dasturlash_notes || [])) {
      if (n.text.toLowerCase().includes(q)) {
        hits.push({ subj: 'dasturlash', label: `Dasturlash-1 · Kod/Konspekt`, text: n.text.slice(0, 160), tab: 'notes' });
      }
    }

    searchResults.innerHTML = hits.length
      ? hits.slice(0, 40).map((h, i) => `
          <div class="sr-item" data-i="${i}">
            <small>${esc(h.label)}</small>
            <p>${esc(h.text)}</p>
          </div>
        `).join('')
      : `<p style="color:var(--muted);text-align:center;padding:24px">«${esc(q)}» bo‘yicha natija topilmadi.</p>`;

    searchResults.querySelectorAll('.sr-item').forEach((el) => {
      el.onclick = () => {
        const h = hits[Number(el.dataset.i)];
        closeSearch();
        openSubject(h.subj, h.tab);
      };
    });
    searchModal.classList.add('open');
  };

  // ---------- Home ----------
  const renderHome = () => {
    stopTimer();
    quiz = null;
    fc = null;
    activeSubj = null;

    const totalMcqs = SUBJECTS.reduce((s, x) => s + x.mcqs.length, 0);
    const totalQB = Object.values(D.quizbot).reduce((s, a) => s + a.length, 0);
    const totalWrong = Object.values(store.wrong).reduce((s, a) => s + a.length, 0);

    app.innerHTML = `
      <section class="hero">
        <div>
          <h1>KXF Sessiya — Imtihonga tayyorlanish</h1>
          <p>Telegram kanalingizdagi <strong>6 ta fan</strong> bo‘yicha barcha saralangan testlar, 1 soatlik real imtihon simulyatori, yechimlar, formulalar, konspektlar va QuizBot havolalari bitta joyda.</p>
        </div>
        <div class="hero-stats">
          <div class="stat-pill"><strong>${totalMcqs}</strong><span>Tayyor test savoli</span></div>
          <div class="stat-pill"><strong>${totalQB}</strong><span>QuizBot to‘plami</span></div>
          <div class="stat-pill"><strong>${D.akademik.variants.length}</strong><span>Ishlangan variant</span></div>
          <div class="stat-pill"><strong>${totalWrong}</strong><span>Saqlangan xato</span></div>
        </div>
      </section>

      <div class="section-title">
        <h2>Fanlar (6 ta)</h2>
        <span>Imtihon vaqti: 60 daqiqa · Qayta topshirishdan saqlanamiz!</span>
      </div>

      <section class="subject-grid">
        ${SUBJECTS.map((s) => {
          const wrongCnt = (store.wrong[s.id] || []).length;
          const best = store.best[s.id];
          const badges = [];
          if (s.mcqs.length) badges.push(`<span class="tag tag-accent">${s.mcqs.length} ta test</span>`);
          if (s.quizbot.length) badges.push(`<span class="tag">${s.quizbot.length} QuizBot</span>`);
          if (s.id === 'tarix') badges.push(`<span class="tag">${D.tarix.notes.length} konspekt</span>`);
          if (s.id === 'dasturlash') badges.push(`<span class="tag">${(D.dasturlash_notes || []).length} konspekt</span>`);
          if (s.id === 'hisob') badges.push(`<span class="tag">226 misol · ${D.hisob_guides.length} mavzu</span>`);
          if (s.id === 'akademik') badges.push(`<span class="tag tag-accent">${D.akademik.variants.length} variant</span>`);
          if (best) badges.push(`<span class="tag tag-ok">Rekord: ${best.pct}%</span>`);
          if (wrongCnt) badges.push(`<span class="tag tag-warn">Xatolar: ${wrongCnt}</span>`);
          return `
            <button class="subject-card" style="--sub-color:${s.color}" data-subj="${s.id}">
              <div class="sub-top">
                <span class="sub-icon">${s.icon}</span>
                <div>
                  <h3>${esc(s.short)}</h3>
                  <small>${esc(s.name)}</small>
                </div>
              </div>
              <p class="sub-desc">${esc(s.desc)}</p>
              <div class="sub-tags">${badges.join('')}</div>
            </button>
          `;
        }).join('')}
      </section>
    `;

    app.querySelectorAll('.subject-card').forEach((card) => {
      card.onclick = () => openSubject(card.dataset.subj);
    });
  };

  // ---------- Open Subject ----------
  const getTabs = (s) => {
    const tabs = [];
    if (s.mcqs.length) tabs.push({ id: 'test', label: `🧪 Test & Simulyator (${s.mcqs.length})` });
    if (s.id === 'tarix') {
      tabs.push({ id: 'flash', label: `🃏 Fleshkartalar (${D.tarix.mcqs.length})` });
      tabs.push({ id: 'mavzu_tests', label: `📋 Mavzu & Begzod testlar (${D.tarix.topicTests.length + (D.tarix_begzod || []).length})` });
      tabs.push({ id: 'notes', label: `📚 Konspekt & PPTX (${D.tarix.notes.length + (D.tarix_pptx || []).length + (D.tarix_docs || []).length})` });
    }
    if (s.id === 'dasturlash') {
      tabs.push({ id: 'notes', label: `💡 C++ kodlar & konspekt (${(D.dasturlash_notes || []).length})` });
    }
    if (s.id === 'hisob') {
      const hRows = (D.hisob_tips_structured || []).reduce((a, t) => a + t.rows.length, 0);
      tabs.push({ id: 'flash', label: `🃏 Fleshkartalar (${(D.hisob_mcqs || []).length})` });
      tabs.push({ id: 'tips', label: `🧮 14 tip misollar (${hRows})` });
      tabs.push({ id: 'guides', label: `📖 20 mavzu konspekt` });
    }
    if (s.id === 'akademik') {
      tabs.push({ id: 'variants', label: `📄 Ishlangan variantlar (${D.akademik.variants.length})` });
      tabs.push({ id: 'questions', label: `❓ Yakuniy savollar` });
    }
    if (s.quizbot.length) {
      tabs.push({ id: 'quizbot', label: `🎲 QuizBot (${s.quizbot.length})` });
    }
    return tabs;
  };

  const openSubject = (subjId, tabId = null) => {
    stopTimer();
    quiz = null;
    fc = null;
    activeSubj = SUBJECTS.find(x => x.id === subjId);
    if (!activeSubj) return renderHome();
    activeTab = tabId || activeSubj.defaultTab;
    renderSubject();
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const renderSubject = () => {
    const s = activeSubj;
    const tabs = getTabs(s);
    app.innerHTML = `
      <div class="sub-header">
        <div class="sub-header-left">
          <button class="btn btn-sm" id="btnBack">← Fanlar</button>
          <span class="sub-icon" style="border:1px solid ${s.color}">${s.icon}</span>
          <div>
            <h1>${esc(s.name)}</h1>
            <small>${esc(s.desc)}</small>
          </div>
        </div>
      </div>

      <div class="tabs">
        ${tabs.map(t => `<button class="tab ${t.id === activeTab ? 'active' : ''}" data-tab="${t.id}">${esc(t.label)}</button>`).join('')}
      </div>

      <div id="tabBody"></div>
    `;

    document.getElementById('btnBack').onclick = renderHome;
    app.querySelectorAll('.tab').forEach(b => {
      b.onclick = () => {
        stopTimer();
        quiz = null;
        fc = null;
        activeTab = b.dataset.tab;
        renderSubject();
      };
    });

    const body = document.getElementById('tabBody');
    if (activeTab === 'test') renderTestSetup(body, s);
    else if (activeTab === 'flash') renderFlashcards(body, s);
    else if (activeTab === 'mavzu_tests') renderMavzuTests(body);
    else if (activeTab === 'notes' && s.id === 'tarix') renderTarixNotes(body);
    else if (activeTab === 'notes' && s.id === 'dasturlash') renderDasturlashNotes(body);
    else if (activeTab === 'tips') renderHisobTips(body);
    else if (activeTab === 'guides') renderHisobGuides(body);
    else if (activeTab === 'variants') renderAkademikVariants(body);
    else if (activeTab === 'questions') renderAkademikQuestions(body);
    else if (activeTab === 'quizbot') renderQuizBot(body, s.quizbot);
  };

  // ---------- Test Setup ----------
  const renderTestSetup = (container, s) => {
    const topics = [...new Set(s.mcqs.map(m => m.topic).filter(Boolean))];
    const wrongIds = store.wrong[s.id] || [];
    const best = store.best[s.id];

    container.innerHTML = `
      <div class="panel">
        <div class="filter-row">
          <label style="font-size:13px;color:var(--muted)">Mavzu:</label>
          <select id="selTopic" class="input">
            <option value="">Barchasi (${s.mcqs.length} ta)</option>
            ${topics.map(t => {
              const cnt = s.mcqs.filter(m => m.topic === t).length;
              return `<option value="${esc(t)}">${esc(t)} (${cnt})</option>`;
            }).join('')}
          </select>
          <label style="font-size:13px;color:var(--muted)">Savol soni:</label>
          <select id="selCount" class="input">
            <option value="15">15 ta</option>
            <option value="20" ${s.examCount <= 20 ? 'selected' : ''}>20 ta</option>
            <option value="30" ${s.examCount >= 30 ? 'selected' : ''}>30 ta (real)</option>
            <option value="50">50 ta</option>
            <option value="9999">Hammasi (${s.mcqs.length})</option>
          </select>
          ${best ? `<span class="tag tag-ok">Eng yaxshi: ${best.pct}% (${best.correct}/${best.total})</span>` : ''}
        </div>

        <div class="mode-grid">
          <div class="mode-card">
            <h4>🎯 Real imtihon (60 daqiqa)</h4>
            <p>Taymer bilan, javoblar yakunda ko‘rsatiladi. Haqiqiy TATU sessiyadek.</p>
            <button class="btn btn-primary" id="startExam" style="margin-top:auto">Imtihonni boshlash</button>
          </div>
          <div class="mode-card">
            <h4>⚡ Mashq rejimi</h4>
            <p>Har bir savolda darrov to‘g‘ri javob va qisqa izoh ko‘rasiz.</p>
            <button class="btn" id="startPractice" style="margin-top:auto">Mashqni boshlash</button>
          </div>
          <div class="mode-card">
            <h4>🔁 Xatolar ustida ishlash</h4>
            <p>Avval adashgan savollaringiz: <strong>${wrongIds.length} ta</strong>.</p>
            <button class="btn ${wrongIds.length ? 'btn-danger' : ''}" id="startWrong" ${wrongIds.length ? '' : 'disabled'} style="margin-top:auto">Xatolarni qayta yechish</button>
          </div>
        </div>
      </div>

      <div class="panel">
        <div class="section-title" style="margin-bottom:8px">
          <h2>Savollar ro‘yxati (tez ko‘rish)</h2>
          <input id="filterQ" class="input" type="search" placeholder="Savol ichidan qidirish..." style="width:240px" />
        </div>
        <div id="qPreviewList" class="accordion-list"></div>
      </div>
    `;

    const getPool = () => {
      const topic = document.getElementById('selTopic').value;
      const count = Number(document.getElementById('selCount').value);
      let pool = topic ? s.mcqs.filter(m => m.topic === topic) : s.mcqs.slice();
      return shuffle(pool).slice(0, Math.min(count, pool.length));
    };

    document.getElementById('startExam').onclick = () => startQuiz(s, getPool(), 'exam', 60 * 60);
    document.getElementById('startPractice').onclick = () => startQuiz(s, getPool(), 'practice', 0);
    document.getElementById('startWrong').onclick = () => {
      const pool = s.mcqs.filter(m => (store.wrong[s.id] || []).includes(m.id));
      if (pool.length) startQuiz(s, shuffle(pool), 'practice', 0);
    };

    const renderPreview = (qText) => {
      const low = (qText || '').toLowerCase();
      const filtered = low ? s.mcqs.filter(m => (m.q + ' ' + m.options.join(' ')).toLowerCase().includes(low)) : s.mcqs.slice(0, 25);
      document.getElementById('qPreviewList').innerHTML = filtered.slice(0, 60).map((m, i) => `
        <details class="acc-item">
          <summary><span>${i + 1}. ${esc(m.q.replace(/\n/g, ' ').slice(0, 110))}</span><span class="tag">${esc(m.topic || '')}</span></summary>
          <div class="acc-body">
            <div style="margin-bottom:10px;white-space:pre-wrap;font-weight:600">${esc(m.q)}</div>
            <div style="margin-bottom:10px">${m.options.map((o, oi) => `<div style="padding:4px 0;color:${oi === m.answer ? 'var(--success)' : 'var(--muted)'}">${String.fromCharCode(65 + oi)}) ${esc(o)} ${oi === m.answer ? '✅' : ''}</div>`).join('')}</div>
            ${m.explain ? `<div class="explain-box ok">${esc(m.explain)}</div>` : ''}
          </div>
        </details>
      `).join('') || `<p style="color:var(--muted)">Topilmadi.</p>`;
    };
    renderPreview('');
    document.getElementById('filterQ').addEventListener('input', (e) => renderPreview(e.target.value));
  };

  // ---------- Quiz Runner ----------
  const startQuiz = (subj, questions, mode, totalSec) => {
    stopTimer();
    quiz = {
      subj,
      mode, // 'exam' | 'practice'
      questions,
      answers: new Array(questions.length).fill(null),
      idx: 0,
      finished: false,
      timeLeft: totalSec,
      startedAt: Date.now()
    };
    if (mode === 'exam' && totalSec > 0) {
      activeTimer = setInterval(() => {
        if (!quiz || quiz.finished) return stopTimer();
        quiz.timeLeft--;
        const tEl = document.getElementById('quizTimer');
        if (tEl) {
          tEl.textContent = '⏱ ' + formatTime(Math.max(0, quiz.timeLeft));
          tEl.classList.toggle('urgent', quiz.timeLeft < 300);
        }
        if (quiz.timeLeft <= 0) finishQuiz();
      }, 1000);
    }
    renderQuiz();
  };

  const finishQuiz = () => {
    stopTimer();
    quiz.finished = true;
    let correct = 0;
    quiz.questions.forEach((m, i) => {
      if (quiz.answers[i] === m.answer) {
        correct++;
        removeWrong(quiz.subj.id, m.id);
      } else {
        addWrong(quiz.subj.id, m.id);
      }
    });
    const pct = Math.round((correct / quiz.questions.length) * 100);
    const prev = store.best[quiz.subj.id];
    if (!prev || pct >= prev.pct) {
      store.best[quiz.subj.id] = { pct, correct, total: quiz.questions.length, date: new Date().toLocaleDateString() };
      saveState(store);
    }
    renderQuizResult(correct, pct);
  };

  const renderQuiz = () => {
    const body = document.getElementById('tabBody');
    const q = quiz.questions[quiz.idx];
    const userAns = quiz.answers[quiz.idx];
    const showFeedback = quiz.mode === 'practice' && userAns !== null;
    const isCode = q.q.includes('#include') || q.q.includes('cout') || q.q.includes('printf') || q.q.includes('for (') || q.q.includes('switch (') || q.q.includes('try {') || q.q.includes('class Test');
    const answeredCount = quiz.answers.filter(x => x !== null).length;
    const pct = Math.round((answeredCount / quiz.questions.length) * 100);

    body.innerHTML = `
      <div class="quiz-topbar">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <button class="btn btn-sm" id="btnExitQuiz">← Chiqish</button>
          <span class="tag tag-accent">${quiz.mode === 'exam' ? 'Real imtihon' : 'Mashq'} · ${quiz.idx + 1} / ${quiz.questions.length}</span>
          ${q.points ? `<span class="tag">Ball: ${q.points}</span>` : ''}
        </div>
        <div style="display:flex;align-items:center;gap:8px">
          ${quiz.mode === 'exam' ? `<span class="timer-badge ${quiz.timeLeft < 300 ? 'urgent' : ''}" id="quizTimer">⏱ ${formatTime(quiz.timeLeft)}</span>` : ''}
          <button class="btn btn-sm btn-success" id="btnFinishQuiz">Yakunlash (${answeredCount}/${quiz.questions.length})</button>
        </div>
      </div>

      <div class="progress-bar"><div style="width:${pct}%"></div></div>

      <div class="q-nav-grid">
        ${quiz.questions.map((item, i) => {
          const a = quiz.answers[i];
          let cls = 'q-num';
          if (i === quiz.idx) cls += ' current';
          if (a !== null) {
            if (quiz.mode === 'practice') cls += (a === item.answer ? ' correct' : ' wrong');
            else cls += ' answered';
          }
          return `<button class="${cls}" data-i="${i}">${i + 1}</button>`;
        }).join('')}
      </div>

      <div class="question-card">
        <div class="q-meta">
          <span class="tag">${esc(q.topic || quiz.subj.short)}</span>
          ${q.image ? `<button class="btn btn-sm" id="btnShowOrig">📷 Asl rasmni ko‘rish</button>` : ''}
        </div>
        <p class="q-text ${isCode ? 'has-code' : ''}">${esc(q.q)}</p>

        <div class="options">
          ${q.options.map((opt, oi) => {
            let cls = 'opt-btn';
            if (showFeedback) {
              if (oi === q.answer) cls += ' correct';
              else if (oi === userAns) cls += ' wrong';
            } else if (oi === userAns) {
              cls += ' selected';
            }
            return `
              <button class="${cls}" data-oi="${oi}" ${showFeedback ? 'disabled' : ''}>
                <span class="opt-letter">${String.fromCharCode(65 + oi)}</span>
                <span>${esc(opt)}</span>
              </button>
            `;
          }).join('')}
        </div>

        ${showFeedback ? `
          <div class="explain-box ${userAns === q.answer ? 'ok' : 'bad'}">
            <strong>${userAns === q.answer ? '✅ To‘g‘ri!' : '❌ Xato! To‘g‘ri javob: ' + String.fromCharCode(65 + q.answer)}</strong>
            ${q.explain ? `<div style="margin-top:4px">${esc(q.explain)}</div>` : ''}
          </div>
        ` : ''}

        <div class="q-footer">
          <button class="btn" id="btnPrev" ${quiz.idx === 0 ? 'disabled' : ''}>← Oldingi</button>
          <span style="color:var(--muted);font-size:12px">Klaviatura: 1–4 tanlash, ← → o‘tish</span>
          <button class="btn btn-primary" id="btnNext">${quiz.idx === quiz.questions.length - 1 ? 'Yakunlash ✓' : 'Keyingi →'}</button>
        </div>
      </div>
    `;

    document.getElementById('btnExitQuiz').onclick = () => {
      stopTimer();
      quiz = null;
      renderSubject();
    };
    document.getElementById('btnFinishQuiz').onclick = finishQuiz;
    document.getElementById('btnPrev').onclick = () => { if (quiz.idx > 0) { quiz.idx--; renderQuiz(); } };
    document.getElementById('btnNext').onclick = () => {
      if (quiz.idx < quiz.questions.length - 1) { quiz.idx++; renderQuiz(); }
      else finishQuiz();
    };
    if (q.image) {
      document.getElementById('btnShowOrig').onclick = () => openLightbox([{ src: q.image, caption: q.q, topic: q.topic }], 0);
    }

    body.querySelectorAll('.q-num').forEach(b => {
      b.onclick = () => { quiz.idx = Number(b.dataset.i); renderQuiz(); };
    });
    body.querySelectorAll('.opt-btn').forEach(b => {
      b.onclick = () => {
        const oi = Number(b.dataset.oi);
        quiz.answers[quiz.idx] = oi;
        if (quiz.mode === 'practice') {
          if (oi === q.answer) removeWrong(quiz.subj.id, q.id);
          else addWrong(quiz.subj.id, q.id);
        }
        renderQuiz();
      };
    });
  };

  const renderQuizResult = (correct, pct) => {
    const body = document.getElementById('tabBody');
    const pass = pct >= 60;
    const wrongItems = quiz.questions.map((m, i) => ({ m, a: quiz.answers[i], i })).filter(x => x.a !== x.m.answer);

    body.innerHTML = `
      <div class="result-card">
        <div class="tag ${pass ? 'tag-ok' : 'tag-warn'}">${pass ? 'O‘TDI (60%+)' : 'YANA MASHQ KERAK'}</div>
        <div class="result-score ${pass ? 'pass' : 'fail'}">${pct}%</div>
        <p style="margin:0 0 18px;color:var(--muted)">To‘g‘ri javoblar: <strong>${correct} / ${quiz.questions.length}</strong> · Xatolar: <strong>${wrongItems.length}</strong></p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
          <button class="btn btn-primary" id="btnRetry">Yangi test</button>
          ${wrongItems.length ? `<button class="btn btn-danger" id="btnRetryWrong">Xatolarni qayta yechish (${wrongItems.length})</button>` : ''}
          <button class="btn" id="btnBackSubj">Orqaga</button>
        </div>
      </div>

      ${wrongItems.length ? `
        <div class="panel">
          <h3 style="margin:0 0 12px">Xato va belgilanmagan savollar tahlili</h3>
          <div class="accordion-list">
            ${wrongItems.map(({ m, a, i }) => `
              <details class="acc-item" open>
                <summary><span>${i + 1}. ${esc(m.q.replace(/\n/g, ' ').slice(0, 100))}</span><span class="tag tag-warn">Xato</span></summary>
                <div class="acc-body">
                  <div style="font-weight:600;margin-bottom:8px;white-space:pre-wrap">${esc(m.q)}</div>
                  <div style="color:var(--danger);margin-bottom:4px">Sizning javobingiz: ${a === null ? 'Belgilamadingiz' : String.fromCharCode(65 + a) + ') ' + esc(m.options[a])}</div>
                  <div style="color:var(--success);margin-bottom:8px">To‘g‘ri javob: ${String.fromCharCode(65 + m.answer)}) ${esc(m.options[m.answer])}</div>
                  ${m.explain ? `<div class="explain-box ok">${esc(m.explain)}</div>` : ''}
                </div>
              </details>
            `).join('')}
          </div>
        </div>
      ` : ''}
    `;

    document.getElementById('btnBackSubj').onclick = () => { quiz = null; renderSubject(); };
    document.getElementById('btnRetry').onclick = () => startQuiz(quiz.subj, shuffle(quiz.subj.mcqs).slice(0, quiz.questions.length), quiz.mode, 60 * 60);
    if (wrongItems.length) {
      document.getElementById('btnRetryWrong').onclick = () => startQuiz(quiz.subj, shuffle(wrongItems.map(x => x.m)), 'practice', 0);
    }
  };

  // Keyboard shortcuts during quiz
  document.addEventListener('keydown', (e) => {
    if (lbModal.classList.contains('open')) {
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowLeft') document.getElementById('lightboxPrev').click();
      if (e.key === 'ArrowRight') document.getElementById('lightboxNext').click();
      return;
    }
    if (!quiz || quiz.finished) return;
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    if (['1', '2', '3', '4'].includes(e.key)) {
      const idx = Number(e.key) - 1;
      const btn = app.querySelector(`.opt-btn[data-oi="${idx}"]`);
      if (btn && !btn.disabled) btn.click();
    } else if (e.key === 'ArrowRight') {
      const btn = document.getElementById('btnNext');
      if (btn) btn.click();
    } else if (e.key === 'ArrowLeft') {
      const btn = document.getElementById('btnPrev');
      if (btn && !btn.disabled) btn.click();
    }
  });

  // ---------- Flashcards (Tarix) ----------
  const renderFlashcards = (body, s) => {
    if (!fc) fc = { deck: shuffle(s.mcqs), idx: 0, flipped: false };
    const item = fc.deck[fc.idx];
    body.innerHTML = `
      <div class="filter-row">
        <span class="tag tag-accent">${fc.idx + 1} / ${fc.deck.length}</span>
        <button class="btn btn-sm" id="fcShuffle">🔀 Aralashtirish</button>
      </div>
      <div class="flashcard ${fc.flipped ? 'flipped' : ''}" id="fcCard">
        <div class="fc-label">${fc.flipped ? 'To‘g‘ri javob (yana bosib savolga qayting)' : 'Savol (javobni ko‘rish uchun bosing)'}</div>
        <div class="fc-text">${esc(fc.flipped ? (item.answerText || item.options[item.answer]) : item.q)}</div>
      </div>
      <div style="display:flex;justify-content:center;gap:10px">
        <button class="btn" id="fcPrev">← Oldingi</button>
        <button class="btn btn-primary" id="fcFlip">${fc.flipped ? 'Savolni ko‘rish' : 'Javobni ko‘rish'}</button>
        <button class="btn" id="fcNext">Keyingi →</button>
      </div>
    `;
    document.getElementById('fcCard').onclick = () => { fc.flipped = !fc.flipped; renderFlashcards(body, s); };
    document.getElementById('fcFlip').onclick = () => { fc.flipped = !fc.flipped; renderFlashcards(body, s); };
    document.getElementById('fcPrev').onclick = () => { fc.idx = (fc.idx - 1 + fc.deck.length) % fc.deck.length; fc.flipped = false; renderFlashcards(body, s); };
    document.getElementById('fcNext').onclick = () => { fc.idx = (fc.idx + 1) % fc.deck.length; fc.flipped = false; renderFlashcards(body, s); };
    document.getElementById('fcShuffle').onclick = () => { fc.deck = shuffle(fc.deck); fc.idx = 0; fc.flipped = false; renderFlashcards(body, s); };
  };

  // ---------- Tarix Mavzu Tests & Notes ----------
  const renderMavzuTests = (body) => {
    const begzod = D.tarix_begzod || [];
    body.innerHTML = `
      <div class="panel" style="border-left:3px solid var(--warn)">
        <strong>Eslatma:</strong> Bu 15 ta mavzu testlari va Begzod bazasi (13 ta mavzu) kanaldan kelgan asl <code>.docx</code> fayllar — ularda javob kaliti belgilanmagan. Javobli 272 ta savol uchun <strong>«Test & Simulyator»</strong> bo‘limidan foydalaning.
      </div>
      <div class="accordion-list">
        ${D.tarix.topicTests.map(t => `
          <details class="acc-item">
            <summary><span>${esc(t.title)}</span><span class="tag tag-warn">Kalitsiz</span></summary>
            <div class="acc-body">${esc(t.text)}</div>
          </details>
        `).join('')}
        ${begzod.map(b => `
          <details class="acc-item">
            <summary><span>${esc(b.title)}</span><span class="tag tag-accent">Begzod bazasi</span></summary>
            <div class="acc-body">${esc(b.text)}</div>
          </details>
        `).join('')}
      </div>
    `;
  };

  const renderTarixNotes = (body) => {
    const allNotes = [
      ...D.tarix.notes.map(n => ({ ...n, badge: 'Bob / Konspekt' })),
      ...(D.tarix_pptx || []).map(p => ({ ...p, badge: 'PPTX slaydlar' })),
      ...(D.tarix_docs || []).map(d => ({ ...d, badge: 'DOC fayl' }))
    ];
    body.innerHTML = `
      <div class="filter-row">
        <input id="noteSearch" class="input" type="search" placeholder="Konspekt, PPTX yoki atama qidirish..." style="width:100%;max-width:380px" />
      </div>
      <div class="accordion-list" id="notesList"></div>
    `;
    const draw = (q) => {
      const low = (q || '').toLowerCase();
      const list = low ? allNotes.filter(n => (n.title + ' ' + n.text).toLowerCase().includes(low)) : allNotes;
      document.getElementById('notesList').innerHTML = list.map((n, i) => `
        <details class="acc-item" ${i === 0 && low ? 'open' : ''}>
          <summary><span>${esc(n.title)}</span><span class="tag">${esc(n.badge)} · ${Math.max(1, Math.round(n.text.length / 1000))} KB</span></summary>
          <div class="acc-body">${esc(n.text)}</div>
        </details>
      `).join('') || `<p style="color:var(--muted)">Topilmadi.</p>`;
    };
    draw('');
    document.getElementById('noteSearch').addEventListener('input', (e) => draw(e.target.value));
  };

  // ---------- Dasturlash Notes ----------
  const renderDasturlashNotes = (body) => {
    const notes = D.dasturlash_notes || [];
    body.innerHTML = `
      <div class="accordion-list">
        ${notes.map((n, i) => `
          <details class="acc-item" ${i < 4 ? 'open' : ''}>
            <summary><span>${esc(n.text.split('\n')[0].slice(0, 80))}</span><span class="tag">${esc(n.topic)}</span></summary>
            <div class="acc-body"><pre class="code-block">${esc(n.text)}</pre></div>
          </details>
        `).join('')}
      </div>
    `;
  };

  // ---------- Gallery ----------
  const renderGallery = (body, photos, showTopicFilter) => {
    const topics = showTopicFilter ? [...new Set(photos.map(p => p.topic).filter(Boolean))] : [];
    body.innerHTML = `
      <div class="filter-row">
        ${showTopicFilter ? `
          <select id="galTopic" class="input">
            <option value="">Barcha mavzular (${photos.length})</option>
            ${topics.map(t => `<option value="${esc(t)}">${esc(t)}</option>`).join('')}
          </select>
        ` : ''}
        <input id="galSearch" class="input" type="search" placeholder="Izoh bo‘yicha qidirish..." style="width:240px" />
        <span id="galCount" class="tag"></span>
      </div>
      <div class="gallery-grid" id="galGrid"></div>
    `;
    const draw = () => {
      const tVal = showTopicFilter ? document.getElementById('galTopic').value : '';
      const qVal = document.getElementById('galSearch').value.trim().toLowerCase();
      const filtered = photos.filter(p => {
        if (tVal && p.topic !== tVal) return false;
        if (qVal && !(p.caption + ' ' + (p.topic || '')).toLowerCase().includes(qVal)) return false;
        return true;
      });
      document.getElementById('galCount').textContent = `${filtered.length} ta rasm`;
      const grid = document.getElementById('galGrid');
      grid.innerHTML = filtered.map((p, i) => `
        <div class="thumb-card" data-i="${i}">
          <img src="${esc(p.src)}" loading="lazy" alt="" />
          <div class="thumb-cap">${esc(p.caption || p.topic || `Rasm #${p.id}`)}</div>
        </div>
      `).join('');
      grid.querySelectorAll('.thumb-card').forEach(el => {
        el.onclick = () => openLightbox(filtered, Number(el.dataset.i));
      });
    };
    draw();
    if (showTopicFilter) document.getElementById('galTopic').onchange = draw;
    document.getElementById('galSearch').oninput = draw;
  };

  // ---------- Hisob-1 ----------
  const renderParts = (parts) => {
    if (!Array.isArray(parts)) return '';
    return parts.map(p => {
      if (p.t === 'img') return `<img class="formula-inline" src="${esc(p.v)}" loading="lazy" alt="" data-zoom="${esc(p.v)}" />`;
      return esc(p.v);
    }).join(' ');
  };

  const renderHisobTips = (body) => {
    const tips = D.hisob_tips_structured || [];
    body.innerHTML = `
      <div class="panel">
        <strong>100% tushadigan 14 tipdagi misollar (jami ${tips.reduce((a, t) => a + t.rows.length, 0)} ta masala):</strong> Word jadvallaridagi barcha <strong>728 ta formula rasmlari PNG</strong> formatga o‘girilib, har bir misolning sharti va A/B/C/D variantlari bilan tartibli yig‘ilgan. Istalgan formulani bosib kattalashtirishingiz mumkin.
      </div>
      <div class="accordion-list">
        ${tips.map((t, ti) => `
          <details class="acc-item" ${ti === 0 ? 'open' : ''}>
            <summary><span>${esc(t.title)}</span><span class="tag tag-accent">${t.rows.length} ta misol</span></summary>
            <div class="acc-body" style="max-height:700px">
              ${t.rows.map(r => `
                <div class="hisob-row-card">
                  <div class="hisob-q"><strong>${r.num}.</strong> ${renderParts(r.q)}</div>
                  <div class="hisob-opts">
                    ${(r.options || []).map((opt, oi) => `
                      <div class="hisob-opt"><strong>${String.fromCharCode(65 + oi)})</strong> <span>${renderParts(opt)}</span></div>
                    `).join('')}
                  </div>
                </div>
              `).join('')}
            </div>
          </details>
        `).join('')}
      </div>
    `;
    body.querySelectorAll('img[data-zoom]').forEach(img => {
      img.onclick = () => openLightbox([{ src: img.dataset.zoom, caption: 'Formula (kattalashtirilgan)', topic: 'Hisob-1' }], 0);
    });
  };

  const renderSourceFiles = (body, subjId) => {
    const files = (D.source_files && D.source_files[subjId]) || [];
    body.innerHTML = `
      <div class="panel">
        Kompyuteringizdagi <code>C:\\Users\\user\\imtihon-baza\\files</code> papkasidagi <strong>barcha asl fayllar</strong> (jumladan skanerlangan katta PDF kitoblar va bazalar). Xohlasangiz ustiga bosib to‘g‘ridan-to‘g‘ri ochishingiz mumkin.
      </div>
      <div class="file-list">
        ${files.map(f => `
          <div class="file-row">
            <div>
              <strong>${esc(f.name)}</strong>
              <div style="font-size:12px;color:var(--muted)">Hajmi: ${esc(f.size)}${f.unsafe ? ' · ⚠️ Xavfsizlik uchun avtomatik ochilmagan (.exe)' : ''}</div>
            </div>
            ${f.unsafe ? `<span class="tag tag-warn">Bloklangan (.exe)</span>` : `<a class="btn btn-sm btn-primary" href="${esc(f.url)}" target="_blank" rel="noopener">Faylni ochish ↗</a>`}
          </div>
        `).join('')}
      </div>
    `;
  };

  const renderHisobGuides = (body) => {
    body.innerHTML = `
      <div class="accordion-list">
        ${D.hisob_guides.map((g, i) => `
          <details class="acc-item" ${i === 0 ? 'open' : ''}>
            <summary><span>Hisob-1 · ${esc(g.title)}</span><span class="tag">Konspekt</span></summary>
            <div class="acc-body">${esc(g.text)}</div>
          </details>
        `).join('')}
      </div>
    `;
  };

  // ---------- Akademik yozuv ----------
  const renderAkademikVariants = (body) => {
    body.innerHTML = `
      <div class="filter-row">
        <input id="akSearch" class="input" type="search" placeholder="Variant yoki kalit so‘z qidirish..." style="width:100%;max-width:380px" />
        <span id="akCount" class="tag"></span>
      </div>
      <div class="accordion-list" id="akList"></div>
    `;
    const draw = (q) => {
      const low = (q || '').toLowerCase();
      const list = low ? D.akademik.variants.filter(v => (v.title + ' ' + v.text).toLowerCase().includes(low)) : D.akademik.variants;
      document.getElementById('akCount').textContent = `${list.length} ta variant`;
      document.getElementById('akList').innerHTML = list.map((v, i) => `
        <details class="acc-item" ${i === 0 && !low ? 'open' : ''}>
          <summary><span>${esc(v.title)}</span><span class="tag tag-ok">Ishlangan</span></summary>
          <div class="acc-body">${esc(v.text)}</div>
        </details>
      `).join('');
    };
    draw('');
    document.getElementById('akSearch').oninput = (e) => draw(e.target.value);
  };

  const renderAkademikQuestions = (body) => {
    body.innerHTML = `
      <div class="panel">
        <h3 style="margin:0 0 12px">Yakuniy nazorat savollari</h3>
        <div class="acc-body" style="max-height:none;padding:0">${esc(D.akademik.questions.join('\n'))}</div>
      </div>
    `;
  };

  // ---------- QuizBot ----------
  const renderQuizBot = (body, items) => {
    body.innerHTML = `
      <div class="panel">
        Telegram <strong>@QuizBot</strong> dagi tayyor testlar. Istalgan tugmani bossangiz to‘g‘ridan-to‘g‘ri Telegram’da ochiladi.
      </div>
      <div class="quizbot-grid">
        ${items.map(q => `
          <div class="quizbot-card">
            <h4>${esc(q.title)}</h4>
            <div class="quizbot-meta">
              ${q.count ? `<span>🖊 ${q.count} savol</span>` : ''}
              ${q.timer ? `<span>⏱ ${esc(q.timer)}</span>` : ''}
            </div>
            <a class="btn btn-sm btn-primary" href="${esc(q.url)}" target="_blank" rel="noopener" style="margin-top:auto;justify-content:center">Telegram’da boshlash ↗</a>
          </div>
        `).join('')}
      </div>
    `;
  };

  // ---------- Init ----------
  document.getElementById('btnHome').onclick = renderHome;
  renderHome();
})();
