/* ==========================================
   ERANNA AI V10 - ADVANCED CHAT SYSTEM
   GitHub Pages | No API key
   ========================================== */

"use strict";

const $ = (id) => document.getElementById(id);

const questionInput = $("question");
const chatMessages = $("chatMessages");
const askBtn = $("askBtn");

const CHAT_KEY = "eranna_v10_conversations";
const OLD_CHAT_KEY = "eranna_chat_history";

let worker = null;
let requestId = 0;
let pendingRequest = null;
let isGenerating = false;
let lastQuestion = "";
let currentConversationId = null;

/* ==========================================
   CONVERSATION STORAGE AND MIGRATION
   ========================================== */

function loadConversations() {
  try {
    const saved = localStorage.getItem(CHAT_KEY);

    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    }

    // Preserve and migrate existing V9 chat history.
    const oldHistory = JSON.parse(
      localStorage.getItem(OLD_CHAT_KEY) || "[]"
    );

    if (oldHistory.length) {
      const migrated = [{
        id: createId(),
        title: "Previous V9 Conversation",
        messages: oldHistory,
        updatedAt: Date.now()
      }];

      localStorage.setItem(CHAT_KEY, JSON.stringify(migrated));
      return migrated;
    }
  } catch (error) {
    console.error("Chat history loading error:", error);
  }

  return [];
}

let conversations = loadConversations();

function createId() {
  return Date.now().toString(36) +
    Math.random().toString(36).slice(2, 8);
}

function saveConversations() {
  try {
    localStorage.setItem(
      CHAT_KEY,
      JSON.stringify(conversations)
    );
  } catch (error) {
    alert("Storage is full. Please export or delete old chats.");
    console.error(error);
  }
}

function getCurrentConversation() {
  return conversations.find(
    chat => chat.id === currentConversationId
  );
}

function createConversation() {
  const conversation = {
    id: createId(),
    title: "New Chat",
    messages: [],
    updatedAt: Date.now()
  };

  conversations.unshift(conversation);
  currentConversationId = conversation.id;

  saveConversations();
  renderConversationList();

  return conversation;
}

function ensureConversation() {
  return getCurrentConversation() || createConversation();
}

function updateConversationTitle(conversation) {
  if (
    conversation.title === "New Chat" &&
    conversation.messages.length
  ) {
    const firstUserMessage = conversation.messages.find(
      message => message.role === "user"
    );

    if (firstUserMessage) {
      conversation.title =
        firstUserMessage.text.slice(0, 35) +
        (firstUserMessage.text.length > 35 ? "..." : "");
    }
  }

  conversation.updatedAt = Date.now();

  conversations.sort(
    (a, b) => b.updatedAt - a.updatedAt
  );
}

/* ==========================================
   CHAT LIST
   ========================================== */

function renderConversationList() {
  const list = $("chatHistoryList");
  if (!list) return;

  list.innerHTML = "";

  conversations.forEach(conversation => {
    const item = document.createElement("div");
    item.className = "conversation-item";

    if (conversation.id === currentConversationId) {
      item.classList.add("active");
    }

    const openButton = document.createElement("button");
    openButton.type = "button";
    openButton.className = "conversation-open";
    openButton.textContent = conversation.title;
    openButton.title = conversation.title;

    openButton.addEventListener("click", () => {
      openConversation(conversation.id);
    });

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "conversation-delete";
    deleteButton.textContent = "🗑";
    deleteButton.title = "Delete conversation";

    deleteButton.addEventListener("click", () => {
      deleteConversation(conversation.id);
    });

    item.append(openButton, deleteButton);
    list.appendChild(item);
  });
}

function openConversation(id) {
  if (isGenerating) {
    stopGeneration();
  }

  const conversation = conversations.find(
    chat => chat.id === id
  );

  if (!conversation) return;

  currentConversationId = id;
  lastQuestion = "";

  displayChat();
  renderConversationList();
}

function deleteConversation(id) {
  if (!confirm("Delete this conversation permanently?")) {
    return;
  }

  if (isGenerating && currentConversationId === id) {
    stopGeneration();
  }

  conversations = conversations.filter(
    chat => chat.id !== id
  );

  if (currentConversationId === id) {
    currentConversationId = null;
    lastQuestion = "";
  }

  saveConversations();

  if (!currentConversationId) {
    displayChat();
  }

  renderConversationList();
}

/* ==========================================
   SAFE MESSAGE FORMATTING
   ========================================== */

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function formatMarkdown(text) {
  const codeBlocks = [];

  let safe = String(text).replace(
    /```([\w+-]*)\n?([\s\S]*?)```/g,
    (match, language, code) => {
      const index = codeBlocks.length;

      codeBlocks.push({
        language: language || "Code",
        code: code.trim()
      });

      return `@@CODE${index}@@`;
    }
  );

  safe = escapeHTML(safe);

  safe = safe
    .replace(/^### (.*)$/gm, "<h3>$1</h3>")
    .replace(/^## (.*)$/gm, "<h2>$1</h2>")
    .replace(/^# (.*)$/gm, "<h1>$1</h1>")
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.*?)\*/g, "<em>$1</em>")
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/^> (.*)$/gm, "<blockquote>$1</blockquote>")
    .replace(/^- (.*)$/gm, "• $1")
    .replace(/^\d+\. (.*)$/gm, "• $1")
    .replace(/\n/g, "<br>");

  codeBlocks.forEach((block, index) => {
    const codeHTML = `
      <div class="eranna-code-block">
        <div class="eranna-code-header">
          <span>${escapeHTML(block.language)}</span>
          <button type="button"
            class="copy-code-btn"
            data-code-index="${index}">
            Copy code
          </button>
        </div>
        <pre><code>${escapeHTML(block.code)}</code></pre>
      </div>
    `;

    safe = safe.replace(`@@CODE${index}@@`, codeHTML);
  });

  return safe;
}

/* ==========================================
   DISPLAY MESSAGES
   ========================================== */

function displayMessage(message) {
  if (!chatMessages) return;

  const div = document.createElement("div");

  div.className = message.role === "user"
    ? "user-message"
    : "ai-message";

  const content = document.createElement("div");
  content.className = "message-content";

  if (message.role === "user") {
    content.textContent = message.text;
  } else {
    content.innerHTML = formatMarkdown(message.text);
  }

  div.appendChild(content);

  if (message.role === "assistant") {
    const actions = document.createElement("div");
    actions.className = "message-actions";

    const copyButton = document.createElement("button");
    copyButton.type = "button";
    copyButton.className = "copy-answer-btn";
    copyButton.textContent = "Copy";

    copyButton.addEventListener("click", () => {
      copyText(message.text, copyButton);
    });

    actions.appendChild(copyButton);
    div.appendChild(actions);
  }

  chatMessages.appendChild(div);
}

function displayChat() {
  if (!chatMessages) return;

  chatMessages.innerHTML = "";

  const conversation = getCurrentConversation();

  if (!conversation) {
    const welcome = document.createElement("div");
    welcome.className = "ai-message";
    welcome.textContent =
      "Hello! I'm Eranna AI. Ask me an engineering question!";
    chatMessages.appendChild(welcome);
    return;
  }

  conversation.messages.forEach(displayMessage);

  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function addMessage(role, text) {
  const conversation = ensureConversation();

  const message = {
    role,
    text: String(text),
    time: Date.now()
  };

  conversation.messages.push(message);

  updateConversationTitle(conversation);
  saveConversations();

  displayMessage(message);
  renderConversationList();

  if (chatMessages) {
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  return message;
}

/* ==========================================
   AI WORKER CONNECTION
   ========================================== */

function showStatus(message) {
  let status = $("generationStatus");

  if (!status) {
    status = document.createElement("div");
    status.id = "generationStatus";
    status.className = "generation-status";

    if (chatMessages) {
      chatMessages.appendChild(status);
    }
  }

  status.textContent = message;
}

function removeStatus() {
  $("generationStatus")?.remove();
}

function startWorker() {
  if (worker) return;

  worker = new Worker("./ai-worker.js", {
    type: "module"
  });

  worker.onmessage = event => {
    const data = event.data || {};

    if (!pendingRequest || data.id !== pendingRequest.id) {
      return;
    }

    if (data.type === "progress") {
      showStatus(data.message || "Loading AI model...");
      return;
    }

    if (data.type === "loading") {
      showStatus("Loading Eranna AI model...");
      return;
    }

    if (data.type === "generating") {
      showStatus("Generating answer...");
      return;
    }

    if (data.type === "result") {
      const resolve = pendingRequest.resolve;
      pendingRequest = null;
      resolve(data.answer);
      return;
    }

    if (data.type === "error") {
      const reject = pendingRequest.reject;
      pendingRequest = null;
      reject(new Error(data.message || "AI error"));
    }
  };

  worker.onerror = event => {
    if (pendingRequest) {
      pendingRequest.reject(
        new Error(event.message || "AI worker failed.")
      );
      pendingRequest = null;
    }

    worker.terminate();
    worker = null;
  };
}

function askModel(question) {
  return new Promise((resolve, reject) => {
    startWorker();

    if (pendingRequest) {
      reject(new Error("Another request is already running."));
      return;
    }

    const id = ++requestId;

    pendingRequest = {
      id,
      resolve,
      reject
    };

    worker.postMessage({
      id,
      question
    });
  });
}

/* ==========================================
   SEND AND GENERATE
   ========================================== */

async function runPrompt(question) {
  if (isGenerating || !question.trim()) return;

  isGenerating = true;
  lastQuestion = question;

  if (askBtn) askBtn.disabled = true;

  showStatus("Starting Eranna AI...");

  try {
    const answer = await askModel(question);

    removeStatus();

    if (answer && answer.trim()) {
      addMessage("assistant", answer.trim());
    } else {
      addMessage(
        "assistant",
        "The AI returned an empty answer. Please try again."
      );
    }

  } catch (error) {
    removeStatus();

    if (error.message !== "Generation stopped.") {
      addMessage(
        "assistant",
        "Sorry, an error occurred: " + error.message
      );
    }

  } finally {
    isGenerating = false;

    if (askBtn) askBtn.disabled = false;

    removeStatus();
  }
}

function sendQuestion() {
  if (!questionInput || isGenerating) return;

  const question = questionInput.value.trim();

  if (!question) return;

  questionInput.value = "";

  addMessage("user", question);

  runPrompt(question);
}

/* ==========================================
   STOP GENERATION
   ========================================== */

function stopGeneration() {
  if (!isGenerating) return;

  if (worker) {
    worker.terminate();
    worker = null;
  }

  if (pendingRequest) {
    const reject = pendingRequest.reject;
    pendingRequest = null;
    reject(new Error("Generation stopped."));
  }

  isGenerating = false;

  if (askBtn) askBtn.disabled = false;

  removeStatus();
  showStatus("Generation stopped.");
}

/* ==========================================
   REGENERATE LAST ANSWER
   ========================================== */

function regenerateAnswer() {
  if (isGenerating || !lastQuestion) return;

  const conversation = getCurrentConversation();
  if (!conversation) return;

  const lastUserIndex = conversation.messages
    .map(message => message.role)
    .lastIndexOf("user");

  if (lastUserIndex === -1) return;

  conversation.messages =
    conversation.messages.slice(0, lastUserIndex + 1);

  saveConversations();
  displayChat();

  runPrompt(lastQuestion);
}

/* ==========================================
   COPY ANSWERS AND CODE
   ========================================== */

async function copyText(text, button) {
  try {
    await navigator.clipboard.writeText(text);
  } catch (error) {
    const area = document.createElement("textarea");
    area.value = text;

    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    area.remove();
  }

  if (button) {
    const original = button.textContent;
    button.textContent = "Copied!";

    setTimeout(() => {
      button.textContent = original;
    }, 1500);
  }
}

/* ==========================================
   EXPORT CURRENT CONVERSATION
   ========================================== */

function exportChat() {
  const conversation = getCurrentConversation();

  if (!conversation || !conversation.messages.length) {
    alert("There is no conversation to export.");
    return;
  }

  const content = conversation.messages.map(message => {
    const role = message.role === "user"
      ? "YOU"
      : "ERANNA AI";

    return `${role}:\n${message.text}`;
  }).join("\n\n--------------------\n\n");

  const blob = new Blob([content], {
    type: "text/plain;charset=utf-8"
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "Eranna-AI-Conversation.txt";

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

/* ==========================================
   NEW CHAT
   ========================================== */

function newChat() {
  if (isGenerating) stopGeneration();

  currentConversationId = null;
  lastQuestion = "";

  createConversation();
  displayChat();
  renderConversationList();
}

/* ==========================================
   VOICE INPUT
   ========================================== */

function startVoiceInput() {
  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    alert("Voice input is not supported in this browser.");
    return;
  }

  const recognition = new SpeechRecognition();

  recognition.lang = "en-IN";
  recognition.interimResults = false;

  recognition.onresult = event => {
    questionInput.value =
      event.results[0][0].transcript;
  };

  recognition.onerror = event => {
    alert("Voice input error: " + event.error);
  };

  recognition.start();
}

/* ==========================================
   EXTRA CHAT BUTTONS
   ========================================== */

function createExtraButtons() {
  const actions = document.querySelector(".actions");
  if (!actions) return;

  const buttonDefinitions = [
    {
      id: "stopBtn",
      label: "Stop",
      action: stopGeneration
    },
    {
      id: "regenerateBtn",
      label: "Regenerate",
      action: regenerateAnswer
    },
    {
      id: "exportBtn",
      label: "Export Chat",
      action: exportChat
    }
  ];

  buttonDefinitions.forEach(definition => {
    if ($(definition.id)) return;

    const button = document.createElement("button");

    button.id = definition.id;
    button.type = "button";
    button.textContent = definition.label;

    button.addEventListener(
      "click",
      definition.action
    );

    actions.appendChild(button);
  });
}

/* ==========================================
   EVENT INITIALIZATION
   ========================================== */

function initializeErannaV10() {
  if (initializeErannaV10.done) return;
  initializeErannaV10.done = true;

  // Open the most recent conversation.
  if (conversations.length) {
    currentConversationId = conversations[0].id;
  }

  createExtraButtons();
  renderConversationList();
  displayChat();

  askBtn?.addEventListener("click", sendQuestion);

  questionInput?.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendQuestion();
    }
  });

  $("voiceBtn")?.addEventListener(
    "click",
    startVoiceInput
  );

  $("clearBtn")?.addEventListener(
    "click",
    newChat
  );

  $("newChatBtn")?.addEventListener(
    "click",
    newChat
  );

  $("exportBtn")?.addEventListener(
    "click",
    exportChat
  );

  $("stopBtn")?.addEventListener(
    "click",
    stopGeneration
  );

  $("regenerateBtn")?.addEventListener(
    "click",
    regenerateAnswer
  );

  // Keep the conversation list current.
  window.addEventListener("storage", event => {
    if (event.key === CHAT_KEY) {
      conversations = loadConversations();
      renderConversationList();
    }
  });
}

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    initializeErannaV10
  );
} else {
  initializeErannaV10();
}

/* ==========================================
   ERANNA AI V10 READY
   ========================================== */
