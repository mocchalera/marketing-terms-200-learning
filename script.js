const terms = COURSE_DATA.sections.flatMap((section) => section.terms);

const state = {
  filter: "all",
  chapter: "all",
  query: "",
  activeTerm: null,
  flashIndex: 0,
  flashBack: false,
  quizAnswer: null,
  read: new Set(JSON.parse(localStorage.getItem("marketing-track-read") || "[]")),
};

const els = {
  termCount: document.querySelector("#termCount"),
  chapterCount: document.querySelector("#chapterCount"),
  readCount: document.querySelector("#readCount"),
  chapterMap: document.querySelector("#chapterMap"),
  chapterList: document.querySelector("#chapterList"),
  termGrid: document.querySelector("#termGrid"),
  searchInput: document.querySelector("#searchInput"),
  resultCount: document.querySelector("#resultCount"),
  currentViewTitle: document.querySelector("#currentViewTitle"),
  chips: document.querySelectorAll(".chip"),
  dialog: document.querySelector("#termDialog"),
  closeDialog: document.querySelector("#closeDialog"),
  dialogChapter: document.querySelector("#dialogChapter"),
  dialogTerm: document.querySelector("#dialogTerm"),
  dialogDefinition: document.querySelector("#dialogDefinition"),
  dialogExample: document.querySelector("#dialogExample"),
  markRead: document.querySelector("#markRead"),
  focusTerm: document.querySelector("#focusTerm"),
  flashCard: document.querySelector("#flashCard"),
  flashTerm: document.querySelector("#flashTerm"),
  flashDefinition: document.querySelector("#flashDefinition"),
  prevFlash: document.querySelector("#prevFlash"),
  nextFlash: document.querySelector("#nextFlash"),
  quizQuestion: document.querySelector("#quizQuestion"),
  quizChoices: document.querySelector("#quizChoices"),
  quizFeedback: document.querySelector("#quizFeedback"),
  takeawayList: document.querySelector("#takeawayList"),
};

function normalize(value) {
  return value.toLowerCase().replace(/\s+/g, "");
}

function saveRead() {
  localStorage.setItem("marketing-track-read", JSON.stringify([...state.read]));
  els.readCount.textContent = state.read.size;
}

function getVisibleTerms() {
  const q = normalize(state.query);
  return terms.filter((term) => {
    const matchesFilter = state.filter === "all" || term.difficulty === state.filter;
    const matchesChapter = state.chapter === "all" || String(term.chapter) === state.chapter;
    const haystack = normalize(`${term.term} ${term.definition} ${term.example} ${term.chapterTitle}`);
    return matchesFilter && matchesChapter && (!q || haystack.includes(q));
  });
}

function renderMap() {
  els.chapterMap.innerHTML = COURSE_DATA.sections.map((section, index) => `
    <article class="map-card">
      <span>${index + 1}</span>
      <h3>${section.shortTitle}</h3>
      <p>${section.terms.length} terms / ${section.terms[0].term} から</p>
    </article>
  `).join("");
}

function renderChapterList() {
  const items = [
    `<button class="chapter-button ${state.chapter === "all" ? "active" : ""}" type="button" data-chapter="all">
      <span>All</span><strong>すべての章</strong><small>${terms.length}</small>
    </button>`,
    ...COURSE_DATA.sections.map((section, index) => `
      <button class="chapter-button ${state.chapter === String(index + 1) ? "active" : ""}" type="button" data-chapter="${index + 1}">
        <span>${index + 1}</span><strong>${section.shortTitle}</strong><small>${section.terms.length}</small>
      </button>
    `),
  ];
  els.chapterList.innerHTML = items.join("");
  els.chapterList.querySelectorAll(".chapter-button").forEach((button) => {
    button.addEventListener("click", () => {
      state.chapter = button.dataset.chapter;
      renderAll();
    });
  });
}

function renderTerms() {
  const visible = getVisibleTerms();
  els.resultCount.textContent = `${visible.length}件`;
  if (state.chapter === "all") {
    els.currentViewTitle.textContent = state.filter === "all" ? "すべての用語" : "フィルター中の用語";
  } else {
    const section = COURSE_DATA.sections[Number(state.chapter) - 1];
    els.currentViewTitle.textContent = section.shortTitle;
  }

  if (!visible.length) {
    els.termGrid.innerHTML = `<div class="term-card"><h3>該当なし</h3><p>検索語やフィルターを変えてください。</p></div>`;
    return;
  }

  els.termGrid.innerHTML = visible.map((term) => `
    <article class="term-card ${state.read.has(term.id) ? "read" : ""}" tabindex="0" role="button" data-id="${term.id}">
      <div class="term-meta">
        <span>Ch.${term.chapter} / ${term.chapterTitle}</span>
        <span>${state.read.has(term.id) ? "確認済み" : term.difficulty}</span>
      </div>
      <h3>${term.term}</h3>
      <p>${term.definition}</p>
      <div class="example-mini">例: ${term.example || "教材内の文脈で確認してください。"}</div>
    </article>
  `).join("");

  els.termGrid.querySelectorAll(".term-card").forEach((card) => {
    const open = () => openDialog(card.dataset.id);
    card.addEventListener("click", open);
    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        open();
      }
    });
  });
}

function openDialog(id) {
  const term = terms.find((item) => item.id === id);
  if (!term) return;
  state.activeTerm = term;
  els.dialogChapter.textContent = `Chapter ${term.chapter} / ${term.chapterTitle}`;
  els.dialogTerm.textContent = term.term;
  els.dialogDefinition.textContent = term.definition;
  els.dialogExample.textContent = term.example || "例文はありません。";
  els.markRead.textContent = state.read.has(term.id) ? "確認済みを解除" : "確認済みにする";
  els.dialog.showModal();
}

function renderFlash() {
  const term = terms[state.flashIndex];
  els.flashTerm.textContent = term.term;
  els.flashDefinition.textContent = state.flashBack ? term.definition : "クリックで説明を表示";
}

function shuffle(items) {
  return [...items].sort(() => Math.random() - 0.5);
}

function newQuiz() {
  const answer = terms[Math.floor(Math.random() * terms.length)];
  const distractors = shuffle(terms.filter((term) => term.id !== answer.id)).slice(0, 3);
  const choices = shuffle([answer, ...distractors]);
  state.quizAnswer = answer;
  els.quizQuestion.textContent = answer.definition;
  els.quizFeedback.textContent = "";
  els.quizChoices.innerHTML = choices.map((term) => `
    <button class="choice" type="button" data-id="${term.id}">${term.term}</button>
  `).join("");
  els.quizChoices.querySelectorAll(".choice").forEach((button) => {
    button.addEventListener("click", () => checkQuiz(button));
  });
}

function checkQuiz(button) {
  const isCorrect = button.dataset.id === state.quizAnswer.id;
  els.quizChoices.querySelectorAll(".choice").forEach((choice) => {
    choice.disabled = true;
    if (choice.dataset.id === state.quizAnswer.id) choice.classList.add("correct");
  });
  if (!isCorrect) button.classList.add("wrong");
  els.quizFeedback.textContent = isCorrect
    ? "正解です。次の問題へ進みます。"
    : `答えは「${state.quizAnswer.term}」です。`;
  setTimeout(newQuiz, isCorrect ? 900 : 1600);
}

function renderTakeaway() {
  const questions = [
    "誰に届けるのか",
    "その人は何に困っているのか",
    "なぜ今、それが必要なのか",
    "なぜ他ではなく自社を選ぶのか",
    "どう伝えれば動いてもらえるのか",
    "購入後、どうすれば満足し、続け、紹介してくれるのか",
  ];
  els.takeawayList.innerHTML = questions.map((item) => `<div class="takeaway-item">${item}</div>`).join("");
}

function renderAll() {
  renderChapterList();
  renderTerms();
  saveRead();
}

function bindEvents() {
  els.searchInput.addEventListener("input", (event) => {
    state.query = event.target.value;
    renderTerms();
  });

  els.chips.forEach((chip) => {
    chip.addEventListener("click", () => {
      state.filter = chip.dataset.filter;
      els.chips.forEach((item) => item.classList.toggle("active", item === chip));
      renderTerms();
    });
  });

  els.closeDialog.addEventListener("click", () => els.dialog.close());
  els.markRead.addEventListener("click", () => {
    if (!state.activeTerm) return;
    if (state.read.has(state.activeTerm.id)) {
      state.read.delete(state.activeTerm.id);
    } else {
      state.read.add(state.activeTerm.id);
    }
    saveRead();
    renderTerms();
    els.markRead.textContent = state.read.has(state.activeTerm.id) ? "確認済みを解除" : "確認済みにする";
  });

  els.flashCard.addEventListener("click", () => {
    state.flashBack = !state.flashBack;
    renderFlash();
  });
  els.nextFlash.addEventListener("click", () => {
    state.flashIndex = (state.flashIndex + 1) % terms.length;
    state.flashBack = false;
    renderFlash();
  });
  els.prevFlash.addEventListener("click", () => {
    state.flashIndex = (state.flashIndex - 1 + terms.length) % terms.length;
    state.flashBack = false;
    renderFlash();
  });
}

function init() {
  els.termCount.textContent = terms.length;
  els.chapterCount.textContent = COURSE_DATA.sections.length;
  els.focusTerm.textContent = terms[Math.floor(Math.random() * terms.length)].term;
  renderMap();
  renderTakeaway();
  renderFlash();
  newQuiz();
  bindEvents();
  renderAll();
}

init();
