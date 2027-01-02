/* ==========================================
   ERANNA AI V35 — FUTURE INTELLIGENCE
   PART 1: CORE CONFIGURATION
========================================== */

(() => {
"use strict";

const VERSION = "35";
const MODEL_ID = "onnx-community/SmolLM2-135M-Instruct-ONNX";
const LIBRARY_URL =
  "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2";

let generator = null;
let loadingPromise = null;
let isBusy = false;
let chatContext = [];
let conversationHistory = [];

const $ = (id) => document.getElementById(id);

const questionInput = $("question");
const askBtn = $("askBtn");
const chatMessages = $("chatMessages");
const welcomeScreen = $("welcomeScreen");
const voiceBtn = $("voiceBtn");
const clearBtn = $("clearBtn");

function showStatus(message) {
  const status = $("aiStatus");
  if (status) status.textContent = message;
  console.log("[Eranna AI]", message);
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function setBusy(value) {
  isBusy = value;

  if (askBtn) {
    askBtn.disabled = value;
    askBtn.textContent = value ? "Thinking..." : "Ask AI";
  }
}

function addMessage(role, content) {
  if (!chatMessages) return;

  if (welcomeScreen) {
    welcomeScreen.style.display = "none";
  }

  const message = document.createElement("div");
  message.className = `message ${role}`;

  const avatar = document.createElement("div");
  avatar.className = "message-avatar";
  avatar.textContent = role === "user" ? "👤" : "✦";

  const body = document.createElement("div");
  body.className = "message-content";

  body.textContent = String(content);

  message.append(avatar, body);
  chatMessages.appendChild(message);

  chatMessages.scrollTop = chatMessages.scrollHeight;

  return message;
}
  /* ==========================================
   PART 2: FAST AI MODEL LOADER
========================================== */

async function loadModel() {
  if (generator) return generator;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    try {
      showStatus("Loading Eranna AI model...");

      const { pipeline, env } = await import(LIBRARY_URL);

      env.allowLocalModels = false;
      env.allowRemoteModels = true;

      generator = await pipeline(
        "text-generation",
        MODEL_ID,
        {
          device: "wasm",
          dtype: "q4",
          progress_callback: (progress) => {
            if (progress.status === "progress") {
              const percent = Math.round(progress.progress || 0);
              showStatus(`Loading AI model: ${percent}%`);
            } else if (progress.status) {
              showStatus(`AI model: ${progress.status}`);
            }
          }
        }
      );

      showStatus("Eranna AI is ready.");
      return generator;

    } catch (error) {
      generator = null;
      console.error("Model loading error:", error);
      showStatus("Model loading failed. Check internet and reload.");
      throw error;

    } finally {
      loadingPromise = null;
    }
  })();

  return loadingPromise;
}
  /* ==========================================
   PART 3: INTELLIGENT ANSWER ENGINE
========================================== */

const SYSTEM_PROMPT = `
You are Eranna AI, an intelligent engineering
student assistant.

Your responsibilities:
1. Explain concepts in simple English.
2. Give accurate, useful and clear answers.
3. Explain difficult topics step by step.
4. Include formulas and SI units when relevant.
5. Show calculations with working steps.
6. Provide beginner-friendly Python, C, C++,
   Java and JavaScript code.
7. Format exam answers for 5-mark and 10-mark
   questions when requested.
8. Use headings, examples and bullet points.
9. If you are uncertain, clearly say so.
10. Never invent facts, formulas or references.

Keep answers focused and avoid unnecessary repetition.
`;

function buildPrompt(userQuestion) {
  const recentHistory = chatContext.slice(-4);

  let prompt = `<|system|>\n${SYSTEM_PROMPT}\n`;

  for (const item of recentHistory) {
    prompt += `<|${item.role}|>\n${item.content}\n`;
  }

  prompt += `<|user|>\n${userQuestion}\n`;
  prompt += `<|assistant|>\n`;

  return prompt;
}

async function generateAnswer(userQuestion) {
  const cleanQuestion = String(userQuestion || "").trim();

  if (!cleanQuestion) {
    throw new Error("Please enter a question.");
  }

  const model = await loadModel();

  const prompt = buildPrompt(cleanQuestion);

  showStatus("Generating your answer...");

  const output = await model(prompt, {
    max_new_tokens: 160,
    do_sample: false,
    repetition_penalty: 1.08,
    return_full_text: false
  });

  let answer = "";

  if (Array.isArray(output) && output.length) {
    answer = output[0].generated_text || "";
  } else if (output && output.generated_text) {
    answer = output.generated_text;
  }

  answer = String(answer)
    .replace(/<\|.*?\|>/g, "")
    .trim();

  if (!answer) {
    throw new Error("The model returned an empty answer. Please try again.");
  }

  chatContext.push(
    { role: "user", content: cleanQuestion },
    { role: "assistant", content: answer }
  );

  chatContext = chatContext.slice(-8);

  return answer;
}
  /* ==========================================
   PART 4: CHAT SYSTEM
========================================== */

async function handleAsk(customQuestion = "") {
  if (isBusy) return;

  const userQuestion = (
    customQuestion || questionInput?.value || ""
  ).trim();

  if (!userQuestion) {
    showStatus("Please enter a question.");
    return;
  }

  if (questionInput) questionInput.value = "";

  setBusy(true);

  addMessage("user", userQuestion);

  try {
    const answer = await generateAnswer(userQuestion);

    addMessage("assistant", answer);

    conversationHistory.push({
      question: userQuestion,
      answer: answer
    });

    saveChatHistory();

    showStatus("Answer generated successfully.");

  } catch (error) {
    console.error("Chat error:", error);

    addMessage(
      "assistant",
      "Sorry, I couldn't generate an answer. Please try again. Error: " +
      error.message
    );

    showStatus("Something went wrong. Please try again.");

  } finally {
    setBusy(false);
    questionInput?.focus();
  }
}

if (askBtn) {
  askBtn.addEventListener("click", () => handleAsk());
}

if (questionInput) {
  questionInput.addEventListener("keydown", event => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.isComposing
    ) {
      event.preventDefault();
      handleAsk();
    }
  });
}

/* CHAT HISTORY STORAGE */

function saveChatHistory() {
  try {
    localStorage.setItem(
      "eranna_v35_chat_history",
      JSON.stringify(conversationHistory)
    );
  } catch (error) {
    console.warn("Could not save chat history:", error);
  }
}

function loadChatHistory() {
  try {
    const saved = localStorage.getItem(
      "eranna_v35_chat_history"
    );

    conversationHistory = saved ? JSON.parse(saved) : [];

    if (!Array.isArray(conversationHistory)) {
      conversationHistory = [];
    }
  } catch (error) {
    conversationHistory = [];
  }
}
  /* ==========================================
   PART 5: NAVIGATION AND VOICE ASSISTANT
========================================== */

// PAGE NAVIGATION

const pageTitles = {
  chat: "AI Assistant",
  exam: "Exam Preparation",
  coding: "Coding Studio",
  pdf: "PDF Intelligence",
  notes: "Smart Notes",
  calculator: "Engineering Calculator"
};

function openPage(pageName) {
  if (!pageTitles[pageName]) return;

  document.querySelectorAll(".page").forEach(page => {
    page.classList.remove("active");
  });

  const target = document.getElementById(pageName + "Page");
  if (target) target.classList.add("active");

  document.querySelectorAll(".nav-item").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === pageName
    );
  });

  const title = $("currentPageTitle");
  if (title) title.textContent = pageTitles[pageName];

  closeSidebar();
}

document.querySelectorAll(".nav-item[data-page]").forEach(button => {
  button.addEventListener("click", () => {
    openPage(button.dataset.page);
  });
});

// MOBILE SIDEBAR

const sidebar = $("mainSidebar");
const overlay = $("sidebarOverlay");
const sidebarToggle = $("sidebarToggle");

function closeSidebar() {
  sidebar?.classList.remove("open");
  overlay?.classList.remove("active");
}

sidebarToggle?.addEventListener("click", () => {
  sidebar?.classList.toggle("open");
  overlay?.classList.toggle("active");
});

overlay?.addEventListener("click", closeSidebar);

// NEW CHAT

$("newChatBtn")?.addEventListener("click", () => {
  chatContext = [];
  conversationHistory = [];

  if (chatMessages) chatMessages.innerHTML = "";

  if (welcomeScreen) welcomeScreen.style.display = "";

  saveChatHistory();
  openPage("chat");
  showStatus("New conversation started.");
});

// CLEAR CHAT

clearBtn?.addEventListener("click", () => {
  chatContext = [];
  conversationHistory = [];

  if (chatMessages) chatMessages.innerHTML = "";

  if (welcomeScreen) welcomeScreen.style.display = "";

  saveChatHistory();
  showStatus("Conversation cleared.");
});

// SUGGESTED QUESTIONS

document.querySelectorAll("[data-question]").forEach(card => {
  card.addEventListener("click", () => {
    const text = card.dataset.question || "";
    openPage("chat");
    handleAsk(text);
  });
});

// VOICE INPUT

if (voiceBtn) {
  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (SpeechRecognition) {
    const recognition = new SpeechRecognition();

    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;

    voiceBtn.addEventListener("click", () => {
      try {
        recognition.start();
        showStatus("Listening...");
      } catch (error) {
        showStatus("Voice recognition is already active.");
      }
    });

    recognition.onresult = event => {
      const spokenText =
        event.results[0][0].transcript;

      if (questionInput) {
        questionInput.value = spokenText;
      }

      showStatus("Voice captured. Press Ask AI.");
    };

    recognition.onerror = () => {
      showStatus("Voice input failed. Check microphone permission.");
    };

    recognition.onend = () => {
      if (questionInput) questionInput.focus();
    };

  } else {
    voiceBtn.addEventListener("click", () => {
      showStatus("Voice recognition is not supported by this browser.");
    });
  }
}

// DARK THEME BUTTON

$("themeBtn")?.addEventListener("click", () => {
  document.body.classList.toggle("light-theme");
});
  /* ==========================================
   PART 6: ALL TOOLS + INITIALIZATION
========================================== */

// EXAM PREPARATION

$("generateExamBtn")?.addEventListener("click", async () => {
  const subject = $("examSubject")?.value || "";
  const topic = $("examTopic")?.value.trim() || "";
  const format = $("examFormat")?.value || "";

  if (!topic) {
    showStatus("Enter an exam topic first.");
    return;
  }

  const result = $("examResult");
  result.textContent = "Preparing your exam answer...";

  try {
    const answer = await generateAnswer(
      `Subject: ${subject}\nTopic: ${topic}\nFormat: ${format}\nGive a clear, accurate engineering exam answer.`
    );
    result.textContent = answer;
  } catch (error) {
    result.textContent = "Error: " + error.message;
  }
});

// CODING STUDIO

$("generateCodeBtn")?.addEventListener("click", async () => {
  const language = $("codingLanguage")?.value || "";
  const task = $("codingTask")?.value.trim() || "";

  if (!task) {
    showStatus("Enter your coding task.");
    return;
  }

  const result = $("codingResult");
  result.textContent = "Generating code...";

  try {
    const answer = await generateAnswer(
      `Programming language: ${language}\nTask: ${task}\nProvide beginner-friendly working code and explain it.`
    );
    result.textContent = answer;
  } catch (error) {
    result.textContent = "Error: " + error.message;
  }
});

// PDF INTELLIGENCE

let extractedPdfText = "";

$("pdfFile")?.addEventListener("change", event => {
  const file = event.target.files[0];

  if (!file) return;

  $("pdfFileName").textContent = file.name;
  $("pdfStatus").textContent = "PDF selected.";
  extractedPdfText = "";
  $("pdfText").value = "";
});

$("extractPdfBtn")?.addEventListener("click", async () => {
  const file = $("pdfFile")?.files[0];

  if (!file) {
    $("pdfStatus").textContent = "Select a PDF first.";
    return;
  }

  if (!window.pdfjsLib) {
    $("pdfStatus").textContent = "PDF reader library failed to load.";
    return;
  }

  try {
    $("pdfStatus").textContent = "Extracting PDF text...";

    const data = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({
      data
    }).promise;

    let fullText = "";

    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();

      fullText += content.items
        .map(item => item.str)
        .join(" ") + "\n\n";
    }

    extractedPdfText = fullText.slice(0, 30000);
    $("pdfText").value = extractedPdfText;

    $("pdfStatus").textContent =
      `Extracted text from ${pdf.numPages} pages.`;

  } catch (error) {
    console.error(error);
    $("pdfStatus").textContent =
      "Could not read this PDF. Try another file.";
  }
});

$("summarizePdfBtn")?.addEventListener("click", async () => {
  if (!extractedPdfText) {
    $("pdfStatus").textContent = "Extract the PDF first.";
    return;
  }

  $("pdfStatus").textContent = "Preparing summary...";

  try {
    const answer = await generateAnswer(
      "Summarize the following PDF content using headings and important points:\n" +
      extractedPdfText.slice(0, 12000)
    );

    $("pdfText").value = answer;
    $("pdfStatus").textContent = "PDF summary ready.";

  } catch (error) {
    $("pdfStatus").textContent = "Summary failed: " + error.message;
  }
});

// SMART NOTES

let savedNotes = [];

function loadNotes() {
  try {
    savedNotes = JSON.parse(
      localStorage.getItem("eranna_v35_notes") || "[]"
    );

    if (!Array.isArray(savedNotes)) savedNotes = [];
  } catch {
    savedNotes = [];
  }

  renderNotes();
}

function renderNotes() {
  const list = $("notesList");
  if (!list) return;

  const search = ($("noteSearch")?.value || "").toLowerCase();

  list.innerHTML = "";

  savedNotes
    .filter(note =>
      (note.title + " " + note.subject + " " + note.content)
        .toLowerCase().includes(search)
    )
    .forEach((note, index) => {
      const item = document.createElement("div");
      item.className = "note-item";

      const heading = document.createElement("h3");
      heading.textContent = note.title;

      const subject = document.createElement("p");
      subject.textContent = note.subject;

      const content = document.createElement("p");
      content.textContent = note.content;

      const remove = document.createElement("button");
      remove.className = "composer-btn";
      remove.textContent = "Delete";

      remove.addEventListener("click", () => {
        savedNotes.splice(index, 1);
        localStorage.setItem(
          "eranna_v35_notes",
          JSON.stringify(savedNotes)
        );
        renderNotes();
      });

      item.append(heading, subject, content, remove);
      list.appendChild(item);
    });
}

$("saveNoteBtn")?.addEventListener("click", () => {
  const title = $("noteTitle")?.value.trim() || "";
  const subject = $("noteSubject")?.value || "";
  const content = $("noteContent")?.value.trim() || "";

  if (!title || !content) {
    showStatus("Enter a note title and content.");
    return;
  }

  savedNotes.push({
    title,
    subject,
    content,
    date: new Date().toISOString()
  });

  localStorage.setItem(
    "eranna_v35_notes",
    JSON.stringify(savedNotes)
  );

  $("noteTitle").value = "";
  $("noteContent").value = "";

  renderNotes();
  showStatus("Note saved.");
});

$("noteSearch")?.addEventListener("input", renderNotes);

// ENGINEERING CALCULATOR
// Safe parser: no eval() or Function().

let calcExpression = "";

function calculate(expression) {
  const tokens = expression.match(
    /(?:\d+\.?\d*|\.\d+)|(?:sin|cos|tan|sqrt|log|ln)|pi|[()+\-*/^]/gi
  );

  if (!tokens || tokens.join("") !== expression.replace(/\s/g, "")) {
    throw new Error("Invalid expression");
  }

  let position = 0;

  function peek() {
    return tokens[position];
  }

  function take() {
    return tokens[position++];
  }

  function primary() {
    const token = take();

    if (token === undefined) throw new Error("Incomplete expression");

    if (token === "(") {
      const value = addSub();
      if (take() !== ")") throw new Error("Missing closing bracket");
      return value;
    }

    if (token === "-") return -primary();
    if (token === "+") return primary();

    if (/^\d/.test(token) || token.startsWith(".")) {
      return Number(token);
    }

    if (token.toLowerCase() === "pi") return Math.PI;

    const fn = token.toLowerCase();

    if (["sin", "cos", "tan", "sqrt", "log", "ln"].includes(fn)) {
      if (take() !== "(") throw new Error("Function needs brackets");

      const value = addSub();

      if (take() !== ")") throw new Error("Missing function bracket");

      if (fn === "sqrt") return Math.sqrt(value);
      if (fn === "log") return Math.log10(value);
      if (fn === "ln") return Math.log(value);

      const radians = value * Math.PI / 180;

      if (fn === "sin") return Math.sin(radians);
      if (fn === "cos") return Math.cos(radians);
      return Math.tan(radians);
    }

    throw new Error("Invalid number or function");
  }

  function power() {
    let value = primary();

    if (peek() === "^") {
      take();
      value = Math.pow(value, power());
    }

    return value;
  }

  function multiplyDivide() {
    let value = power();

    while (peek() === "*" || peek() === "/") {
      const operator = take();
      const next = power();

      value = operator === "*" ? value * next : value / next;
    }

    return value;
  }

  function addSub() {
    let value = multiplyDivide();

    while (peek() === "+" || peek() === "-") {
      const operator = take();
      const next = multiplyDivide();

      value = operator === "+" ? value + next : value - next;
    }

    return value;
  }

  const result = addSub();

  if (position !== tokens.length || !Number.isFinite(result)) {
    throw new Error("Invalid calculation");
  }

  return Number(result.toPrecision(12));
}

function updateCalculator() {
  if ($("calcExpression")) {
    $("calcExpression").textContent = calcExpression;
  }
}

document.querySelectorAll("[data-calc]").forEach(button => {
  button.addEventListener("click", () => {
    const value = button.dataset.calc;

    if (value === "clear") {
      calcExpression = "";
      $("calcResult").textContent = "0";
    } else if (value === "delete") {
      calcExpression = calcExpression.slice(0, -1);
    } else if (value === "=") {
      try {
        $("calcResult").textContent = calculate(calcExpression);
      } catch {
        $("calcResult").textContent = "Invalid expression";
      }
    } else {
      calcExpression += value;
    }

    updateCalculator();
  });
});

// INITIALIZATION

loadChatHistory();
loadNotes();

if (typeof window !== "undefined") {
  window.ErannaAI = {
    version: VERSION,
    loadModel,
    generateAnswer,
    ready: () => loadModel()
  };
}

showStatus("Eranna AI V35 is ready. Ask your first question!");

console.log("Eranna AI V35 initialized.");

})();
