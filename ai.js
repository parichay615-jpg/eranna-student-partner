/* =========================================
   ERANNA AI V41
   PART 1 — CORE ENGINE
========================================= */

const VERSION = "41";

const MODEL_ID =
  "onnx-community/SmolLM2-360M-Instruct-ONNX";

const TRANSFORMERS_URL =
  "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2";

let generator = null;
let loadingPromise = null;
let isBusy = false;
let thinkHarder = false;
let chatHistory = [];

const $ = id => document.getElementById(id);

const questionInput = $("question");
const askBtn = $("askBtn");
const chatMessages = $("chatMessages");
const welcomeScreen = $("welcomeScreen");

const SYSTEM_PROMPT = `
You are Eranna AI V41, a helpful engineering student tutor.

ANSWER RULES:
- Use simple English.
- Answer the exact question.
- Explain step by step.
- Use clear headings and numbered points.
- Include correct formulas and SI units.
- Show numerical calculations step by step.
- Give beginner-friendly programming examples.
- Never invent facts.
- Avoid unnecessary repetition.

EXAM ANSWERS:
- 5 marks: concise, structured answer.
- 10 marks: detailed explanation.
- Include definition, principle, construction,
  working, equations and applications when relevant.

DIAGRAMS:
When a diagram is useful, provide a simple
labelled text diagram. Do not invent SVG code.

Finish every answer clearly.
`;
/* =========================================
   PART 2 — MODEL LOADING + ANSWERS
========================================= */

function setStatus(message) {
  const status = $("aiStatus");
  if (status) status.textContent = message;
}

function setBusy(busy) {
  isBusy = busy;

  if (askBtn) {
    askBtn.disabled = busy;
    askBtn.textContent = busy ? "…" : "↑";
  }

  setStatus(busy ? "Thinking..." : "Ready");
}

function addMessage(role, content) {
  if (!chatMessages) return;

  const message = document.createElement("div");
  message.className = `message ${role}`;
  message.textContent = content;

  chatMessages.appendChild(message);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

async function loadAIModel() {
  if (generator) return generator;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    setStatus("Loading AI model...");

    const transformers = await import(TRANSFORMERS_URL);

    try {
      generator = await transformers.pipeline(
        "text-generation",
        MODEL_ID,
        {
          device: "webgpu",
          dtype: "q4f16"
        }
      );
    } catch (error) {
      console.warn("WebGPU unavailable; trying WASM.", error);

      generator = await transformers.pipeline(
        "text-generation",
        MODEL_ID,
        {
          device: "wasm",
          dtype: "q4"
        }
      );
    }

    setStatus("AI model ready");
    return generator;
  })();

  try {
    return await loadingPromise;
  } catch (error) {
    generator = null;
    setStatus("Model loading failed");
    throw error;
  } finally {
    loadingPromise = null;
  }
}

async function generateAnswer(question) {
  const model = await loadAIModel();

  const messages = [
    { role: "system", content: SYSTEM_PROMPT },
    ...chatHistory.slice(-6),
    { role: "user", content: question }
  ];

  const output = await model(messages, {
    max_new_tokens: thinkHarder ? 350 : 220,
    do_sample: false,
    repetition_penalty: 1.08
  });

  const generated = output?.[0]?.generated_text;

  let answer = "";

  if (Array.isArray(generated)) {
    answer = generated[generated.length - 1]?.content || "";
  } else if (typeof generated === "string") {
    answer = generated;
  }

  if (!answer.trim()) {
    throw new Error("The AI returned an empty answer.");
  }

  return answer.trim();
}
/* =========================================
   PART 3 — CHAT + ASK BUTTON
========================================= */

async function handleAsk() {
  if (isBusy || !questionInput) return;

  const question = questionInput.value.trim();
  if (!question) {
    questionInput.focus();
    return;
  }

  // Clear input immediately
  questionInput.value = "";
  questionInput.style.height = "auto";

  if (welcomeScreen) {
    welcomeScreen.style.display = "none";
  }

  addMessage("user", question);

  setBusy(true);

  try {
    const answer = await generateAnswer(question);

    addMessage("assistant", answer);

    chatHistory.push(
      { role: "user", content: question },
      { role: "assistant", content: answer }
    );

    chatHistory = chatHistory.slice(-12);

  } catch (error) {
    console.error("Eranna AI error:", error);

    addMessage(
      "assistant",
      "Sorry, I couldn't generate an answer. Please check your internet connection and try again. If the problem continues, reload Eranna AI."
    );

  } finally {
    setBusy(false);
    questionInput.focus();
  }
}

/* ASK BUTTON */

if (askBtn) {
  askBtn.addEventListener("click", handleAsk);
}

/* ENTER KEY */

if (questionInput) {
  questionInput.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      handleAsk();
    }
  });
}

/* THINK HARDER */

const thinkBtn = $("thinkBtn");

if (thinkBtn) {
  thinkBtn.addEventListener("click", () => {
    thinkHarder = !thinkHarder;

    thinkBtn.classList.toggle("active", thinkHarder);

    thinkBtn.title = thinkHarder
      ? "Think harder: ON"
      : "Think harder: OFF";
  });
}

/* NEW CHAT */

$("newChatBtn")?.addEventListener("click", () => {
  chatHistory = [];

  if (chatMessages) {
    chatMessages.innerHTML = "";
  }

  if (welcomeScreen) {
    welcomeScreen.style.display = "";
  }

  if (questionInput) {
    questionInput.value = "";
    questionInput.focus();
  }
});

/* SUGGESTED QUESTIONS */

document.querySelectorAll("[data-question]").forEach(button => {
  button.addEventListener("click", () => {
    if (!questionInput || isBusy) return;

    questionInput.value =
      button.getAttribute("data-question") || "";

    handleAsk();
  });
});
/* =========================================
   PART 4 — NAVIGATION + STUDENT TOOLS
========================================= */

/* PAGE NAVIGATION */

document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => {
    const pageId = button.dataset.page;

    document.querySelectorAll(".page").forEach(page => {
      page.classList.remove("active");
    });

    $(pageId)?.classList.add("active");

    document.querySelectorAll("[data-page]").forEach(item => {
      item.classList.toggle("active", item === button);
    });

    const title = $("currentPageTitle");
    if (title) title.textContent = button.textContent.trim();

    $("mainSidebar")?.classList.remove("open");

    const composer = $("chatComposer");
    if (composer) {
      composer.style.display =
        pageId === "chatPage" ? "" : "none";
    }
  });
});

/* MOBILE SIDEBAR */

$("sidebarToggle")?.addEventListener("click", () => {
  $("mainSidebar")?.classList.toggle("open");
});

/* DARK / LIGHT THEME */

$("themeBtn")?.addEventListener("click", () => {
  document.body.classList.toggle("light-theme");
});

/* EXAM PREPARATION */

$("generateExamBtn")?.addEventListener("click", async () => {
  const subject = $("examSubject").value.trim();
  const topic = $("examTopic").value.trim();
  const format = $("examFormat").value;
  const result = $("examResult");

  if (!subject || !topic) {
    result.textContent = "Enter the subject and topic.";
    return;
  }

  result.textContent = "Preparing your exam answer...";

  try {
    result.textContent = await generateAnswer(
      `Subject: ${subject}. Topic: ${topic}. Format: ${format}. Give a complete engineering exam answer.`
    );
  } catch (error) {
    result.textContent = "Unable to generate the answer.";
  }
});

/* CODING ASSISTANT */

$("generateCodeBtn")?.addEventListener("click", async () => {
  const language = $("codingLanguage").value;
  const task = $("codingTask").value.trim();
  const result = $("codingResult");

  if (!task) {
    result.textContent = "Enter your programming task.";
    return;
  }

  result.textContent = "Generating code...";

  try {
    result.textContent = await generateAnswer(
      `Write beginner-friendly ${language} code for this task: ${task}. Explain the code.`
    );
  } catch (error) {
    result.textContent = "Unable to generate code.";
  }
});

/* CALCULATOR */

$("calculateBtn")?.addEventListener("click", () => {
  const expression = $("calcExpression").value.trim();
  const result = $("calcResult");

  if (!expression) {
    result.textContent = "Enter an expression.";
    return;
  }

  if (!/^[0-9+\-*/().%\s]+$/.test(expression)) {
    result.textContent = "Invalid expression.";
    return;
  }

  try {
    const answer = Function(
      `"use strict"; return (${expression})`
    )();

    result.textContent = Number.isFinite(answer)
      ? String(answer)
      : "Invalid result.";
  } catch {
    result.textContent = "Calculation error.";
  }
});

$("clearCalcBtn")?.addEventListener("click", () => {
  $("calcExpression").value = "";
  $("calcResult").textContent = "Result will appear here.";
});

/* STUDY NOTES */

let savedNotes = [];

try {
  savedNotes = JSON.parse(
    localStorage.getItem("eranna_v41_notes") || "[]"
  );
} catch {
  savedNotes = [];
}

function renderNotes() {
  const list = $("notesList");
  if (!list) return;

  const search = $("noteSearch").value.toLowerCase();

  list.innerHTML = "";

  savedNotes
    .filter(note =>
      (note.title + " " + note.subject + " " + note.content)
        .toLowerCase().includes(search)
    )
    .forEach((note, index) => {
      const item = document.createElement("div");
      item.style.padding = "10px";
      item.style.borderBottom = "1px solid #29223f";

      const heading = document.createElement("strong");
      heading.textContent = note.title;

      const details = document.createElement("p");
      details.textContent = note.subject + "\n" + note.content;

      const remove = document.createElement("button");
      remove.className = "icon-btn";
      remove.textContent = "Delete";

      remove.addEventListener("click", () => {
        savedNotes.splice(index, 1);
        localStorage.setItem(
          "eranna_v41_notes",
          JSON.stringify(savedNotes)
        );
        renderNotes();
      });

      item.append(heading, details, remove);
      list.appendChild(item);
    });

  if (!list.children.length) {
    list.textContent = "No saved notes found.";
  }
}

$("saveNoteBtn")?.addEventListener("click", () => {
  const title = $("noteTitle").value.trim();
  const subject = $("noteSubject").value.trim();
  const content = $("noteContent").value.trim();

  if (!title || !content) {
    alert("Enter a title and note content.");
    return;
  }

  savedNotes.push({ title, subject, content });

  localStorage.setItem(
    "eranna_v41_notes",
    JSON.stringify(savedNotes)
  );

  $("noteTitle").value = "";
  $("noteSubject").value = "";
  $("noteContent").value = "";

  renderNotes();
});

$("noteSearch")?.addEventListener("input", renderNotes);
renderNotes();

/* PDF TEXT EXTRACTION */

let extractedPdfText = "";

$("extractPdfBtn")?.addEventListener("click", async () => {
  const file = $("pdfFile").files[0];
  const result = $("pdfText");

  if (!file) {
    result.textContent = "Choose a PDF first.";
    return;
  }

  result.textContent = "Reading PDF...";

  try {
    if (!window.pdfjsLib) {
      throw new Error("PDF library is unavailable.");
    }

    const data = new Uint8Array(await file.arrayBuffer());
    const pdf = await window.pdfjsLib.getDocument({ data }).promise;

    extractedPdfText = "";

    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();

      extractedPdfText +=
        content.items.map(item => item.str).join(" ") + "\n";
    }

    result.textContent = extractedPdfText ||
      "No selectable text was found in this PDF.";

  } catch (error) {
    console.error(error);
    result.textContent =
      "Could not read PDF. Please try another PDF.";
  }
});

$("summarizePdfBtn")?.addEventListener("click", async () => {
  const result = $("pdfText");

  if (!extractedPdfText) {
    result.textContent = "Extract a PDF first.";
    return;
  }

  result.textContent = "Summarizing PDF...";

  try {
    result.textContent = await generateAnswer(
      "Summarize these study materials using headings and important points:\n" +
      extractedPdfText.slice(0, 10000)
    );
  } catch (error) {
    result.textContent = "Unable to summarize this PDF.";
  }
});

/* INITIALIZE */

setStatus("Ready");
console.log("Eranna AI V41 loaded.");
