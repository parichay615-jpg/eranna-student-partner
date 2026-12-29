"use strict";

/* =====================================
   ERANNA AI V22
   CLEAN ENGINEERING AI EDITION
===================================== */

const ERANNA_VERSION = "V22";

const MODEL_NAME =
  "onnx-community/Qwen3-0.6B-ONNX";

const TRANSFORMERS_URL =
  "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2";

const HISTORY_KEY = "eranna_chat_history";

const $ = (id) => document.getElementById(id);

let erannaModel = null;
let erannaLoading = null;
let erannaGenerating = false;

const SYSTEM_PROMPT = `
You are Eranna AI, an engineering student learning assistant.

YOUR PURPOSE:
Help engineering students understand subjects and prepare for exams.

WRITING STYLE:
- Use simple and clear English.
- Explain difficult concepts step by step.
- Avoid unnecessary long introductions.
- Use headings and numbered points.
- Do not repeat the same information.
- Answer the actual question.

EXAM ANSWERS:
For 2-mark questions, give a short direct answer.
For 5-mark questions, give a definition and important points.
For 10-mark questions, give a detailed structured answer.

NUMERICAL PROBLEMS:
1. Given data
2. Required quantity
3. Formula
4. Substitution
5. Calculation
6. Final answer with units

PROGRAMMING:
- Explain the logic.
- Give beginner-friendly code.
- Explain important code lines.
- Show sample output when useful.

MATHEMATICS:
- Show each calculation step.
- Explain the formula.
- Clearly identify the final answer.

ENGINEERING DIAGRAMS:
- Include a simple labelled SVG diagram when relevant.
- Use valid SVG markup.
- Keep labels readable and inside the SVG viewBox.
- Do not output incomplete SVG.
- Never claim a diagram is included if it is not.

IMPORTANT:
- Never invent facts, formulas or results.
- If information is uncertain, say so.
- Keep the answer relevant to the student's question.
`;
/* =====================================
   PART 2 — LOCAL AI MODEL LOADER
===================================== */

async function loadErannaModel() {
  if (erannaModel) return erannaModel;

  if (erannaLoading) return erannaLoading;

  erannaLoading = (async () => {
    showStatus("Downloading AI model...");

    const { pipeline, env } = await import(TRANSFORMERS_URL);

    env.allowLocalModels = false;
    env.useBrowserCache = true;

    try {
      showStatus("Starting AI model...");
      console.log("Eranna AI: Attempting WebGPU...");

      return await pipeline(
        "text-generation",
        MODEL_NAME,
        {
          device: "webgpu",
          dtype: "q4f16"
        }
      );

    } catch (gpuError) {
      console.warn("WebGPU unavailable:", gpuError);

      showStatus("Starting compatibility mode...");
      console.log("Eranna AI: Using WASM CPU mode.");

      return await pipeline(
        "text-generation",
        MODEL_NAME,
        {
          device: "wasm",
          dtype: "q4"
        }
      );
    }
  })();

  try {
    erannaModel = await erannaLoading;
    showStatus("Eranna AI is ready");
    return erannaModel;

  } catch (error) {
    erannaLoading = null;
    showStatus("AI model failed to load");
    throw error;
  }
}

function showStatus(message) {
  const status = $("modelStatus");

  if (status) {
    status.textContent = message;
  }

  console.log("Eranna AI:", message);
}
/* =====================================
   PART 3 — ANSWER FORMATTING
===================================== */

function cleanAnswer(answer) {
  return String(answer ?? "")
    .replace(/\r/g, "")
    .replace(/```svg/gi, "")
    .replace(/```/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function formatAnswer(answer) {
  let text = cleanAnswer(answer);

  const diagrams = [];

  text = text.replace(
    /<svg\b[^>]*>[\s\S]*?<\/svg>/gi,
    (svg) => {
      const marker = `ERANNA_DIAGRAM_${diagrams.length}`;
      diagrams.push(svg);
      return marker;
    }
  );

  text = text
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/^\s*[-*]\s+/gm, "• ")
    .replace(/\$\$/g, "")
    .replace(/\\\[/g, "")
    .replace(/\\\]/g, "")
    .replace(/\n{3,}/g, "\n\n");

  diagrams.forEach((svg, index) => {
    text = text.replace(
      `ERANNA_DIAGRAM_${index}`,
      svg
    );
  });

  return text;
}

function escapeHTML(text) {
  return String(text ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

/* =====================================
   CHAT HISTORY
===================================== */

function saveChatHistory() {
  const box = $("chatMessages");
  if (!box) return;

  try {
    localStorage.setItem(
      HISTORY_KEY,
      box.innerHTML
    );
  } catch (error) {
    console.warn("History save failed:", error);
  }
}

function loadChatHistory() {
  const box = $("chatMessages");
  if (!box) return;

  try {
    const saved = localStorage.getItem(HISTORY_KEY);

    if (saved) {
      box.innerHTML = saved;
    }
  } catch (error) {
    console.warn("History loading failed:", error);
  }
}
/* =====================================
   PART 4 — AI ANSWERS AND CHAT DISPLAY
===================================== */

function addMessage(role, message) {
  const box = $("chatMessages");

  if (!box) {
    throw new Error("Chat message container not found.");
  }

  const item = document.createElement("div");

  item.className =
    role === "user"
      ? "message user-message"
      : "message ai-message";

  const content = document.createElement("div");
  content.className = "message-content";

  if (role === "user") {
    content.textContent = String(message);
  } else {
    const text = formatAnswer(message);
    const diagrams = [];

    let safeText = text.replace(
      /<svg\b[^>]*>[\s\S]*?<\/svg>/gi,
      (svg) => {
        const marker = `ERANNA_SVG_${diagrams.length}`;
        diagrams.push(svg);
        return marker;
      }
    );

    safeText = escapeHTML(safeText);

    diagrams.forEach((svg, index) => {
      safeText = safeText.replace(
        `ERANNA_SVG_${index}`,
        `<div class="eranna-diagram">${svg}</div>`
      );
    });

    content.innerHTML = safeText
      .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
      .replace(/\n/g, "<br>");
  }

  item.appendChild(content);
  box.appendChild(item);

  box.scrollTop = box.scrollHeight;

  saveChatHistory();
}

/* =====================================
   ASK LOCAL AI MODEL
===================================== */

async function askEranna(question) {
  const model = await loadErannaModel();

  showStatus("Thinking...");

  const result = await model(
    SYSTEM_PROMPT +
    "\n\nStudent question:\n" +
    question +
    "\n\nEranna AI answer:\n",
    {
      max_new_tokens: 180,
      do_sample: false,
      repetition_penalty: 1.08,
      return_full_text: false
    }
  );

  let answer = "";

  if (Array.isArray(result)) {
    answer = result[0]?.generated_text ?? "";
  } else if (typeof result === "string") {
    answer = result;
  } else {
    answer = result?.generated_text ?? "";
  }

  answer = String(answer).trim();

  if (!answer) {
    throw new Error("The AI returned an empty answer.");
  }

  return answer;
}

/* =====================================
   BUILT-IN TRANSFORMER DIAGRAM
===================================== */

function createTransformerSVG() {
  return `
  <svg xmlns="http://www.w3.org/2000/svg"
       viewBox="0 0 700 400"
       width="100%"
       role="img"
       aria-label="Transformer diagram">

    <rect width="700" height="400"
          fill="#ffffff" rx="12"/>

    <text x="350" y="35"
          text-anchor="middle"
          font-size="24"
          font-weight="bold"
          fill="#172554">
      TRANSFORMER
    </text>

    <rect x="255" y="85" width="190" height="225"
          fill="#d6a84b" stroke="#704214"
          stroke-width="5"/>

    <rect x="290" y="115" width="120" height="165"
          fill="white" stroke="#704214"
          stroke-width="5"/>

    <path d="M190 115 Q140 115 140 135
             Q140 155 190 155
             Q140 155 140 175
             Q140 195 190 195
             Q140 195 140 215
             Q140 235 190 235
             Q140 235 140 255
             Q140 275 190 275"
          fill="none" stroke="#2563eb"
          stroke-width="7"/>

    <path d="M510 115 Q560 115 560 135
             Q560 155 510 155
             Q560 155 560 175
             Q560 195 510 195
             Q560 195 560 215
             Q560 235 510 235
             Q560 235 560 255
             Q560 275 510 275"
          fill="none" stroke="#dc2626"
          stroke-width="7"/>

    <text x="55" y="100" font-size="18"
          fill="#1e40af">Primary</text>

    <text x="55" y="125" font-size="18"
          fill="#1e40af">winding</text>

    <text x="570" y="100" font-size="18"
          fill="#b91c1c">Secondary</text>

    <text x="570" y="125" font-size="18"
          fill="#b91c1c">winding</text>

    <text x="350" y="195"
          text-anchor="middle"
          font-size="18"
          fill="#713f12">Iron core</text>

    <text x="350" y="350"
          text-anchor="middle"
          font-size="17"
          fill="#172554">
      AC Supply → Primary → Magnetic Flux → Secondary
    </text>
  </svg>`;
}
/* =====================================
   PART 5 — EVENTS AND INITIALIZATION
===================================== */

async function handleAsk() {
  if (erannaGenerating) return;

  const input = $("question");
  const button = $("askBtn");

  if (!input) {
    alert("Question input not found.");
    return;
  }

  const question = input.value.trim();

  if (!question) {
    input.focus();
    return;
  }

  // Clear input immediately
  input.value = "";

  erannaGenerating = true;

  if (button) {
    button.disabled = true;
    button.textContent = "Thinking...";
  }

  addMessage("user", question);

  try {
    const answer = await askEranna(question);

    addMessage("assistant", answer);

    // Add a reliable built-in transformer diagram
    if (/transformer/i.test(question)) {
      addMessage("assistant", createTransformerSVG());
    }

    showStatus("Eranna AI is ready");

  } catch (error) {
    console.error("Eranna AI error:", error);

    addMessage(
      "assistant",
      "Sorry, I couldn't generate an answer.\n\n" +
      "Error: " + (error.message || String(error))
    );

    showStatus("AI error");
  } finally {
    erannaGenerating = false;

    if (button) {
      button.disabled = false;
      button.textContent = "✦ Ask AI";
    }
  }
}

function clearChat() {
  const box = $("chatMessages");

  if (box) box.innerHTML = "";

  localStorage.removeItem(HISTORY_KEY);
}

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

  recognition.onresult = (event) => {
    const input = $("question");

    if (input) {
      input.value = event.results[0][0].transcript;
    }
  };

  recognition.start();
}

function initializeEranna() {
  loadChatHistory();

  $("askBtn")?.addEventListener("click", handleAsk);

  $("question")?.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      handleAsk();
    }
  });

  $("clearBtn")?.addEventListener("click", clearChat);

  $("newChatBtn")?.addEventListener("click", clearChat);

  $("voiceBtn")?.addEventListener("click", startVoiceInput);

  showStatus("Eranna AI V22 ready");

  console.log("Eranna AI V22 initialized.");
}

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    initializeEranna
  );
} else {
  initializeEranna();
}
