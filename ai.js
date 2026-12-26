// ==========================================
// ERANNA AI V11 - ADVANCED ENGINEERING AI
// ==========================================

const $ = id => document.getElementById(id);

const CHAT_STORAGE_KEY = "eranna_v11_chat_history";

let isGenerating = false;

// ==========================================
// PUTER AI CONNECTION
// ==========================================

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
  "Use simple English suitable for first-year engineering students. " +
  "Explain every concept in simple English. Start with a clear definition, explain the working step by step, include a practical engineering example, and highlight important points for exams. Avoid unnecessary theory and use easy-to-understand language. " +
 "For 5-mark answers, provide a short introduction, 4–5 important points with clear explanations, a suitable example or diagram description when relevant, and a brief conclusion. Keep the answer focused and exam-ready. " +
 "For 10-mark engineering answers, include a clear introduction, well-organized headings, detailed explanations, and 8–10 important points where appropriate. Include a labelled diagram whenever the topic has a meaningful diagram. Draw the diagram using clear text characters (ASCII) with labels, arrows and component names. Explain the diagram below it. Also include practical examples, advantages, applications and a strong conclusion where relevant. Never skip a useful engineering diagram. Keep the answer accurate and exam-ready. " +
  "For every numerical problem, identify Given data and Required quantity. Select the correct formula and explain why it applies. Substitute values carefully, show each calculation step without skipping arithmetic, preserve units throughout, check the result for reasonableness, and clearly state the final answer with SI units. If data is missing, ask for it instead of assuming. " +
 "For programming questions, provide complete working code suitable for beginners. Explain the logic step by step, describe important lines, mention required libraries, show sample input and output, and explain common errors. Prefer simple and efficient solutions. " +
  "For comparisons use tables. " +
  "For definitions give concise and accurate explanations. " +
  "Do not repeat information unnecessarily. " +
"Never invent facts, formulas, references or numerical results. If information is uncertain, clearly say so. Verify calculations step by step, check formula units, distinguish assumptions from known data, and never present guesses as facts. " +
  "If information is uncertain, clearly say so. " +
  "Match the length and detail of the answer to the question. " +
  "Respond in plain text only. Never use Markdown formatting. " +
  "Do not use #, *, **, backticks, or Markdown bullet symbols. " +
  "Use simple headings and numbered paragraphs instead."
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
// CHAT HISTORY - SAVE
// ==========================================

function saveChatHistory() {
  const box = $("chatMessages");

  if (!box) return;

  const messages = Array.from(
    box.querySelectorAll(".message")
  )
    .filter(element => element.id !== "aiStatus")
    .map(element => ({
      text: element.textContent,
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
// CHAT HISTORY - LOAD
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
        "Hello! I am Eranna AI V11. Ask me engineering, mathematics, science or programming questions.";

      box.appendChild(welcome);
      return;
    }

    messages.forEach(message => {
      if (
        typeof message.text !== "string" ||
        !["user", "bot"].includes(message.sender)
      ) {
        return;
      }

      const element = document.createElement("div");

      element.className = "message " + message.sender;
      element.textContent = message.text;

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
 element.textContent = cleanMessage;
element.style.whiteSpace = "pre-wrap";
element.style.overflowX = "auto";

  box.appendChild(element);
  box.scrollTop = box.scrollHeight;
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
// SEND QUESTION
// ==========================================
function speakAnswer(text) {
  if (!("speechSynthesis" in window)) {
    return;
  }

  window.speechSynthesis.cancel();

  const speech = new SpeechSynthesisUtterance(text);
  speech.lang = "en-IN";
  speech.rate = 0.9;
  speech.pitch = 1;

  window.speechSynthesis.speak(speech);
}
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

  input.value = "";

  addMessage(question, "user");

  button.disabled = true;
  button.textContent = "Thinking...";

  showStatus("Connecting to Eranna AI...");

  try {
    showStatus("Generating your answer...");

  const answer = (await askModel(question)).replace(/[*#]/g, "");

    showStatus("");

   const botMessage = document.createElement("div");
botMessage.className = "message bot";

const answerText = document.createElement("span");
answerText.textContent = String(answer)
  .replace(/[#*`_]/g, "")
  .replace(/^\s*[-+]\s+/gm, "• ");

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
$("chatMessages").scrollTop = $("chatMessages").scrollHeight;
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
// LOAD OLD CHAT WHEN WEBSITE OPENS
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
      welcome.textContent = "Hello! I am Eranna AI V11. How can I help you?";

      box.appendChild(welcome);
    }

    localStorage.removeItem(CHAT_STORAGE_KEY);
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
// ERANNA AI V11 READY
// ==========================================

console.log("Eranna AI V11 controller loaded successfully.");
