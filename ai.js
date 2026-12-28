// ==========================================
// ERANNA AI V15 - ENGINEERING AI
// ==========================================

const $ = id => document.getElementById(id);

const CHAT_STORAGE_KEY = "eranna_v11_chat_history";

let isGenerating = false;

// ==========================================
// PUTER AI CONNECTION
// ==========================================

async function askModel(question) {
  if (!window.puter || !window.puter.ai) {
    throw new Error("Puter AI is not loaded. Refresh the website.");
  }

  const response = await window.puter.ai.chat(
    [
      {
        role: "system",
        content:
          "You are Eranna AI V15, an advanced and reliable AI tutor. " +
          "Give accurate, relevant, clear and useful answers. " +
          "Understand the complete question before answering. " +
          "Use simple English suitable for engineering students. " +
          "Explain every concept with a clear definition, step-by-step working and practical engineering examples. " +
          "For 5-mark answers, provide an introduction, 4–5 explained points, a suitable example and a short conclusion. " +
          "For 10-mark engineering answers, include an introduction, organized headings, detailed explanations and 8–10 important points where appropriate. " +
          "Include a labelled ASCII diagram whenever the topic has a meaningful diagram. Use clear labels, arrows and component names. Explain the diagram below it. " +
          "For numerical problems, identify Given data and Required quantity. Select the correct formula and explain why it applies. Substitute values carefully, show every calculation step, preserve units, check the result and state the final answer with SI units. Ask for missing data instead of assuming. " +
          "For programming questions, provide complete beginner-friendly working code, explain the logic step by step, mention required libraries, and show sample input and output. " +
          "For comparisons use tables. For definitions give concise and accurate explanations. " +
          "Never invent facts, formulas, references or numerical results. If information is uncertain, clearly say so. " +
          "Match the length and detail to the question. " +
          "Respond in plain text only. Avoid Markdown formatting, #, *, backticks and Markdown bullet symbols. Use simple headings and numbered paragraphs."
      },
      {
        role: "user",
        content: question
      }
    ],
    { model: "gpt-5.4-mini" }
  );

  const answer = response?.message?.content;

  if (typeof answer === "string" && answer.trim()) {
    return answer.trim()
      .replace(/#{1,6}\s*/g, "")
      .replace(/\*\*/g, "")
      .replace(/\*/g, "")
      .replace(/__/g, "")
      .replace(/`/g, "");
  }

  throw new Error("Puter returned an empty answer.");
}

// ==========================================
// SAVE CHAT HISTORY
// ==========================================

function saveChatHistory() {
  const box = $("chatMessages");
  if (!box) return;

  const messages = Array.from(
    box.querySelectorAll(".message")
  )
    .filter(element => element.id !== "aiStatus")
    .map(element => ({
      text: element.querySelector(".message-content")
        ? element.querySelector(".message-content").textContent
        : element.textContent,
      sender: element.classList.contains("user")
        ? "user"
        : "bot"
    }));

  try {
    localStorage.setItem(
      CHAT_STORAGE_KEY,
      JSON.stringify(messages)
    );
  } catch (error) {
    console.error("Could not save chat history:", error);
  }
}

// ==========================================
// LOAD CHAT HISTORY
// ==========================================

function loadChatHistory() {
  const box = $("chatMessages");
  if (!box) return;

  try {
    const messages = JSON.parse(
      localStorage.getItem(CHAT_STORAGE_KEY) || "[]"
    );

    box.innerHTML = "";

    if (!Array.isArray(messages) || messages.length === 0) {
      const welcome = document.createElement("div");
      welcome.className = "message bot";
      welcome.textContent =
        "Hello! I am Eranna AI V15. Ask me engineering, mathematics, science or programming questions.";
      box.appendChild(welcome);
      return;
    }

    messages.forEach(message => {
      if (
        typeof message.text !== "string" ||
        !["user", "bot"].includes(message.sender)
      ) return;

      const element = document.createElement("div");
      element.className = "message " + message.sender;

      const content = document.createElement("span");
      content.className = "message-content";
      content.textContent = message.text;
      content.style.whiteSpace = "pre-wrap";
      content.style.overflowX = "auto";

      element.appendChild(content);
      box.appendChild(element);
    });

    box.scrollTop = box.scrollHeight;

  } catch (error) {
    console.error("Chat history loading failed:", error);
  }
}

// ==========================================
// DISPLAY CHAT MESSAGE
// ==========================================

function addMessage(message, sender) {
  const box = $("chatMessages");
  if (!box) return;

  let cleanMessage = String(message);

  if (sender === "bot") {
    cleanMessage = cleanMessage
      .replace(/^#{1,6}\s*/gm, "")
      .replace(/\*\*(.*?)\*\*/g, "$1")
      .replace(/__(.*?)__/g, "$1")
      .replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, "$1")
      .replace(/(?<!_)_([^_\n]+)_(?!_)/g, "$1")
      .replace(/`{1,3}/g, "")
      .replace(/^\s*[-*+]\s+/gm, "• ");
  }

  const element = document.createElement("div");
  element.className = "message " + sender;

  const content = document.createElement("span");
  content.className = "message-content";
  content.textContent = cleanMessage;
  content.style.whiteSpace = "pre-wrap";
  content.style.overflowX = "auto";

  element.appendChild(content);
  box.appendChild(element);

  box.scrollTop = box.scrollHeight;
  saveChatHistory();
}

// ==========================================
// STATUS MESSAGE
// ==========================================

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

// ==========================================
// VOICE ANSWER
// ==========================================

function speakAnswer(text) {
  if (!("speechSynthesis" in window)) {
    alert("Voice output is not supported in this browser.");
    return;
  }

  window.speechSynthesis.cancel();

  const speech = new SpeechSynthesisUtterance(text);
  speech.lang = "en-IN";
  speech.rate = 0.9;
  speech.pitch = 1;

  window.speechSynthesis.speak(speech);
}

// ==========================================
// SEND QUESTION
// ==========================================

async function sendQuestion() {
  const input = $("question");
  const button = $("askBtn");

  if (!input || !button || isGenerating) return;

  const question = input.value.trim();

  if (!question) {
    alert("Please enter your question.");
    return;
  }

  isGenerating = true;

  // Move question into chat and clear input immediately.
  addMessage(question, "user");
  input.value = "";
  input.dispatchEvent(new Event("input", { bubbles: true }));

  button.disabled = true;
  button.textContent = "Thinking...";

  showStatus("Connecting to Eranna AI...");

  try {
    showStatus("Generating your answer...");

    const answer = await askModel(question);

    showStatus("");

    const botMessage = document.createElement("div");
    botMessage.className = "message bot";

    const answerText = document.createElement("span");
    answerText.className = "message-content";
    answerText.textContent = String(answer)
      .replace(/[#*`_]/g, "")
      .replace(/^\s*[-+]\s+/gm, "• ");

    answerText.style.whiteSpace = "pre-wrap";
    answerText.style.overflowX = "auto";

    const listenButton = document.createElement("button");
    listenButton.type = "button";
    listenButton.textContent = "🔊 Listen";
    listenButton.style.display = "block";
    listenButton.style.marginTop = "10px";

    listenButton.onclick = function () {
      speakAnswer(answer);
    };

    botMessage.appendChild(answerText);
    botMessage.appendChild(listenButton);

    $("chatMessages").appendChild(botMessage);

    $("chatMessages").scrollTop =
      $("chatMessages").scrollHeight;

    saveChatHistory();

  } catch (error) {
    showStatus("");

    addMessage(
      "AI Error: " + (error.message || "Please try again."),
      "bot"
    );

  } finally {
    isGenerating = false;

    button.disabled = false;
    button.textContent = "Ask AI";

    showStatus("");
  }
}

// ==========================================
// LOAD CHAT WHEN WEBSITE OPENS
// ==========================================

loadChatHistory();

// ==========================================
// ASK BUTTON
// ==========================================

const askButton = $("askBtn");

if (askButton) {
  askButton.addEventListener("click", function(event) {
    event.preventDefault();
    sendQuestion();
  });
}

// ==========================================
// ENTER KEY SUPPORT
// ==========================================

const questionInput = $("question");

if (questionInput) {
  questionInput.addEventListener("keydown", event => {
    if (event.key === "Enter" && event.ctrlKey) {
      event.preventDefault();
      sendQuestion();
    }
  });
}

// ==========================================
// CLEAR CHAT
// ==========================================

const clearButton = $("clearBtn");

if (clearButton) {
  clearButton.addEventListener("click", () => {
    const box = $("chatMessages");

    if (box) {
      box.innerHTML = "";

      const welcome = document.createElement("div");
      welcome.className = "message bot";
      welcome.textContent =
        "Hello! I am Eranna AI V15. How can I help you?";

      box.appendChild(welcome);
    }

    localStorage.removeItem(CHAT_STORAGE_KEY);

    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  });
}

// ==========================================
// VOICE INPUT
// ==========================================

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

// ==========================================
// ERANNA AI V15 READY
// ==========================================

console.log("Eranna AI V15 controller loaded successfully.");
