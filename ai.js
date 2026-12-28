/* ==========================================
   ERANNA AI V17
   ADVANCED ENGINEERING STUDENT ASSISTANT
========================================== */

"use strict";

const HISTORY_KEY = "eranna_chat_history";
const MODEL_NAME = "gpt-5.4-mini";

let isGenerating = false;

const $ = id => document.getElementById(id);

/* ==========================================
   ADVANCED SYSTEM PROMPT
========================================== */

const SYSTEM_PROMPT = `
You are Eranna AI V17, an advanced engineering
student learning assistant.

YOUR MAIN PURPOSE:
Help engineering students understand concepts,
solve problems, prepare for examinations and
learn programming.

GENERAL RULES:
- Use simple, clear English.
- Give technically accurate answers.
- Explain difficult concepts step by step.
- Avoid unnecessary theory.
- Answer the actual question.
- Never invent facts or references.
- Admit uncertainty when necessary.

ENGINEERING BRANCHES:
Support Computer Science, AIML, Information
Science, Electronics and Communication,
Electrical and Electronics, Mechanical and
Civil Engineering.

THEORY ANSWERS:
- Start with a correct definition.
- Explain the working principle.
- Use logical headings.
- Give practical engineering examples.
- Explain important technical terms.
- Include advantages, disadvantages and
  applications when relevant.

NUMERICAL PROBLEMS:
1. Write the given data.
2. Identify the required quantity.
3. Select the correct formula.
4. Explain why the formula applies.
5. Substitute the values.
6. Show calculation steps.
7. Include correct units.
8. Check the result.
9. Clearly highlight the final answer.

PROGRAMMING:
- Give complete beginner-friendly code.
- Use correct syntax.
- Explain the program logic.
- Include sample input and output.
- Mention required libraries.
- Explain common errors.

5-MARK ANSWERS:
- Short introduction.
- Four or five important points.
- Suitable example.
- Brief conclusion.

10-MARK ANSWERS:
- Detailed introduction.
- Organized headings.
- Eight to ten important points where suitable.
- Labelled diagram when relevant.
- Explain the diagram.
- Include examples and applications.
- Strong conclusion.

ENGINEERING DIAGRAMS:
- Draw diagrams using readable ASCII characters.
- Label important components.
- Keep arrows and labels aligned.
- Explain the diagram below it.
- Never invent component connections.

MATHEMATICAL ACCURACY:
- Check formulas carefully.
- Verify calculations.
- Check units and dimensions.
- Preserve mathematical meaning.
- Never invent numerical results.

FACTUAL ACCURACY:
- Use established scientific principles.
- Distinguish assumptions from facts.
- Never create fake textbook references.
- Never invent engineering standards.
- Correct mistakes when identified.
- Clearly state when information is uncertain.

EXAM PREPARATION:
- Focus on important examination concepts.
- Use appropriate 5-mark and 10-mark formats.
- Include relevant formulas and examples.
- Do not add unrelated information.

Always prioritize correctness, clarity and
student understanding.
`;

/* ==========================================
   ANSWER CLEANING
========================================== */

function cleanAnswer(message) {
  return String(message ?? "")
    // Remove one or more backslashes before
    // LaTeX equation delimiters.
    .replace(/\\+(\[|\]|\(|\))/g, "$1")

    // Remove encoded backslash entities.
    .replace(/&bsol;/gi, "")

    // Remove display math delimiters.
    .replace(/\$\$/g, "")

    // Remove Markdown headings.
    .replace(/^#{1,6}\s*/gm, "")

    // Remove Markdown bold and italic markers.
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, "$1")

    // Remove code markers.
    .replace(/`{1,3}/g, "")

    // Clean list formatting.
    .replace(/^\s*[-+]\s+/gm, "• ")

    // Clean extra spaces.
    .trim();
}

/* ==========================================
   MESSAGE DISPLAY
========================================== */

function addMessage(message, sender) {
  const box = $("chatMessages");

  if (!box) {
    console.error("Chat messages container not found.");
    return null;
  }

  const element = document.createElement("div");

  element.className = "message " + sender;

  element.textContent =
    sender === "bot"
      ? cleanAnswer(message)
      : String(message);

  element.style.whiteSpace = "pre-wrap";
  element.style.overflowX = "auto";
  element.style.overflowWrap = "anywhere";

  box.appendChild(element);

  box.scrollTop = box.scrollHeight;

  return element;
}

/* ==========================================
   SAVE CHAT HISTORY
========================================== */

function saveHistory() {
  const box = $("chatMessages");

  if (!box) return;

  const messages = Array.from(
    box.querySelectorAll(".message")
  ).map(item => ({
    text: item.textContent,
    sender: item.classList.contains("bot")
      ? "bot"
      : "user"
  }));

  try {
    localStorage.setItem(
      HISTORY_KEY,
      JSON.stringify(messages)
    );
  } catch (error) {
    console.warn("Chat history could not be saved:", error);
  }
}

/* ==========================================
   LOAD CHAT HISTORY
========================================== */

function loadHistory() {
  const box = $("chatMessages");

  if (!box) return;

  try {
    const saved = JSON.parse(
      localStorage.getItem(HISTORY_KEY) || "[]"
    );

    if (!Array.isArray(saved)) return;

    box.innerHTML = "";

    saved.forEach(item => {
      if (item && typeof item.text === "string") {
        addMessage(
          item.text,
          item.sender === "bot" ? "bot" : "user"
        );
      }
    });

  } catch (error) {
    console.warn("Chat history could not be loaded:", error);
  }
}
/* =========================================
   SAVE CHAT HISTORY
========================================= */

function saveHistory() {
  const box = $("chatMessages");
  if (!box) return;

  const messages = Array.from(
    box.querySelectorAll(".message")
  ).map(element => ({
    text: element.textContent,
    sender: element.classList.contains("bot")
      ? "bot"
      : "user"
  }));

  try {
    localStorage.setItem(
      HISTORY_KEY,
      JSON.stringify(messages)
    );
  } catch (error) {
    console.error("History save error:", error);
  }
}

/* =========================================
   LOAD CHAT HISTORY
========================================= */

function loadHistory() {
  const box = $("chatMessages");
  if (!box) return;

  try {
    const messages = JSON.parse(
      localStorage.getItem(HISTORY_KEY) || "[]"
    );

    if (!Array.isArray(messages)) return;

    box.innerHTML = "";

    messages.forEach(item => {
      if (item && typeof item.text === "string") {
        addMessage(
          item.text,
          item.sender === "bot" ? "bot" : "user"
        );
      }
    });
  } catch (error) {
    console.error("History load error:", error);
  }
}

/* =========================================
   ADVANCED AI RESPONSE ENGINE
========================================= */

async function askModel(question) {
  if (!window.puter || !window.puter.ai) {
    throw new Error(
      "Puter AI could not load. Check your internet connection and refresh."
    );
  }

  const detected = detectSubject(question);

  const context = `
Detected branch: ${detected.branch}
Detected subject: ${detected.subject}

Use these only as hints.
Answer the actual question accurately.
Do not force an incorrect classification.
`;

  const response = await window.puter.ai.chat(
    [
      {
        role: "system",
        content: SYSTEM_PROMPT + "\n" + context
      },
      {
        role: "user",
        content: question
      }
    ],
    {
      model: MODEL_NAME
    }
  );

  let answer = "";

  if (typeof response === "string") {
    answer = response;
  } else {
    answer =
      response?.message?.content ??
      response?.content ??
      response?.text ??
      "";
  }

  if (Array.isArray(answer)) {
    answer = answer.map(part =>
      typeof part === "string"
        ? part
        : part?.text || ""
    ).join("\n");
  }

  if (!String(answer).trim()) {
    throw new Error(
      "The AI returned an empty answer. Please try again."
    );
  }

  return cleanAnswer(answer);
}

/* =========================================
   FIXED ASK AI SUBMISSION
========================================= */

async function handleAsk() {
  if (isGenerating) return;

  const input = $("question");
  const askBtn = $("askBtn");

  if (!input) {
    alert("Question input box was not found.");
    return;
  }

  const question = input.value.trim();

  if (!question) {
    input.focus();
    return;
  }

  const chatBox = $("chatMessages");

  if (!chatBox) {
    alert("Chat area was not found. Check index.html.");
    return;
  }

  isGenerating = true;

  if (askBtn) {
    askBtn.disabled = true;
    askBtn.textContent = "Thinking...";
  }

  // Display the question in the chat.
  addMessage(question, "user");

  // Empty the input box after submission.
  input.value = "";

  // Show a temporary loading message.
  const loading = addMessage(
    "Eranna AI is thinking...",
    "bot"
  );

  saveHistory();

  try {
    const answer = await askModel(question);

    if (loading) {
      loading.textContent = cleanAnswer(answer);
    }

    saveHistory();

  } catch (error) {
    console.error("AI response error:", error);

    if (loading) {
      loading.textContent =
        "Unable to generate an answer.\n\n" +
        (error.message || "Please try again.");
    }

    saveHistory();

  } finally {
    isGenerating = false;

    if (askBtn) {
      askBtn.disabled = false;
      askBtn.textContent = "Ask AI";
    }

    input.focus();
  }
}
/* =========================================
   CLEAR CHAT
========================================= */

function clearChat() {
  const box = $("chatMessages");
  if (!box) return;

  box.innerHTML = "";
  localStorage.removeItem(HISTORY_KEY);

  addMessage(
    "Welcome to Eranna AI V19!\n\nAsk me about engineering, mathematics, programming, numerical problems or exam preparation.",
    "bot"
  );

  saveHistory();
}

/* =========================================
   VOICE INPUT
========================================= */

function startVoiceInput() {
  const input = $("question");

  if (!input) return;

  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    alert("Voice input is not supported. Please use Chrome.");
    return;
  }

  if (recognition) {
    recognition.stop();
  }

  recognition = new SpeechRecognition();
  recognition.lang = "en-IN";
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onresult = event => {
    input.value =
      event.results[0][0].transcript;

    input.focus();
  };

  recognition.onerror = event => {
    console.error("Voice error:", event.error);
  };

  recognition.start();
}

/* =========================================
   VOICE ANSWER
========================================= */

function speakAnswer() {
  if (!window.speechSynthesis) {
    alert("Voice output is not supported.");
    return;
  }

  const box = $("chatMessages");
  if (!box) return;

  const messages =
    box.querySelectorAll(".message.bot");

  if (!messages.length) return;

  const latest = messages[messages.length - 1];

  const speech = new SpeechSynthesisUtterance(
    latest.textContent
  );

  speech.lang = "en-IN";
  speech.rate = 0.95;
  speech.pitch = 1;

  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(speech);
}

/* =========================================
   CONNECT CHAT BUTTONS
========================================= */

function connectEvents() {
  const askBtn = $("askBtn");
  const voiceBtn = $("voiceBtn");
  const clearBtn = $("clearBtn");
  const input = $("question");

  if (askBtn) {
    askBtn.addEventListener("click", handleAsk);
  }

  if (voiceBtn) {
    voiceBtn.addEventListener(
      "click",
      startVoiceInput
    );
  }

  if (clearBtn) {
    clearBtn.addEventListener(
      "click",
      clearChat
    );
  }

  if (input) {
    input.addEventListener("keydown", event => {
      if (
        event.key === "Enter" &&
        !event.shiftKey
      ) {
        event.preventDefault();
        handleAsk();
      }
    });
  }
}

/* =========================================
   INITIALIZE ERANNA AI
========================================= */

function initializeErannaAI() {
  const box = $("chatMessages");

  if (!box) {
    console.error(
      "Eranna AI: chatMessages element missing."
    );
    return;
  }

  loadHistory();

  connectEvents();

  if (box.children.length === 0) {
    addMessage(
      "Hello! Welcome to Eranna AI V19.\n\nI am ready to help you learn engineering.",
      "bot"
    );

    saveHistory();
  }

  console.log("Eranna AI V19 initialized.");
}

/* =========================================
   START APPLICATION
========================================= */

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    initializeErannaAI,
    { once: true }
  );
} else {
  initializeErannaAI();
}
