// ==========================================
// ERANNA AI V10 - PUTER CLOUD CHAT
// ==========================================

const $ = id => document.getElementById(id);

let isGenerating = false;

async function askModel(question) {
  if (!window.puter || !window.puter.ai) {
    throw new Error("Puter AI is not loaded. Refresh the website.");
  }

  const response = await window.puter.ai.chat(
    [
      {
        role: "system",
        content:
          "You are Eranna AI, an engineering student tutor. " +
          "Use simple English. Give clear 5-mark and 10-mark answers. " +
          "For numerical problems show Given, Formula, " +
          "Substitution, Calculation and Final Answer. " +
          "For coding questions give beginner-friendly code."
      },
      {
        role: "user",
        content: question
      }
    ],
    { model: "gpt-5.4-nano" }
  );

  const answer = response?.message?.content;

  if (typeof answer === "string" && answer.trim()) {
    return answer.trim();
  }

  throw new Error("Puter returned an empty answer.");
}

const CHAT_STORAGE_KEY = "eranna_v11_chat_history";

function saveChatHistory() {
  const box = $("chatMessages");
  if (!box) return;

  const messages = Array.from(
    box.querySelectorAll(".message")
  )
    .filter(element => element.id !== "aiStatus")
    .map(element => ({
      text: element.textContent,
      sender: element.classList.contains("user") ? "user" : "bot"
    }));

  localStorage.setItem(
    CHAT_STORAGE_KEY,
    JSON.stringify(messages)
  );
}

function addMessage(message, sender) {
  const box = $("chatMessages");
  if (!box) return;

  const element = document.createElement("div");
  element.className = "message " + sender;
  element.textContent = message;

  box.appendChild(element);
  box.scrollTop = box.scrollHeight;

  saveChatHistory();
}

function loadChatHistory() {
  const box = $("chatMessages");
  if (!box) return;

  try {
    const messages = JSON.parse(
      localStorage.getItem(CHAT_STORAGE_KEY) || "[]"
    );

    if (!Array.isArray(messages)) return;

    messages.forEach(message => {
      if (
        typeof message.text === "string" &&
        ["user", "bot"].includes(message.sender)
      ) {
        const element = document.createElement("div");
        element.className = "message " + message.sender;
        element.textContent = message.text;
        box.appendChild(element);
      }
    });

    box.scrollTop = box.scrollHeight;

  } catch (error) {
    console.error("Chat history loading failed:", error);
  }
}

// Ask button
const askButton = $("askBtn");

if (askButton) {
  askButton.addEventListener("click", sendQuestion);
}

// Ctrl + Enter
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
    if (box) box.innerHTML = "";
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
      const input = $("question");
      if (input) {
        input.value = event.results[0][0].transcript;
      }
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

console.log("Eranna AI V10 Puter controller loaded.");
