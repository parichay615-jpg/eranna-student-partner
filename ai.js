/* ==========================================
   ERANNA AI V40
   PART 1 OF 4 — CORE ENGINE
========================================== */

const ERANNA_VERSION = "40";

const MODEL_ID =
  "onnx-community/SmolLM2-360M-Instruct-ONNX";

const TRANSFORMERS_URL =
  "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2";

let generator = null;
let loadingPromise = null;
let isBusy = false;
let chatContext = [];
let currentHistory = [];

const $ = (id) => document.getElementById(id);

const questionInput = $("question");
const askBtn = $("askBtn");
const chatMessages = $("chatMessages");
const welcomeScreen = $("welcomeScreen");

window.erannaThinkHarder = false;

/* SYSTEM INSTRUCTIONS */

const SYSTEM_PROMPT = `
You are Eranna AI, an engineering student tutor.

ANSWER RULES:
1. Use simple and clear English.
2. Answer the exact question.
3. Explain concepts step by step.
4. Use headings and numbered points.
5. Include examples when useful.
6. Include correct formulas and SI units.
7. Show numerical calculations step by step.
8. Never invent technical facts.
9. Give beginner-friendly programming examples.
10. Finish answers properly.
11. Avoid unnecessary repetition.
12. Never display internal reasoning.

EXAM ANSWERS:
- For 5 marks, give a concise structured answer.
- For 10 marks, provide detailed explanations.
- Include definitions, principles, construction,
  working, equations and applications when relevant.

TRANSFORMER ACCURACY:
- A transformer works on mutual electromagnetic induction.
- The core is generally laminated silicon steel.
- Primary and secondary windings are magnetically coupled.
- Ideal voltage ratio: V1/V2 = N1/N2.
- Ideal current ratio: I1/I2 = N2/N1.
- Ideal power relation: V1I1 = V2I2.

DIAGRAMS:
When useful, include a complete labelled SVG diagram.
Use valid SVG markup and label important components.
`;
/* ==========================================
   PART 2 OF 4 — MODEL + ANSWER ENGINE
========================================== */

function setStatus(message) {
  const status = $("aiStatus");
  if (status) status.textContent = message;
}

function setBusy(busy) {
  isBusy = busy;

  if (askBtn) {
    askBtn.disabled = busy;
    askBtn.textContent = busy ? "..." : "↑";
  }

  if (questionInput) {
    questionInput.disabled = busy;
  }

  setStatus(busy ? "Eranna AI is thinking..." : "Ready");
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

/* LOAD LOCAL AI MODEL */

async function loadAIModel() {
  if (generator) return generator;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    setStatus("Loading AI model...");

    try {
      const transformers = await import(TRANSFORMERS_URL);
      const pipeline = transformers.pipeline;

      try {
        generator = await pipeline(
          "text-generation",
          MODEL_ID,
          {
            device: "webgpu",
            dtype: "q4f16"
          }
        );
      } catch (webgpuError) {
        console.warn("WebGPU unavailable. Trying WASM.", webgpuError);

        generator = await pipeline(
          "text-generation",
          MODEL_ID,
          {
            device: "wasm",
            dtype: "q4"
          }
        );
      }

      setStatus("AI model ready");
      return generator;

    } catch (error) {
      console.error("Model loading failed:", error);
      setStatus("Model failed to load");
      throw error;
    }
  })();

  try {
    return await loadingPromise;
  } finally {
    loadingPromise = null;
  }
}

/* GENERATE ANSWER */

async function generateAIAnswer(question) {
  const model = await loadAIModel();

  const messages = [
    {
      role: "system",
      content: SYSTEM_PROMPT
    },
    {
      role: "user",
      content: question
    }
  ];

  const result = await model(messages, {
    max_new_tokens: window.erannaThinkHarder ? 350 : 220,
    do_sample: false,
    repetition_penalty: 1.08
  });

  let answer = "";

  if (Array.isArray(result) && result[0]) {
    const output = result[0];

    if (output.generated_text) {
      if (Array.isArray(output.generated_text)) {
        const lastMessage =
          output.generated_text[output.generated_text.length - 1];

        answer = lastMessage?.content || "";
      } else {
        answer = output.generated_text;
      }
    }
  }

  if (!answer || !String(answer).trim()) {
    throw new Error("The model returned an empty answer.");
  }

  return String(answer).trim();
}
/* ==========================================
   PART 3 OF 4 — CHAT + ASK BUTTON
========================================== */

function addMessage(role, content) {
  if (!chatMessages) return;

  const message = document.createElement("div");
  message.className = `message ${role}`;

  const text = document.createElement("div");
  text.className = "message-content";

  // Keep model output safe: render as plain text.
  text.textContent = content;

  message.appendChild(text);
  chatMessages.appendChild(message);

  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function showWelcome() {
  if (welcomeScreen) {
    welcomeScreen.style.display = "none";
  }
}

async function handleAsk() {
  if (isBusy || !questionInput) return;

  const question = questionInput.value.trim();
  if (!question) {
    questionInput.focus();
    return;
  }

  // Clear immediately so the question leaves the input box.
  questionInput.value = "";
  questionInput.style.height = "auto";

  showWelcome();
  addMessage("user", question);

  currentHistory.push({
    role: "user",
    content: question
  });

  setBusy(true);

  try {
    const answer = await generateAIAnswer(question);

    addMessage("assistant", answer);

    currentHistory.push({
      role: "assistant",
      content: answer
    });

    chatContext = currentHistory.slice(-8);

  } catch (error) {
    console.error("Eranna AI error:", error);

    addMessage(
      "assistant",
      "Sorry, I couldn't generate an answer. Please check your internet connection and try again. If this continues, reload the page."
    );

  } finally {
    setBusy(false);
    questionInput.focus();
  }
}

/* SEND BUTTON */

if (askBtn) {
  askBtn.addEventListener("click", handleAsk);
}

/* ENTER TO SEND */

if (questionInput) {
  questionInput.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      handleAsk();
    }
  });
}

/* THINK HARDER BUTTON */

const thinkBtn = $("thinkBtn");

if (thinkBtn) {
  thinkBtn.addEventListener("click", () => {
    window.erannaThinkHarder = !window.erannaThinkHarder;

    thinkBtn.classList.toggle(
      "active",
      window.erannaThinkHarder
    );

    thinkBtn.title = window.erannaThinkHarder
      ? "Think harder is ON"
      : "Think harder is OFF";
  });
}
/* ==========================================
   PART 4 OF 4 — TOOLS + INITIALIZATION
========================================== */

/* NEW CHAT */

const newChatBtn = $("newChatBtn");

if (newChatBtn) {
  newChatBtn.addEventListener("click", () => {
    currentHistory = [];
    chatContext = [];

    if (chatMessages) chatMessages.innerHTML = "";

    if (welcomeScreen) {
      welcomeScreen.style.display = "";
    }

    if (questionInput) {
      questionInput.value = "";
      questionInput.focus();
    }
  });
}

/* SUGGESTED QUESTIONS */

document.querySelectorAll("[data-question]").forEach(button => {
  button.addEventListener("click", () => {
    if (!questionInput) return;

    questionInput.value =
      button.getAttribute("data-question") || "";

    handleAsk();
  });
});

/* PAGE NAVIGATION */

document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => {
    const pageId = button.getAttribute("data-page");

    document.querySelectorAll(".page").forEach(page => {
      page.classList.remove("active");
    });

    const target = $(pageId);

    if (target) target.classList.add("active");

    document.querySelectorAll("[data-page]").forEach(item => {
      item.classList.toggle("active", item === button);
    });

    const title = $("currentPageTitle");

    if (title) {
      title.textContent = button.textContent.trim();
    }

    $("mainSidebar")?.classList.remove("open");
  });
});

/* MOBILE SIDEBAR */

$("sidebarToggle")?.addEventListener("click", () => {
  $("mainSidebar")?.classList.toggle("open");
});

/* THEME */

$("themeBtn")?.addEventListener("click", () => {
  document.body.classList.toggle("light-theme");

  localStorage.setItem(
    "eranna_theme",
    document.body.classList.contains("light-theme")
      ? "light"
      : "dark"
  );
});

if (localStorage.getItem("eranna_theme") === "light") {
  document.body.classList.add("light-theme");
}

/* EXAM PREPARATION */

$("generateExamBtn")?.addEventListener("click", async () => {
  const subject = $("examSubject")?.value.trim();
  const topic = $("examTopic")?.value.trim();
  const format = $("examFormat")?.value;

  if (!subject || !topic) {
    alert("Enter the subject and topic first.");
    return;
  }

  const result = $("examResult");
  if (result) result.textContent = "Preparing exam answer...";

  try {
    const answer = await generateAIAnswer(
      `Subject: ${subject}\nTopic: ${topic}\nFormat: ${format}.\nPrepare a clear engineering exam answer.`
    );

    if (result) result.textContent = answer;

  } catch (error) {
    if (result) result.textContent = "Unable to generate the answer. Please try again.";
  }
});

/* CODING ASSISTANT */

$("generateCodeBtn")?.addEventListener("click", async () => {
  const language = $("codingLanguage")?.value;
  const task = $("codingTask")?.value.trim();

  if (!task) {
    alert("Enter your programming task.");
    return;
  }

  const result = $("codingResult");
  if (result) result.textContent = "Writing code...";

  try {
    const answer = await generateAIAnswer(
      `Programming language: ${language}.\nTask: ${task}.\nGive beginner-friendly code and explain it.`
    );

    if (result) result.textContent = answer;

  } catch (error) {
    if (result) result.textContent = "Unable to generate code. Please try again.";
  }
});

/* ENGINEERING CALCULATOR */

$("calculateBtn")?.addEventListener("click", () => {
  const input = $("calcExpression");
  const result = $("calcResult");

  if (!input || !result) return;

  const expression = input.value.trim();

  if (!expression) {
    result.textContent = "Enter a calculation.";
    return;
  }

  if (!/^[0-9+\-*/().%\s]+$/.test(expression)) {
    result.textContent = "Invalid expression.";
    return;
  }

  try {
    const value = Function(
      `"use strict"; return (${expression})`
    )();

    result.textContent = Number.isFinite(value)
      ? String(value)
      : "Invalid calculation.";

  } catch {
    result.textContent = "Invalid calculation.";
  }
});

$("clearCalcBtn")?.addEventListener("click", () => {
  if ($("calcExpression")) $("calcExpression").value = "";
  if ($("calcResult")) $("calcResult").textContent = "";
});

document.querySelectorAll("[data-calc]").forEach(button => {
  button.addEventListener("click", () => {
    const input = $("calcExpression");
    if (input) {
      input.value += button.getAttribute("data-calc");
    }
  });
});

/* INITIAL STATUS */

setStatus("Ready");

console.log("Eranna AI V40 initialized.");
