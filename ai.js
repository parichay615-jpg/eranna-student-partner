/* ==========================================
   ERANNA AI V9 - COMPLETE CHAT SYSTEM
   ========================================== */

const $ = (id) => document.getElementById(id);

const questionInput = $("question");
const chatMessages = $("chatMessages");
const askBtn = $("askBtn");

let worker = null;
let requestId = 0;
let pendingRequest = null;
let lastQuestion = "";
let isGenerating = false;

let chatHistory = JSON.parse(
  localStorage.getItem("eranna_chat_history") || "[]"
);

/* ---------- HTML SECURITY ---------- */

function escapeHTML(text) {
  return String(text).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

/* ---------- MARKDOWN FORMATTER ---------- */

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
          <button class="copy-code-btn"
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

/* ---------- SAVE CHAT ---------- */

function saveHistory() {
  localStorage.setItem(
    "eranna_chat_history",
    JSON.stringify(chatHistory)
  );
}

function addMessage(role, text) {
  const message = {
    role,
    text,
    time: Date.now()
  };

  chatHistory.push(message);
  saveHistory();

  displayMessage(message);
}

function displayMessage(message) {
  if (!chatMessages) return;

  const div = document.createElement("div");

  div.className = message.role === "user"
    ? "user-message"
    : "ai-message";

  div.innerHTML = `
    <div class="message-content">
      ${message.role === "user"
        ? escapeHTML(message.text)
        : formatMarkdown(message.text)}
    </div>
    ${message.role === "assistant" ? `
      <div class="message-actions">
        <button class="copy-answer-btn">Copy</button>
      </div>
    ` : ""}
  `;

  chatMessages.appendChild(div);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function displayChat() {
  if (!chatMessages) return;

  chatMessages.innerHTML = "";

  chatHistory.forEach(displayMessage);
}

/* ---------- WORKER CONNECTION ---------- */

function startWorker() {
  if (worker) return;

  worker = new Worker("./ai-worker.js", {
    type: "module"
  });

  worker.onmessage = (event) => {
    const data = event.data || {};

    if (!pendingRequest || data.id !== pendingRequest.id) {
      return;
    }

    if (data.type === "progress") {
      showStatus(data.message || "Loading AI...");
      return;
    }

    if (data.type === "loading") {
      showStatus("Loading AI model...");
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

  worker.onerror = (event) => {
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
      reject(new Error("Another request is running."));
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

/* ---------- STATUS ---------- */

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

/* ---------- GENERATE ANSWER ---------- */

async function runPrompt(question) {
  if (isGenerating || !question.trim()) return;

  isGenerating = true;
  lastQuestion = question;

  if (askBtn) askBtn.disabled = true;

  showStatus("Starting Eranna AI...");

  try {
    const answer = await askModel(question);

    removeStatus();

    addMessage("assistant", answer);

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

/* ---------- SEND QUESTION ---------- */

function sendQuestion() {
  if (!questionInput) return;

  const question = questionInput.value.trim();

  if (!question || isGenerating) return;

  questionInput.value = "";

  addMessage("user", question);

  runPrompt(question);
}

/* ---------- STOP GENERATION ---------- */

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

/* ---------- REGENERATE ANSWER ---------- */

function regenerateAnswer() {
  if (isGenerating || !lastQuestion) return;

  const lastUserIndex = chatHistory
    .map(message => message.role)
    .lastIndexOf("user");

  if (lastUserIndex === -1) return;

  chatHistory = chatHistory.slice(0, lastUserIndex + 1);

  saveHistory();
  displayChat();

  runPrompt(lastQuestion);
}

/* ---------- COPY ANSWER ---------- */

async function copyText(text, button) {
  try {
    await navigator.clipboard.writeText(text);

    if (button) {
      button.textContent = "Copied!";
      setTimeout(() => {
        button.textContent = "Copy";
      }, 1500);
    }

  } catch (error) {
    const area = document.createElement("textarea");
    area.value = text;

    document.body.appendChild(area);
    area.select();

    document.execCommand("copy");
    area.remove();

    if (button) button.textContent = "Copied!";
  }
}

/* ---------- EXPORT CONVERSATION ---------- */

function exportChat() {
  const messages = [];

  if (chatMessages) {
    const elements = chatMessages.querySelectorAll(
      ".user-message, .ai-message"
    );

    elements.forEach(element => {
      const isUser = element.classList.contains("user-message");
      const content = element.querySelector(".message-content");

      const text = content
        ? content.innerText.trim()
        : element.innerText.trim();

      if (text) {
        messages.push(
          (isUser ? "YOU:\n" : "ERANNA AI:\n") + text
        );
      }
    });
  }

  const content = messages.length
    ? messages.join("\n\n--------------------\n\n")
    : chatHistory.map(message =>
        (message.role === "user" ? "YOU:\n" : "ERANNA AI:\n")
        + message.text
      ).join("\n\n");

  if (!content.trim()) {
    alert("No conversation available to export.");
    return;
  }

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

/* ---------- EXTRA BUTTONS ---------- */

function createExtraButtons() {
  const actions = document.querySelector(".actions");

  if (!actions) return;

  const buttons = [
    {
      id: "stopBtn",
      text: "Stop",
      action: stopGeneration
    },
    {
      id: "regenerateBtn",
      text: "Regenerate",
      action: regenerateAnswer
    },
    {
      id: "exportBtn",
      text: "Export Chat",
      action: exportChat
    }
  ];

  buttons.forEach(item => {
    if ($(item.id)) return;

    const button = document.createElement("button");

    button.id = item.id;
    button.type = "button";
    button.textContent = item.text;

    button.addEventListener("click", item.action);

    actions.appendChild(button);
  });
}

/* ---------- NEW CHAT ---------- */

function newChat() {
  if (isGenerating) stopGeneration();

  chatHistory = [];
  lastQuestion = "";

  saveHistory();
  displayChat();
}

/* ---------- VOICE INPUT ---------- */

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
  recognition.start();

  recognition.onresult = (event) => {
    questionInput.value =
      event.results[0][0].transcript;
  };
}

/* ---------- BUTTON EVENTS ---------- */

document.addEventListener("click", (event) => {
  const copyAnswer = event.target.closest(".copy-answer-btn");

  if (copyAnswer) {
    const message = copyAnswer.closest(".ai-message");
    const content = message?.querySelector(".message-content");

    if (content) {
      copyText(content.innerText, copyAnswer);
    }
  }

  const copyCode = event.target.closest(".copy-code-btn");

  if (copyCode) {
    const code = copyCode
      .closest(".eranna-code-block")
      ?.querySelector("code");

    if (code) {
      copyText(code.innerText, copyCode);
    }
  }
});

/* ---------- INITIALIZATION ---------- */

document.addEventListener("DOMContentLoaded", () => {
  createExtraButtons();
  displayChat();

  askBtn?.addEventListener("click", sendQuestion);

  questionInput?.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendQuestion();
    }
  });

  $("voiceBtn")?.addEventListener("click", startVoiceInput);

  $("clearBtn")?.addEventListener("click", newChat);

  $("newChatBtn")?.addEventListener("click", newChat);
});
