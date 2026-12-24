// =====================================
// ERANNA AI V7 - CONFIGURATION
// =====================================

const $ = id => document.getElementById(id);

const SYSTEM_PROMPT = `
You are Eranna AI V7, an engineering student tutor.
Use simple English and explain step by step.
For exam answers, use clear headings and examples.
For numerical problems, show formulas, SI units and calculations.
For programming, provide beginner-friendly code.
Never invent facts.
`;

let chatHistory = [];

const NOTES_KEY = "eranna_v7_notes";
const OLD_NOTES_KEY = "eranna_notes";
const HISTORY_KEY = "eranna_chat_history";

// =====================================
// BACKGROUND AI WORKER
// =====================================

let aiWorker = null;
let workerRequestId = 0;
const workerRequests = new Map();

function getAIWorker() {
  if (aiWorker) return aiWorker;

  aiWorker = new Worker("./ai-worker.js", {
    type: "module"
  });

  aiWorker.onmessage = event => {
    const { id, type, answer, message } = event.data;
    const request = workerRequests.get(id);

    if (!request) return;

    if (type === "result") {
      workerRequests.delete(id);
      request.resolve(answer);
    }

    if (type === "error") {
      workerRequests.delete(id);
      request.reject(new Error(message));
    }
  };

  aiWorker.onerror = () => {
    workerRequests.forEach(request => {
      request.reject(new Error("AI worker failed."));
    });

    workerRequests.clear();
    aiWorker.terminate();
    aiWorker = null;
  };

  return aiWorker;
}

async function generateAI(question) {
  const cleanQuestion = String(question)
    .trim()
    .slice(0, 2000);

  if (!cleanQuestion) {
    return "Please enter a question.";
  }

  const worker = getAIWorker();
  const id = ++workerRequestId;

  return new Promise((resolve, reject) => {
    workerRequests.set(id, { resolve, reject });

    worker.postMessage({
      id,
      question:
        SYSTEM_PROMPT +
        "\n\nUser: " + cleanQuestion +
        "\nAssistant:"
    });
  });
}

// =====================================
// CHAT HISTORY
// =====================================

function loadHistory() {
  try {
    chatHistory = JSON.parse(
      localStorage.getItem(HISTORY_KEY) || "[]"
    );

    if (!Array.isArray(chatHistory)) {
      chatHistory = [];
    }
  } catch {
    chatHistory = [];
  }
}

function saveHistory() {
  localStorage.setItem(
    HISTORY_KEY,
    JSON.stringify(chatHistory)
  );
}

// =====================================
// CHAT MESSAGES
// =====================================

function addMessage(text, sender) {
  const box = $("chatBox");
  if (!box) return;

  const message = document.createElement("div");
  message.className = "message " + sender;
  message.textContent = text;

  if (sender === "bot" && "speechSynthesis" in window) {
    const speakButton = document.createElement("button");
    speakButton.textContent = "🔊 Listen";

    speakButton.onclick = () => {
      speechSynthesis.cancel();

      const speech = new SpeechSynthesisUtterance(text);
      speech.lang = "en-IN";
      speechSynthesis.speak(speech);
    };

    message.appendChild(speakButton);
  }

  box.appendChild(message);
  box.scrollTop = box.scrollHeight;
}

// =====================================
// ASK AI
// =====================================

async function askAI(question) {
  const button = $("askBtn");
  const input = $("question");

  if (!button || !input || button.disabled) return;

  button.disabled = true;
  button.textContent = "Thinking...";
  input.disabled = true;

  try {
    const answer = await generateAI(question);

    addMessage(answer, "bot");

    chatHistory.push({
      question,
      answer,
      time: Date.now()
    });

    saveHistory();
  } catch (error) {
    console.error(error);
    addMessage("AI error: " + error.message, "bot");
  } finally {
    button.disabled = false;
    button.textContent = "Ask AI";
    input.disabled = false;
    input.focus();
  }
}

if ($("askBtn")) {
  $("askBtn").addEventListener("click", () => {
    const question = $("question").value.trim();

    if (!question) {
      alert("Enter a question first.");
      return;
    }

    addMessage(question, "user");
    $("question").value = "";
    askAI(question);
  });
}

if ($("question")) {
  $("question").addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      $("askBtn")?.click();
    }
  });
}

if ($("clearBtn")) {
  $("clearBtn").addEventListener("click", () => {
    chatHistory = [];
    saveHistory();

    $("chatBox")?.replaceChildren();
    addMessage("Chat cleared!", "bot");
  });
}
