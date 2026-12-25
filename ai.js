// ============================================
// ERANNA AI V8 - ADVANCED STUDENT ASSISTANT
// GitHub Pages | No API Key | Browser AI
// ============================================

"use strict";

const $ = (id) => document.getElementById(id);

const SYSTEM_PROMPT = `
You are Eranna AI, an advanced engineering student tutor.

GENERAL RULES:
- Use simple, clear English.
- Explain difficult concepts step by step.
- Give accurate educational answers.
- Use headings and examples.
- Never invent facts.
- If unsure, say so.

EXAM MODE:
- Give exam-ready answers.
- Use definitions, headings, points and examples.
- Explain diagrams in simple steps.
- Match the requested mark length.

CODING MODE:
- Give beginner-friendly code.
- Explain how the code works.
- Include examples and corrections.

ENGINEERING MODE:
- Show formulas.
- Use SI units.
- Explain calculations step by step.
- Include practical applications.

Keep answers organized and useful.
`;

const CONFIG = {
  worker: "./ai-worker.js",
  chatStorage: "eranna_chat_history",
  notesStorage: "eranna_v7_notes",
  maxHistory: 40,
  maxPDFPages: 30,
  maxPDFCharacters: 30000
};

let aiWorker = null;
let workerReady = false;
let requestCounter = 0;
let pendingRequests = new Map();
let chatHistory = [];
let isSending = false;
let pdfLibraryReady = false;

// ============================================
// STORAGE
// ============================================

function loadHistory() {
  try {
    chatHistory = JSON.parse(
      localStorage.getItem(CONFIG.chatStorage) || "[]"
    );

    if (!Array.isArray(chatHistory)) {
      chatHistory = [];
    }
  } catch {
    chatHistory = [];
  }

  renderHistory();
}

function saveHistory() {
  try {
    chatHistory = chatHistory.slice(-CONFIG.maxHistory);

    localStorage.setItem(
      CONFIG.chatStorage,
      JSON.stringify(chatHistory)
    );
  } catch (error) {
    console.error("History storage error:", error);
  }

  renderHistory();
}

function loadNotes() {
  const notes = $("notesText");

  if (!notes) return;

  notes.value = localStorage.getItem(CONFIG.notesStorage) || "";
}

function saveNotes() {
  const notes = $("notesText");

  if (!notes) return;

  localStorage.setItem(CONFIG.notesStorage, notes.value);

  const status = $("notesStatus");

  if (status) {
    status.textContent = "Notes saved successfully!";
  }
}

// ============================================
// CHAT HISTORY
// ============================================

function renderHistory() {
  const historyList = $("chatHistoryList");
  if (!historyList) return;

  historyList.replaceChildren();

  const conversations = [];

  for (let i = 0; i < chatHistory.length; i++) {
    if (chatHistory[i].role === "user") {
      conversations.push({
        index: i,
        title: chatHistory[i].content.slice(0, 45)
      });
    }
  }

  conversations.reverse().forEach((conversation) => {
    const item = document.createElement("button");

    item.type = "button";
    item.className = "history-item";
    item.textContent = "💬 " + conversation.title;

    item.addEventListener("click", () => {
      openConversation(conversation.index);
    });

    historyList.appendChild(item);
  });
}

function openConversation(userIndex) {
  const container = $("chatMessages");
  if (!container) return;

  container.replaceChildren();

  const conversation = chatHistory.slice(0, userIndex + 2);

  conversation.forEach((message) => {
    addMessage(message.role, message.content);
  });
}
function addMessage(role, content) {
  const container = $("chatMessages");

  if (!container) {
    console.error("chatMessages element not found.");
    return null;
  }

  const message = document.createElement("div");

  message.className =
    role === "user" ? "user-message" : "ai-message";

  message.textContent = content;

  container.appendChild(message);
  container.scrollTop = container.scrollHeight;

  return message;
}

function updateMessage(element, content) {
  if (!element) return;

  element.textContent = content;

  const container = $("chatMessages");

  if (container) {
    container.scrollTop = container.scrollHeight;
  }
}

function clearChat() {
  const container = $("chatMessages");

  if (container) {
    container.replaceChildren();
  }

  chatHistory = [];
  saveHistory();
}

function newChat() {
  const container = $("chatMessages");

  if (container) {
    container.replaceChildren();
  }

  const question = $("question");

  if (question) {
    question.value = "";
    question.focus();
  }
}
// ============================================
// AI WORKER CONNECTION
// ============================================

function rejectPendingRequests(message) {
  for (const [id, request] of pendingRequests) {
    clearInterval(request.progressTimer);
    request.reject(new Error(message));
    pendingRequests.delete(id);
  }
}

function startWorker() {
  if (aiWorker) return aiWorker;

  try {
    aiWorker = new Worker(CONFIG.worker, {
      type: "module"
    });

    aiWorker.onmessage = function (event) {
      const data = event.data || {};
      const request = pendingRequests.get(data.id);

      if (!request) return;

      if (data.type === "loading") {
        request.status("Loading AI model...");
      }

      else if (data.type === "generating") {
        request.status("Generating your answer...");
      }

      else if (data.type === "progress") {
        request.status(data.message || "Downloading AI model...");
      }

      else if (data.type === "result") {
        clearInterval(request.progressTimer);
        pendingRequests.delete(data.id);

        request.resolve(
          String(data.answer || "").trim()
        );
      }

      else if (data.type === "error") {
        clearInterval(request.progressTimer);
        pendingRequests.delete(data.id);

        request.reject(
          new Error(data.message || "AI generation failed.")
        );
      }
    };

    aiWorker.onerror = function (event) {
      const message =
        event.message || "AI worker failed to start.";

      rejectPendingRequests(message);

      aiWorker.terminate();
      aiWorker = null;

      console.error("Worker error:", message);
    };

    aiWorker.onmessageerror = function () {
      rejectPendingRequests(
        "Could not receive a message from the AI worker."
      );
    };

    workerReady = true;

    return aiWorker;

  } catch (error) {
    aiWorker = null;
    workerReady = false;

    throw error;
  }
}

function askModel(prompt, statusCallback = () => {}) {
  return new Promise((resolve, reject) => {
    try {
      const worker = startWorker();

      const id = ++requestCounter;

      const request = {
        resolve,
        reject,
        status: statusCallback,
        progressTimer: null
      };

      pendingRequests.set(id, request);

      statusCallback("Connecting to Eranna AI...");

      worker.postMessage({
        id,
        question:
          SYSTEM_PROMPT + "\n\nUSER QUESTION:\n" + prompt
      });

      request.progressTimer = setInterval(() => {
        if (!pendingRequests.has(id)) {
          clearInterval(request.progressTimer);
          return;
        }

        statusCallback(
          "AI is working. The first model download may take several minutes..."
        );
      }, 20000);

    } catch (error) {
      reject(error);
    }
  });
}

// ============================================
// MAIN CHAT
// ============================================

async function sendQuestion() {
  if (isSending) return;

  const input = $("question");

  if (!input) {
    alert("Question input not found.");
    return;
  }

  const prompt = input.value.trim();

  if (!prompt) {
    alert("Please enter a question.");
    return;
  }

  isSending = true;

  const askButton = $("askBtn");

  if (askButton) askButton.disabled = true;

  input.value = "";

  addMessage("user", prompt);

  chatHistory.push({
    role: "user",
    content: prompt
  });

  const answerElement = addMessage(
    "assistant",
    "Connecting to Eranna AI..."
  );

  try {
    const answer = await askModel(prompt, (status) => {
      updateMessage(answerElement, status);
    });

    if (!answer) {
      throw new Error("The AI returned an empty answer.");
    }

    updateMessage(answerElement, answer);

    chatHistory.push({
      role: "assistant",
      content: answer
    });

    saveHistory();

  } catch (error) {
    console.error("AI error:", error);

    updateMessage(
      answerElement,
      "Eranna AI could not generate an answer.\n\nError: " +
      error.message +
      "\n\nPlease check your internet connection and try again."
    );

  } finally {
    isSending = false;

    if (askButton) askButton.disabled = false;
  }
}

// ============================================
// VOICE INPUT
// ============================================

function startVoiceInput() {
  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    alert("Voice recognition is not supported in this browser.");
    return;
  }

  const recognition = new SpeechRecognition();

  recognition.lang = "en-IN";
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onstart = () => {
    const button = $("voiceBtn");

    if (button) button.textContent = "Listening...";
  };

  recognition.onresult = (event) => {
    const input = $("question");

    if (input) {
      input.value =
        event.results[0][0].transcript;
    }
  };

  recognition.onerror = (event) => {
    console.error("Voice error:", event.error);
  };

  recognition.onend = () => {
    const button = $("voiceBtn");

    if (button) button.textContent = "🎤 Speak";
  };

  recognition.start();
}

// ============================================
// TEXT TO SPEECH
// ============================================

function speakText(text) {
  if (!("speechSynthesis" in window)) {
    alert("Speech output is not supported.");
    return;
  }

  window.speechSynthesis.cancel();

  const speech = new SpeechSynthesisUtterance(text);

  speech.lang = "en-IN";
  speech.rate = 0.95;
  speech.pitch = 1;

  window.speechSynthesis.speak(speech);
}

// ============================================
// EXAM PREPARATION
// ============================================

async function prepareExam() {
  const subject = $("subject")?.value.trim();
  const topic = $("topic")?.value.trim();
  const examType = $("examType")?.value;

  const result = $("examResult");

  if (!subject || !topic) {
    alert("Enter the subject and topic.");
    return;
  }

  if (!result) return;

  result.textContent = "Preparing your exam answer...";

  try {
    result.textContent = await askModel(
      `Prepare an exam answer.

Subject: ${subject}
Topic: ${topic}
Exam format: ${examType || "General"}

Include:
1. Definition
2. Important points
3. Explanation
4. Example
5. Conclusion`
    );

  } catch (error) {
    result.textContent = "Error: " + error.message;
  }
}

// ============================================
// CODING ASSISTANT
// ============================================

async function solveCoding() {
  const language = $("language")?.value;
  const question = $("codeQuestion")?.value.trim();

  const result = $("codeResult");

  if (!question) {
    alert("Enter your programming question.");
    return;
  }

  if (!result) return;

  result.textContent = "Solving your coding question...";

  try {
    result.textContent = await askModel(
      `Programming language: ${language || "Python"}

Question:
${question}

Give:
1. Correct code
2. Step-by-step explanation
3. Example output
4. Common mistakes`
    );

  } catch (error) {
    result.textContent = "Error: " + error.message;
  }
}

// ============================================
// PDF READER
// ============================================

async function loadPDFLibrary() {
  if (pdfLibraryReady) return;

  if (!window.pdfjsLib) {
    await new Promise((resolve, reject) => {
      const script = document.createElement("script");

      script.src =
        "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";

      script.onload = resolve;
      script.onerror = () =>
        reject(new Error("Could not load PDF reader."));

      document.head.appendChild(script);
    });
  }

  window.pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

  pdfLibraryReady = true;
}

async function readPDF() {
  const file = $("pdfFile")?.files?.[0];
  const result = $("pdfResult");

  if (!file) {
    alert("Please select a PDF file.");
    return;
  }

  if (!result) return;

  if (file.type !== "application/pdf") {
    result.textContent = "Please select a valid PDF file.";
    return;
  }

  result.textContent = "Opening PDF...";

  try {
    await loadPDFLibrary();

    const buffer = await file.arrayBuffer();

    const pdf = await window.pdfjsLib.getDocument({
      data: new Uint8Array(buffer)
    }).promise;

    let extractedText = "";

    const pageCount = Math.min(
      pdf.numPages,
      CONFIG.maxPDFPages
    );

    for (let pageNumber = 1;
         pageNumber <= pageCount;
         pageNumber++) {

      result.textContent =
        `Reading PDF page ${pageNumber} of ${pageCount}...`;

      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();

      const pageText = content.items
        .map(item => item.str)
        .join(" ");

      extractedText +=
        `\n\nPAGE ${pageNumber}\n${pageText}`;

      if (
        extractedText.length >=
        CONFIG.maxPDFCharacters
      ) {
        break;
      }
    }

    result.textContent =
      extractedText.trim() ||
      "No selectable text found. This PDF may contain scanned images.";

    const notes = $("notesText");

    if (notes && extractedText.trim()) {
      notes.value = extractedText.trim();
    }

  } catch (error) {
    console.error("PDF error:", error);

    result.textContent =
      "Could not read PDF: " + error.message;
  }
}

// ============================================
// ENGINEERING CALCULATOR
// ============================================

function calculateExpression(expression) {
  const tokens = expression.match(
    /\d*\.?\d+|[()+\-*/%]/g
  );

  if (!tokens || tokens.join("") !== expression.replace(/\s/g, "")) {
    throw new Error("Invalid mathematical expression.");
  }

  let position = 0;

  function primary() {
    const token = tokens[position++];

    if (token === "(") {
      const value = addSubtract();

      if (tokens[position++] !== ")") {
        throw new Error("Missing closing bracket.");
      }

      return value;
    }

    if (token === "-") return -primary();
    if (token === "+") return primary();

    const number = Number(token);

    if (!Number.isFinite(number)) {
      throw new Error("Invalid number.");
    }

    return number;
  }

  function multiplyDivide() {
    let value = primary();

    while (
      tokens[position] === "*" ||
      tokens[position] === "/" ||
      tokens[position] === "%"
    ) {
      const operator = tokens[position++];
      const next = primary();

      if (
        (operator === "/" || operator === "%") &&
        next === 0
      ) {
        throw new Error("Cannot divide by zero.");
      }

      if (operator === "*") value *= next;
      if (operator === "/") value /= next;
      if (operator === "%") value %= next;
    }

    return value;
  }

  function addSubtract() {
    let value = multiplyDivide();

    while (
      tokens[position] === "+" ||
      tokens[position] === "-"
    ) {
      const operator = tokens[position++];
      const next = multiplyDivide();

      value =
        operator === "+" ? value + next : value - next;
    }

    return value;
  }

  const answer = addSubtract();

  if (position !== tokens.length || !Number.isFinite(answer)) {
    throw new Error("Invalid calculation.");
  }

  return answer;
}

function calculate() {
  const expression = $("calcInput")?.value.trim();
  const result = $("calcResult");

  if (!expression || !result) return;

  try {
    const answer = calculateExpression(expression);

    result.textContent = "Answer: " + answer;

  } catch (error) {
    result.textContent = error.message;
  }
}

// ============================================
// EVENT CONNECTIONS
// ============================================

function setupEvents() {
  $("askBtn")?.addEventListener("click", sendQuestion);

  $("question")?.addEventListener("keydown", (event) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey
    ) {
      event.preventDefault();
      sendQuestion();
    }
  });

  $("clearBtn")?.addEventListener("click", clearChat);

  $("voiceBtn")?.addEventListener("click", startVoiceInput);

  $("examBtn")?.addEventListener("click", prepareExam);

  $("codeBtn")?.addEventListener("click", solveCoding);

  $("readPdfBtn")?.addEventListener("click", readPDF);

  $("saveNotesBtn")?.addEventListener("click", saveNotes);

  $("calcBtn")?.addEventListener("click", calculate);

  $("newChatBtn")?.addEventListener("click", newChat);

  $("stopSpeechBtn")?.addEventListener("click", () => {
    window.speechSynthesis?.cancel();
  });

  $("speakAnswerBtn")?.addEventListener("click", () => {
    const messages = $("chatMessages");

    if (!messages) return;

    const answers = messages.querySelectorAll(".ai-message");

    const lastAnswer = answers[answers.length - 1];

    if (lastAnswer) {
      speakText(lastAnswer.textContent);
    }
  });
}

// ============================================
// APPLICATION START
// ============================================

document.addEventListener("DOMContentLoaded", () => {
  loadHistory();
  loadNotes();
  setupEvents();

  console.log("Eranna AI V8 initialized.");

  if (!window.Worker) {
    console.error("Web Workers are not supported.");
  }
});
