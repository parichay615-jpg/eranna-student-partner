"use strict";

// ============================================
// ERANNA AI V9 - ADVANCED CHATGPT FEATURES
// ============================================

const $ = (id) => document.getElementById(id);

const SYSTEM_PROMPT = `
You are Eranna AI, an advanced engineering student tutor.

GENERAL:
- Use simple, clear English.
- Explain concepts step by step.
- Use headings, examples and bullet points.
- Give accurate educational answers.
- Never invent facts.

EXAM MODE:
- Give exam-ready answers.
- Include definitions, explanations and examples.
- Use clear headings and conclusions.

CODING MODE:
- Give beginner-friendly code.
- Explain the code step by step.
- Include example output.

ENGINEERING:
- Show formulas and SI units.
- Explain calculations step by step.
- Include practical applications.

Use Markdown formatting when useful.
`;

const CONFIG = {
  worker: "./ai-worker.js",
  chatStorage: "eranna_chat_history",
  notesStorage: "eranna_v7_notes",
  maxHistory: 200,
  maxPDFPages: 30,
  maxPDFCharacters: 30000
};

let aiWorker = null;
let pendingRequests = new Map();
let requestCounter = 0;
let chatHistory = [];
let isSending = false;
let activeRequestId = null;
let lastQuestion = "";
let pdfLibraryReady = false;

// ============================================
// SAFE MARKDOWN FORMATTING
// ============================================

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

function formatMarkdown(text) {
  let source = escapeHTML(text);

  const codeBlocks = [];

  source = source.replace(
    /```([a-zA-Z0-9_-]*)\n?([\s\S]*?)```/g,
    (match, language, code) => {
      const index = codeBlocks.length;

      codeBlocks.push({
        language: language || "code",
        code: code.trim()
      });

      return `@@CODEBLOCK${index}@@`;
    }
  );

  source = source.replace(
    /^### (.*)$/gm,
    "<h3>$1</h3>"
  );

  source = source.replace(
    /^## (.*)$/gm,
    "<h2>$1</h2>"
  );

  source = source.replace(
    /^# (.*)$/gm,
    "<h1>$1</h1>"
  );

  source = source.replace(
    /\*\*(.*?)\*\*/g,
    "<strong>$1</strong>"
  );

  source = source.replace(
    /\*(.*?)\*/g,
    "<em>$1</em>"
  );

  source = source.replace(
    /`([^`]+)`/g,
    "<code>$1</code>"
  );

  source = source.replace(
    /^[-*] (.*)$/gm,
    "• $1"
  );

  source = source.replace(
    /^\d+\. (.*)$/gm,
    "• $1"
  );

  source = source.replace(/\n/g, "<br>");

  source = source.replace(
    /@@CODEBLOCK(\d+)@@/g,
    (match, index) => {
      const block = codeBlocks[Number(index)];

      return `
        <div class="eranna-code-block">
          <div class="eranna-code-header">
            <span>${escapeHTML(block.language)}</span>
            <button type="button" class="copy-code-btn">
              Copy code
            </button>
          </div>
          <pre><code>${block.code}</code></pre>
        </div>
      `;
    }
  );

  return source;
}

function renderFormattedMessage(element, content) {
  if (!element) return;

  element.innerHTML = formatMarkdown(content);

  element.querySelectorAll(".copy-code-btn").forEach((button) => {
    button.addEventListener("click", async () => {
      const code = button
        .closest(".eranna-code-block")
        ?.querySelector("pre code")
        ?.textContent || "";

      try {
        await copyText(code);
        button.textContent = "Copied!";
      } catch {
        button.textContent = "Copy failed";
      }

      setTimeout(() => {
        button.textContent = "Copy code";
      }, 1500);
    });
  });
}

// ============================================
// COPY FEATURE
// ============================================

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const temporary = document.createElement("textarea");

  temporary.value = text;
  temporary.style.position = "fixed";
  temporary.style.opacity = "0";

  document.body.appendChild(temporary);
  temporary.select();

  const successful = document.execCommand("copy");

  temporary.remove();

  if (!successful) {
    throw new Error("Copy operation failed.");
  }
}

function addMessageActions(element, content) {
  if (!element) return;

  const actions = document.createElement("div");

  actions.className = "message-actions";

  const copyButton = document.createElement("button");
  copyButton.type = "button";
  copyButton.textContent = "📋 Copy";
  copyButton.title = "Copy answer";

  copyButton.addEventListener("click", async () => {
    try {
      await copyText(content);
      copyButton.textContent = "✓ Copied";

      setTimeout(() => {
        copyButton.textContent = "📋 Copy";
      }, 1500);
    } catch (error) {
      alert(error.message);
    }
  });

  actions.appendChild(copyButton);

  element.appendChild(actions);
}

// ============================================
// CHAT STORAGE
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
    console.error("Storage error:", error);
  }

  renderHistory();
}

function renderHistory() {
  const list = $("chatHistoryList");

  if (!list) return;

  list.replaceChildren();

  const conversations = [];

  chatHistory.forEach((message, index) => {
    if (message.role === "user") {
      conversations.push({
        index,
        title: message.content.slice(0, 45)
      });
    }
  });

  conversations.reverse().forEach((conversation) => {
    const button = document.createElement("button");

    button.type = "button";
    button.className = "history-item";
    button.textContent = "💬 " + conversation.title;

    button.addEventListener("click", () => {
      openConversation(conversation.index);
    });

    list.appendChild(button);
  });
}

function openConversation(userIndex) {
  if (isSending) {
    alert("Stop the current response before opening another chat.");
    return;
  }

  const container = $("chatMessages");

  if (!container) return;

  const conversation = chatHistory.slice(0, userIndex + 2);

  container.replaceChildren();

  conversation.forEach((message) => {
    addMessage(message.role, message.content);
  });
}

// ============================================
// DISPLAY MESSAGES
// ============================================

function addMessage(role, content) {
  const container = $("chatMessages");

  if (!container) {
    console.error("chatMessages element not found.");
    return null;
  }

  const element = document.createElement("div");

  element.className =
    role === "user" ? "user-message" : "ai-message";

  if (role === "assistant") {
    renderFormattedMessage(element, content);
    addMessageActions(element, content);
  } else {
    element.textContent = content;
  }

  container.appendChild(element);
  container.scrollTop = container.scrollHeight;

  return element;
}

function updateMessage(element, content) {
  if (!element) return;

  element.textContent = content;

  const container = $("chatMessages");

  if (container) {
    container.scrollTop = container.scrollHeight;
  }
}

function displayChat() {
  const container = $("chatMessages");

  if (!container) return;

  container.replaceChildren();

  chatHistory.forEach((message) => {
    addMessage(message.role, message.content);
  });
}

// ============================================
// STOP GENERATION
// ============================================

function stopGeneration() {
  if (!isSending) return;

  if (aiWorker) {
    aiWorker.terminate();
    aiWorker = null;
  }

  pendingRequests.forEach((request) => {
    clearInterval(request.progressTimer);
    request.reject(new Error("Generation stopped by user."));
  });

  pendingRequests.clear();

  isSending = false;
  activeRequestId = null;

  const button = $("askBtn");

  if (button) button.disabled = false;

  const status = $("generationStatus");

  if (status) {
    status.textContent = "Generation stopped.";
  }

  console.log("Eranna AI generation stopped.");
}

// ============================================
// WORKER CONNECTION
// ============================================

function startWorker() {
  if (aiWorker) return aiWorker;

  if (!window.Worker) {
    throw new Error("Your browser does not support Web Workers.");
  }

  aiWorker = new Worker(CONFIG.worker, {
    type: "module"
  });

  aiWorker.onmessage = (event) => {
    const data = event.data || {};
    const request = pendingRequests.get(data.id);

    if (!request) return;

    if (data.type === "loading") {
      request.status("Loading AI model...");
    }

    if (data.type === "generating") {
      request.status("Generating your answer...");
    }

    if (data.type === "progress") {
      request.status(data.message || "Downloading model...");
    }

    if (data.type === "result") {
      clearInterval(request.progressTimer);
      pendingRequests.delete(data.id);

      request.resolve(String(data.answer || "").trim());
    }

    if (data.type === "error") {
      clearInterval(request.progressTimer);
      pendingRequests.delete(data.id);

      request.reject(
        new Error(data.message || "AI generation failed.")
      );
    }
  };

  aiWorker.onerror = (event) => {
    const message =
      event.message || "AI worker error.";

    pendingRequests.forEach((request) => {
      clearInterval(request.progressTimer);
      request.reject(new Error(message));
    });

    pendingRequests.clear();

    aiWorker?.terminate();
    aiWorker = null;

    isSending = false;
    activeRequestId = null;

    if ($("askBtn")) $("askBtn").disabled = false;

    console.error(message);
  };

  return aiWorker;
}

function askModel(prompt, statusCallback = () => {}) {
  return new Promise((resolve, reject) => {
    try {
      const worker = startWorker();
      const id = ++requestCounter;

      activeRequestId = id;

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
        question: SYSTEM_PROMPT + "\n\nUSER QUESTION:\n" + prompt
      });

      request.progressTimer = setInterval(() => {
        if (pendingRequests.has(id)) {
          statusCallback(
            "AI is working. The first model download may take time..."
          );
        }
      }, 20000);

    } catch (error) {
      reject(error);
    }
  });
}

// ============================================
// MAIN CHAT AND REGENERATE
// ============================================

async function runPrompt(prompt, recordUser = true) {
  if (isSending) return;

  isSending = true;
  lastQuestion = prompt;

  const askButton = $("askBtn");

  if (askButton) askButton.disabled = true;

  if (recordUser) {
    addMessage("user", prompt);

    chatHistory.push({
      role: "user",
      content: prompt
    });

    saveHistory();
  }

  const answerElement = document.createElement("div");

  answerElement.className = "ai-message";

  const container = $("chatMessages");

  if (!container) {
    isSending = false;
    if (askButton) askButton.disabled = false;
    return;
  }

  container.appendChild(answerElement);

  updateMessage(answerElement, "Connecting to Eranna AI...");

  try {
    const answer = await askModel(prompt, (status) => {
      updateMessage(answerElement, status);
    });

    if (!answer) {
      throw new Error("The AI returned an empty answer.");
    }

    renderFormattedMessage(answerElement, answer);
    addMessageActions(answerElement, answer);

    chatHistory.push({
      role: "assistant",
      content: answer
    });

    saveHistory();

  } catch (error) {
    if (error.message === "Generation stopped by user.") {
      updateMessage(answerElement, "Generation stopped.");
    } else {
      updateMessage(
        answerElement,
        "Eranna AI error: " + error.message
      );

      console.error("AI error:", error);
    }

  } finally {
    isSending = false;
    activeRequestId = null;

    if (askButton) askButton.disabled = false;
  }
}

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

  input.value = "";

  await runPrompt(prompt, true);
}

async function regenerateAnswer() {
  if (isSending) return;

  let lastUserIndex = -1;

  for (let i = chatHistory.length - 1; i >= 0; i--) {
    if (chatHistory[i].role === "user") {
      lastUserIndex = i;
      break;
    }
  }

  if (lastUserIndex === -1) {
    alert("There is no previous question to regenerate.");
    return;
  }

  const prompt = chatHistory[lastUserIndex].content;

  chatHistory = chatHistory.slice(0, lastUserIndex + 1);

  saveHistory();
  displayChat();

  await runPrompt(prompt, false);
}

// ============================================
// NEW CHAT
// ============================================

function newChat() {
  if (isSending) {
    stopGeneration();
  }

  const container = $("chatMessages");

  if (container) {
    container.replaceChildren();
  }

  const input = $("question");

  if (input) {
    input.value = "";
    input.focus();
  }

  lastQuestion = "";
}

// ============================================
// EXPORT CHAT
// ============================================

function exportChat() {
  if (!chatHistory.length) {
    alert("There is no conversation to export.");
    return;
  }

  const text = chatHistory.map((message) => {
    const name =
      message.role === "user" ? "YOU" : "ERANNA AI";

    return name + ":\n" + message.content;
  }).join("\n\n--------------------\n\n");

  const blob = new Blob([text], {
    type: "text/plain;charset=utf-8"
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "Eranna-AI-Conversation.txt";

  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);
}

// ============================================
// VOICE INPUT
// ============================================

function startVoiceInput() {
  const Recognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!Recognition) {
    alert("Voice recognition is not supported.");
    return;
  }

  const recognition = new Recognition();

  recognition.lang = "en-IN";
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onstart = () => {
    if ($("voiceBtn")) {
      $("voiceBtn").textContent = "Listening...";
    }
  };

  recognition.onresult = (event) => {
    const input = $("question");

    if (input) {
      input.value = event.results[0][0].transcript;
    }
  };

  recognition.onerror = (event) => {
    console.error("Voice error:", event.error);
  };

  recognition.onend = () => {
    if ($("voiceBtn")) {
      $("voiceBtn").textContent = "🎤 Speak";
    }
  };

  recognition.start();
}

// ============================================
// TEXT TO SPEECH
// ============================================

function speakText(text) {
  if (!window.speechSynthesis) {
    alert("Speech output is not supported.");
    return;
  }

  window.speechSynthesis.cancel();

  const speech = new SpeechSynthesisUtterance(text);

  speech.lang = "en-IN";
  speech.rate = 0.95;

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

  result.textContent = "Preparing exam answer...";

  try {
    result.textContent = await askModel(
      `Prepare an exam answer.

Subject: ${subject}
Topic: ${topic}
Exam type: ${examType || "General"}

Include definition, explanation, important points,
examples and conclusion.`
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

  result.textContent = "Solving coding question...";

  try {
    result.textContent = await askModel(
      `Programming language: ${language || "Python"}

Question:
${question}

Provide complete beginner-friendly code,
explanation and example output.`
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
    alert("Select a PDF file.");
    return;
  }

  if (!result) return;

  if (file.type !== "application/pdf") {
    result.textContent = "Please select a valid PDF.";
    return;
  }

  result.textContent = "Opening PDF...";

  try {
    await loadPDFLibrary();

    const pdf = await window.pdfjsLib.getDocument({
      data: new Uint8Array(await file.arrayBuffer())
    }).promise;

    let extractedText = "";

    const pages = Math.min(
      pdf.numPages,
      CONFIG.maxPDFPages
    );

    for (let i = 1; i <= pages; i++) {
      result.textContent = `Reading page ${i} of ${pages}...`;

      const page = await pdf.getPage(i);
      const content = await page.getTextContent();

      extractedText += "\n\n" + content.items
        .map(item => item.str)
        .join(" ");

      if (extractedText.length >= CONFIG.maxPDFCharacters) {
        break;
      }
    }

    result.textContent =
      extractedText.trim() ||
      "No selectable text found in this PDF.";

    if ($("notesText") && extractedText.trim()) {
      $("notesText").value = extractedText.trim();
    }

  } catch (error) {
    result.textContent = "PDF error: " + error.message;
  }
}

// ============================================
// STUDY NOTES
// ============================================

function loadNotes() {
  if ($("notesText")) {
    $("notesText").value =
      localStorage.getItem(CONFIG.notesStorage) || "";
  }
}

function saveNotes() {
  if (!$("notesText")) return;

  localStorage.setItem(
    CONFIG.notesStorage,
    $("not
