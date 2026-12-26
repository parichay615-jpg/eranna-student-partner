// ==========================================
// ERANNA AI - MAIN APP CONTROLLER
// ==========================================

const $ = id => document.getElementById(id);

let worker = null;
let requestId = 0;
let pendingRequest = null;

// Create the AI worker
function startWorker() {
  if (worker) return;

 worker =new Worker("./ai-worker.js?v=eranna-v10-3", {
    type: "module"
  });

  worker.onmessage = event => {
    const data = event.data || {};

    if (!pendingRequest || data.id !== pendingRequest.id) {
      return;
    }

    if (data.type === "progress") {
      showStatus(data.message || "Downloading AI model...");
      return;
    }

    if (data.type === "loading") {
      showStatus("Loading Eranna AI model...");
      return;
    }

    if (data.type === "generating") {
      showStatus("Generating your answer...");
      return;
    }

    if (data.type === "result") {
      const resolve = pendingRequest.resolve;
      pendingRequest = null;
      showStatus("");
      resolve(data.answer);
      return;
    }

    if (data.type === "error") {
      const reject = pendingRequest.reject;
      pendingRequest = null;
      showStatus("");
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

// Send question to worker
function askModel(question) {
  async function askModel(question) {
  if (!window.puter || !puter.ai) {
    throw new Error(
      "Puter AI is not loaded. Please refresh the website."
    );
  }

  const response = await puter.ai.chat(
    [
      {
        role: "system",
        content:
          "You are Eranna AI, an expert engineering student tutor. " +
          "Use simple English. " +
          "For 5-mark answers, provide a definition, explanation, " +
          "formula, example and applications. " +
          "For 10-mark answers, provide detailed headings and explanations. " +
          "For numerical problems, show Given, Formula, Substitution, " +
          "Calculation and Final Answer with SI units. " +
          "For programming, provide beginner-friendly code and explanations. " +
          "Never invent facts."
      },
      {
        role: "user",
        content: String(question).trim()
      }
    ],
    {
      model: "gpt-5-nano"
    }
  );

  const answer = response?.message?.content;

  if (typeof answer === "string" && answer.trim()) {
    return answer.trim();
  }

  if (Array.isArray(answer)) {
    const text = answer
      .filter(item => item.type === "text")
      .map(item => item.text)
      .join("\n")
      .trim();

    if (text) return text;
  }

  throw new Error("Puter returned an empty answer.");
}
    }

    try {
      startWorker();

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

    } catch (error) {
      pendingRequest = null;
      reject(error);
    }
  });
}

// Show loading status
function showStatus(message) {
  const box = $("chatMessages");
  if (!box) return;

  let status = $("aiStatus");

  if (!status) {
    status = document.createElement("div");
    status.id = "aiStatus";
    status.className = "message bot";
    box.appendChild(status);
  }

  status.textContent = message;
  status.style.display = message ? "block" : "none";

  box.scrollTop = box.scrollHeight;
}

// Display chat message
function addMessage(text, sender) {
  const box = $("chatMessages");
  if (!box) return;

  const message = document.createElement("div");
  message.className = "message " + sender;
  message.textContent = text;

  box.appendChild(message);
  box.scrollTop = box.scrollHeight;
}

// Ask AI
async function sendQuestion() {
  const input = $("question");
  const button = $("askBtn");

  if (!input || !button) return;

  const question = input.value.trim();

  if (!question) {
    alert("Please enter your question.");
    return;
  }

  if (pendingRequest) return;

  input.value = "";
  addMessage(question, "user");

  button.disabled = true;
  button.textContent = "Thinking...";

  try {
    const answer = await askModel(question);
    addMessage(answer, "bot");

  } catch (error) {
    addMessage(
      "Sorry, an error occurred: " + error.message,
      "bot"
    );

  } finally {
    button.disabled = false;
    button.textContent = "Ask AI";
    showStatus("");
  }
}

// Ask AI button
const askButton = $("askBtn");

if (askButton) {
  askButton.addEventListener("click", sendQuestion);
}

// Keyboard shortcut: Ctrl + Enter
const questionInput = $("question");

if (questionInput) {
  questionInput.addEventListener("keydown", event => {
    if (event.key === "Enter" && event.ctrlKey) {
      event.preventDefault();
      sendQuestion();
    }
  });
}

// Clear chat
const clearButton = $("clearBtn");

if (clearButton) {
  clearButton.addEventListener("click", () => {
    const box = $("chatMessages");

    if (box) {
      box.innerHTML = "";
    }

    showStatus("");
  });
}

// Voice input
const voiceButton = $("voiceBtn");

if (voiceButton) {
  voiceButton.addEventListener("click", () => {
    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert("Voice input is not supported in this browser.");
      return;
    }

    const recognition = new SpeechRecognition();

    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;

    voiceButton.textContent = "Listening...";

    recognition.onresult = event => {
      $("question").value =
        event.results[0][0].transcript;
    };

    recognition.onerror = () => {
      alert("Voice recognition failed. Please try again.");
    };

    recognition.onend = () => {
      voiceButton.textContent = "🎤 Speak";
    };

    recognition.start();
  });
}

console.log("Eranna AI main controller loaded.");
