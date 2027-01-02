/* =========================================
   ERANNA AI V36
   FUTURE INTELLIGENCE ENGINE
   PART 1 — CORE CONFIGURATION
========================================= */

(() => {
"use strict";

const VERSION = "36";
const MODEL_ID =
  "onnx-community/Qwen2.5-0.5B-Instruct";


const LIBRARY_URL =
  "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2";

let generator = null;
let loadingPromise = null;
let isBusy = false;
let thinkHarder = false;

let chatContext = [];
let conversationHistory = [];
let savedNotes = [];
let selectedFiles = [];

const $ = id => document.getElementById(id);

const questionInput = $("question");
const askBtn = $("askBtn");
const chatMessages = $("chatMessages");
const welcomeScreen = $("welcomeScreen");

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
    askBtn.textContent = value ? "Thinking..." : "Ask AI ↗";
  }
}

function addMessage(role, content) {
  if (!chatMessages) return;

  if (welcomeScreen) {
    welcomeScreen.style.display = "none";
  }

  const message = document.createElement("div");
  message.className = "message " + role;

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

function saveChatHistory() {
  try {
    localStorage.setItem(
      "eranna_v36_chat_history",
      JSON.stringify(conversationHistory)
    );
  } catch (error) {
    console.warn("Chat history storage failed:", error);
  }
}

function loadChatHistory() {
  try {
    const saved = JSON.parse(
      localStorage.getItem("eranna_v36_chat_history") || "[]"
    );

    conversationHistory = Array.isArray(saved) ? saved : [];
  } catch {
    conversationHistory = [];
  }
}
   /* =========================================
   PART 2 — LOAD THE AI MODEL
========================================= */

async function loadModel() {
  if (generator) return generator;

  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    try {
      showStatus("Loading Eranna AI model...");

      const transformers = await import(
        "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2"
      );

      const { pipeline, env } = transformers;

      // Use browser-friendly WASM execution.
      env.allowLocalModels = false;
      env.useBrowserCache = true;

      env.backends.onnx.wasm.numThreads = 1;
      env.backends.onnx.wasm.proxy = true;

      showStatus("Preparing the AI engine...");

     const progressHandler = progress => {
  if (progress?.status) {
    showStatus("Loading: " + progress.status);
  }

  if (typeof progress?.progress === "number") {
    showStatus(
      "Loading: " + Math.round(progress.progress) + "%"
    );
  }
};

let device = "wasm";

if (navigator.gpu) {
  try {
    const adapter = await navigator.gpu.requestAdapter();
    if (adapter) device = "webgpu";
  } catch (error) {
    console.warn("WebGPU unavailable:", error);
  }
}

showStatus("Starting AI on " + device.toUpperCase() + "...");

try {
  generator = await pipeline(
    "text-generation",
    MODEL_ID,
    {
      device,
      dtype: "q4",
      progress_callback: progressHandler
    }
  );
} catch (error) {
  if (device !== "webgpu") throw error;

  console.warn("WebGPU failed. Trying WASM:", error);

  showStatus("GPU unavailable. Switching to CPU...");

  generator = await pipeline(
    "text-generation",
    MODEL_ID,
    {
      device: "wasm",
      dtype: "q4",
      progress_callback: progressHandler
    }
  );
}
          progress_callback: progress => {
            if (progress && progress.status) {
              showStatus(
                "Loading model: " + progress.status
              );
            }

            if (
              progress &&
              typeof progress.progress === "number"
            ) {
              showStatus(
                "Loading model: " +
                Math.round(progress.progress) +
                "%"
              );
            }
          }
        }
      );

      showStatus("Eranna AI is ready.");

      return generator;

    } catch (error) {
      console.error("Model loading error:", error);

      generator = null;

      showStatus(
        "Model loading failed. Check your internet connection and reload."
      );

      throw error;

    } finally {
      loadingPromise = null;
    }
  })();

  return loadingPromise;
}
   /* =========================================
   PART 3 — INTELLIGENCE ENGINE
========================================= */

const CACHE_NAME = "eranna-ai-v36";

const FILES_TO_CACHE = [
  "./",
  "./index.html",
  "./style.css",
  "./ai.js",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      cache.addAll(FILES_TO_CACHE)
    )
  );

  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== CACHE_NAME)
          .map(key => caches.delete(key))
      )
    )
  );

  self.clients.claim();
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);

  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request)
      .then(response => {
        if (response.ok) {
          const copy = response.clone();

          caches.open(CACHE_NAME).then(cache => {
            cache.put(event.request, copy);
          });
        }

        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
   /* =========================================
   PART 4 — CHAT AND ATTACHMENTS
========================================= */

let attachmentContext = "";
let attachmentLoading = false;

async function readAttachment(file) {
  const name = file.name.toLowerCase();

  if (name.endsWith(".txt") || name.endsWith(".csv")) {
    return (await file.text()).slice(0, 12000);
  }

  if (name.endsWith(".pdf")) {
    if (!window.pdfjsLib) {
      throw new Error("PDF reader is not available.");
    }

    const data = await file.arrayBuffer();

    const pdf = await pdfjsLib.getDocument({
      data
    }).promise;

    let extracted = "";

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();

      extracted += content.items
        .map(item => item.str || "")
        .join(" ") + "\n";

      if (extracted.length >= 12000) break;
    }

    return extracted.slice(0, 12000);
  }

  throw new Error("This file type is not supported for text extraction.");
}

async function processSelectedFiles(input) {
  const files = Array.from(input.files || []);

  if (!files.length) return;

  selectedFiles = files;
  attachmentContext = "";

  const images = files.filter(file =>
    file.type.startsWith("image/")
  );

  const documents = files.filter(file =>
    !file.type.startsWith("image/")
  );

  if (images.length) {
    showStatus(
      "Image selected. The current AI model cannot understand image contents."
    );
  }

  attachmentLoading = true;

  try {
    for (const file of documents) {
      showStatus("Reading " + file.name + "...");

      const content = await readAttachment(file);

      attachmentContext +=
        "\n\nDOCUMENT: " + file.name +
        "\n" + content;
    }

    if (attachmentContext) {
      showStatus("Document ready. Ask a question about it.");
    } else if (images.length) {
      showStatus("Image selected. Image analysis is not supported by this model.");
    }

  } catch (error) {
    console.error("Attachment error:", error);
    showStatus(error.message || "Could not read attachment.");

  } finally {
    attachmentLoading = false;
  }
}

["cameraInput", "photosInput", "filesInput"].forEach(id => {
  const input = $(id);

  if (input) {
    input.addEventListener("change", () => {
      processSelectedFiles(input);
    });
  }
});

async function handleAsk() {
  if (isBusy) return;

  const question = questionInput
    ? questionInput.value.trim()
    : "";

  if (!question) {
    showStatus("Please enter your question.");
    return;
  }

  if (attachmentLoading) {
    showStatus("Please wait while your attachment is being read.");
    return;
  }

  const finalQuestion = attachmentContext
    ? question +
      "\n\nUse this attached document to answer:\n" +
      attachmentContext
    : question;

  addMessage("user", question);

  conversationHistory.push({
    role: "user",
    content: question
  });

  chatContext.push({
    role: "user",
    content: question
  });

  if (questionInput) questionInput.value = "";

  const attachedText = attachmentContext;
  attachmentContext = "";

  setBusy(true);

  try {
   const answer = await window.ErannaAI.generateAnswer(finalQuestion);

    addMessage("assistant", answer);

    conversationHistory.push({
      role: "assistant",
      content: answer
    });

    chatContext.push({
      role: "assistant",
      content: answer
    });

    saveChatHistory();

    showStatus("Answer ready.");

  } catch (error) {
    console.error("Answer error:", error);

    addMessage(
      "assistant",
      "Sorry, I couldn't generate an answer. " +
      (error.message || "Please try again.")
    );

    showStatus("Something went wrong. Please try again.");

    attachmentContext = attachedText;

  } finally {
    setBusy(false);
  }
}

if (askBtn) {
  askBtn.addEventListener("click", handleAsk);
}

if (questionInput) {
  questionInput.addEventListener("keydown", event => {
    if (
      event.key === "Enter" &&
      !event.shiftKey
    ) {
      event.preventDefault();
      handleAsk();
    }
  });
}
   /* =========================================
   PART 5 — NAVIGATION AND VOICE
========================================= */

const pageTitles = {
  chatPage: "AI Assistant",
  examPage: "Exam Preparation",
  codingPage: "Coding Studio",
  pdfPage: "PDF Intelligence",
  notesPage: "Smart Notes",
  calculatorPage: "Engineering Calculator"
};

function openPage(pageId) {
  Object.keys(pageTitles).forEach(id => {
    const page = $(id);
    if (page) {
      page.style.display = id === pageId ? "block" : "none";
    }
  });

  const title = $("currentPageTitle");

  if (title) {
    title.textContent = pageTitles[pageId] || "Eranna AI";
  }

  document.querySelectorAll(".nav-item[data-page]").forEach(item => {
    item.classList.toggle(
      "active",
      item.dataset.page === pageId
    );
  });

  closeSidebar();
}

function closeSidebar() {
  const sidebar = $("mainSidebar");
  const overlay = $("sidebarOverlay");

  if (sidebar) sidebar.classList.remove("open");
  if (overlay) overlay.classList.remove("show");
}

document.querySelectorAll(".nav-item[data-page]").forEach(item => {
  item.addEventListener("click", () => {
    openPage(item.dataset.page);
  });
});

const sidebarToggle = $("sidebarToggle");

if (sidebarToggle) {
  sidebarToggle.addEventListener("click", () => {
    const sidebar = $("mainSidebar");
    const overlay = $("sidebarOverlay");

    if (sidebar) sidebar.classList.toggle("open");
    if (overlay) overlay.classList.toggle("show");
  });
}

const sidebarOverlay = $("sidebarOverlay");

if (sidebarOverlay) {
  sidebarOverlay.addEventListener("click", closeSidebar);
}

// New conversation
const newChatBtn = $("newChatBtn");

if (newChatBtn) {
  newChatBtn.addEventListener("click", () => {
    chatContext = [];
    conversationHistory = [];

    if (chatMessages) {
      chatMessages.innerHTML = "";
    }

    if (welcomeScreen) {
      welcomeScreen.style.display = "";
    }

    if (questionInput) {
      questionInput.value = "";
    }

    saveChatHistory();
    openPage("chatPage");
    showStatus("New conversation started.");
  });
}

// Suggested questions
document.querySelectorAll("[data-question]").forEach(button => {
  button.addEventListener("click", () => {
    if (questionInput) {
      questionInput.value = button.dataset.question || "";
    }

    openPage("chatPage");
    handleAsk();
  });
});

// Theme toggle
const themeBtn = $("themeBtn");

if (themeBtn) {
  themeBtn.addEventListener("click", () => {
    document.body.classList.toggle("light-theme");

    const light = document.body.classList.contains("light-theme");

    themeBtn.textContent = light ? "☀️" : "🌙";
  });
}

// Voice input
const voiceBtn = $("voiceBtn");

if (voiceBtn) {
  voiceBtn.addEventListener("click", () => {
    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      showStatus("Voice input is not supported in this browser.");
      return;
    }

    const recognition = new SpeechRecognition();

    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {
      showStatus("Listening...");
      voiceBtn.textContent = "🔴";
    };

    recognition.onresult = event => {
      const transcript =
        event.results[0][0].transcript;

      if (questionInput) {
        questionInput.value = transcript;
      }

      showStatus("Voice captured. Press Ask AI.");
    };

    recognition.onerror = () => {
      showStatus("Voice input failed. Please try again.");
    };

    recognition.onend = () => {
      voiceBtn.textContent = "🎙";
    };

    recognition.start();
  });
}

// Display recent questions in the sidebar
function renderChatHistory() {
  const list = $("chatHistoryList");

  if (!list) return;

  list.innerHTML = "";

  const questions = conversationHistory
    .filter(item => item.role === "user")
    .slice(-12)
    .reverse();

  questions.forEach(item => {
    const button = document.createElement("button");

    button.className = "history-item";
    button.textContent = item.content.slice(0, 55);

    button.addEventListener("click", () => {
      if (questionInput) {
        questionInput.value = item.content;
      }

      openPage("chatPage");
    });

    list.appendChild(button);
  });
}
   /* =========================================
   PART 6 — ALL TOOLS AND INITIALIZATION
========================================= */
// FIX — RESTORE AI ANSWER GENERATION

async function generateAnswer(userQuestion) {
  const question = String(userQuestion || "").trim();

  if (!question) {
    throw new Error("Please enter a question.");
  }

  const model = await loadModel();

  const messages = [
    {
      role: "system",
      content: "You are Eranna AI, an engineering tutor. Answer the exact student question in simple English. Give correct explanations, relevant examples and formulas when needed. Never invent a different question."
    },
    ...chatContext.slice(-4),
    {
      role: "user",
      content: question
    }
  ];

  showStatus("Generating answer...");

  const result = await model(messages, {
    max_new_tokens: 160,
    do_sample: false,
    repetition_penalty: 1.08
  });

  let answer = result?.[0]?.generated_text;

  if (Array.isArray(answer)) {
    answer = answer[answer.length - 1]?.content;
  }

  if (typeof answer !== "string" || !answer.trim()) {
    throw new Error("AI returned an empty answer.");
  }

  return answer.trim();
}
// Shared tool runner
async function runTool(button, resultElement, prompt) {
  if (isBusy) return;

  if (!prompt.trim()) {
    showStatus("Please enter the required details.");
    return;
  }

  setBusy(true);

  if (button) button.disabled = true;

  try {
  const answer = await window.ErannaAI.generateAnswer(prompt);
    if (resultElement) {
      resultElement.textContent = answer;
    }

    showStatus("Completed successfully.");

  } catch (error) {
    console.error(error);

    if (resultElement) {
      resultElement.textContent =
        error.message || "Unable to generate the answer.";
    }

    showStatus("Tool failed. Please try again.");

  } finally {
    setBusy(false);

    if (button) button.disabled = false;
  }
}

// EXAM PREPARATION
const generateExamBtn = $("generateExamBtn");

if (generateExamBtn) {
  generateExamBtn.addEventListener("click", () => {
    const subject = $("examSubject")?.value || "";
    const topic = $("examTopic")?.value || "";
    const format = $("examFormat")?.value || "";
    const result = $("examResult");

    const prompt = `
Prepare an engineering examination answer.

Subject: ${subject}
Topic: ${topic}
Format: ${format}

Use simple English, important points,
correct formulas and suitable examples.
`;

    runTool(generateExamBtn, result, prompt);
  });
}

// CODING STUDIO
const generateCodeBtn = $("generateCodeBtn");

if (generateCodeBtn) {
  generateCodeBtn.addEventListener("click", () => {
    const language = $("codingLanguage")?.value || "";
    const task = $("codingTask")?.value || "";
    const result = $("codingResult");

    const prompt = `
Act as a programming tutor.

Programming language: ${language}
Task: ${task}

Provide:
1. Complete working code.
2. Simple explanation.
3. Sample output.
4. Common mistakes to avoid.
`;

    runTool(generateCodeBtn, result, prompt);
  });
}

// PDF INTELLIGENCE
const pdfFile = $("pdfFile");
const extractPdfBtn = $("extractPdfBtn");
const summarizePdfBtn = $("summarizePdfBtn");

let pdfPageText = "";

async function extractPDF(file) {
  if (!file) {
    throw new Error("Please select a PDF file.");
  }

  if (!window.pdfjsLib) {
    throw new Error("PDF reader is not available.");
  }

  const pdf = await pdfjsLib.getDocument({
    data: await file.arrayBuffer()
  }).promise;

  let output = "";

  for (let page = 1; page <= pdf.numPages; page++) {
    const currentPage = await pdf.getPage(page);
    const content = await currentPage.getTextContent();

    output += content.items
      .map(item => item.str || "")
      .join(" ") + "\n";

    if (output.length >= 12000) break;
  }

  return output.slice(0, 12000);
}

if (extractPdfBtn) {
  extractPdfBtn.addEventListener("click", async () => {
    const file = pdfFile?.files?.[0];

    try {
      showStatus("Extracting PDF text...");

      pdfPageText = await extractPDF(file);

      const output = $("pdfText");

      if (output) {
        output.textContent = pdfPageText ||
          "No readable text found in this PDF.";
      }

      showStatus("PDF extraction completed.");

    } catch (error) {
      showStatus(error.message || "PDF extraction failed.");
    }
  });
}

if (summarizePdfBtn) {
  summarizePdfBtn.addEventListener("click", () => {
    if (!pdfPageText) {
      showStatus("Extract the PDF first.");
      return;
    }

    runTool(
      summarizePdfBtn,
      $("pdfText"),
      "Summarize this document in simple English. " +
      "Give important points and exam notes:\n\n" +
      pdfPageText
    );
  });
}

// SMART NOTES
function loadNotes() {
  try {
    const saved = JSON.parse(
      localStorage.getItem("eranna_v36_notes") || "[]"
    );

    savedNotes = Array.isArray(saved) ? saved : [];

  } catch {
    savedNotes = [];
  }
}

function saveNotes() {
  try {
    localStorage.setItem(
      "eranna_v36_notes",
      JSON.stringify(savedNotes)
    );
  } catch (error) {
    showStatus("Could not save notes.");
  }
}

function renderNotes() {
  const list = $("notesList");

  if (!list) return;

  list.innerHTML = "";

  const search = ($("noteSearch")?.value || "").toLowerCase();

  savedNotes
    .filter(note =>
      (note.title + " " + note.subject + " " + note.content)
        .toLowerCase()
        .includes(search)
    )
    .forEach(note => {
      const card = document.createElement("div");
      card.className = "note-card";

      const heading = document.createElement("h3");
      heading.textContent = note.title;

      const subject = document.createElement("p");
      subject.textContent = note.subject;

      const content = document.createElement("p");
      content.textContent = note.content;

      const deleteButton = document.createElement("button");
      deleteButton.textContent = "Delete";

      deleteButton.addEventListener("click", () => {
        savedNotes = savedNotes.filter(
          item => item.id !== note.id
        );

        saveNotes();
        renderNotes();
      });

      card.append(heading, subject, content, deleteButton);
      list.appendChild(card);
    });
}

const saveNoteBtn = $("saveNoteBtn");

if (saveNoteBtn) {
  saveNoteBtn.addEventListener("click", () => {
    const title = $("noteTitle")?.value.trim() || "";
    const subject = $("noteSubject")?.value || "";
    const content = $("noteContent")?.value.trim() || "";

    if (!title || !content) {
      showStatus("Enter a note title and content.");
      return;
    }

    savedNotes.push({
      id: Date.now(),
      title,
      subject,
      content
    });

    saveNotes();
    renderNotes();

    $("noteTitle").value = "";
    $("noteContent").value = "";

    showStatus("Note saved.");
  });
}

const noteSearch = $("noteSearch");

if (noteSearch) {
  noteSearch.addEventListener("input", renderNotes);
}

// ENGINEERING CALCULATOR
function calculateExpression(expression) {
  const input = expression.replace(/\s+/g, "");

  if (!input || !/^[0-9+\-*/().%^]+$/.test(input)) {
    throw new Error("Invalid calculation.");
  }

  let position = 0;

  function parseExpression() {
    let value = parseTerm();

    while (position < input.length) {
      const operator = input[position];

      if (operator !== "+" && operator !== "-") break;

      position++;
      const right = parseTerm();

      value = operator === "+"
        ? value + right
        : value - right;
    }

    return value;
  }

  function parseTerm() {
    let value = parsePower();

    while (position < input.length) {
      const operator = input[position];

      if (!["*", "/", "%"].includes(operator)) break;

      position++;
      const right = parsePower();

      if (operator === "*") value *= right;
      if (operator === "/") value /= right;
      if (operator === "%") value %= right;
    }

    return value;
  }

  function parsePower() {
    let value = parseUnary();

    if (input[position] === "^") {
      position++;
      value = Math.pow(value, parsePower());
    }

    return value;
  }

  function parseUnary() {
    if (input[position] === "+") {
      position++;
      return parseUnary();
    }

    if (input[position] === "-") {
      position++;
      return -parseUnary();
    }

    return parsePrimary();
  }

  function parsePrimary() {
    if (input[position] === "(") {
      position++;

      const value = parseExpression();

      if (input[position] !== ")") {
        throw new Error("Missing closing bracket.");
      }

      position++;
      return value;
    }

    const match = input.slice(position).match(
      /^(?:\d+\.?\d*|\.\d+)/
    );

    if (!match) {
      throw new Error("Invalid number.");
    }

    position += match[0].length;

    return Number(match[0]);
  }

  const answer = parseExpression();

  if (position !== input.length || !Number.isFinite(answer)) {
    throw new Error("Invalid calculation.");
  }

  return answer;
}

const calcExpression = $("calcExpression");
const calcResult = $("calcResult");

document.querySelectorAll("[data-calc]").forEach(button => {
  button.addEventListener("click", () => {
    if (calcExpression) {
      calcExpression.value += button.dataset.calc;
    }
  });
});

const calculateBtn = $("calculateBtn");

if (calculateBtn) {
  calculateBtn.addEventListener("click", () => {
    try {
      const answer = calculateExpression(
        calcExpression?.value || ""
      );

      if (calcResult) {
        calcResult.textContent = String(answer);
      }

    } catch (error) {
      if (calcResult) {
        calcResult.textContent = error.message;
      }
    }
  });
}

// INITIALIZATION
loadChatHistory();
loadNotes();
renderNotes();
renderChatHistory();

showStatus("Eranna AI V36 is ready to start.");

window.ErannaAI = {
  version: VERSION,
  loadModel,
  generateAnswer,
  handleAsk
};

})();
