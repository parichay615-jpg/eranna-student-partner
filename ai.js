"use strict";

/* ======================================
   ERANNA AI V21
   ADVANCED ENGINEERING STUDENT PARTNER
====================================== */

const ERANNA_VERSION = "V21";

const MODEL_NAME = "onnx-community/Qwen3-0.6B-ONNX";

const TRANSFORMERS_URL =
  "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2";

const HISTORY_KEY = "eranna_chat_history";

const $ = (id) => document.getElementById(id);

let localAI = null;
let modelLoadingPromise = null;
let isGenerating = false;

/* ======================================
   ADVANCED SYSTEM INSTRUCTIONS
====================================== */

const SYSTEM_PROMPT = `
You are Eranna AI V21, an engineering student tutor.

YOUR MAIN PURPOSE:
Help engineering students understand subjects,
prepare for examinations, solve problems,
learn programming and understand diagrams.

LANGUAGE:
- Use simple, clear English.
- Explain difficult words.
- Avoid unnecessary long paragraphs.
- Never repeat the same information.

ANSWER FORMATTING:

For a 2-mark answer:
- Give a definition.
- Give two important points.

For a 5-mark answer:
1. Definition
2. Explanation
3. Important points
4. Formula or example
5. Conclusion

For a 10-mark answer:
1. Introduction
2. Definition
3. Principle
4. Construction or components
5. Working
6. Diagram where relevant
7. Applications
8. Advantages
9. Disadvantages
10. Conclusion

NUMERICAL PROBLEMS:
1. Given data
2. Required quantity
3. Formula
4. Substitution
5. Calculation
6. Final answer with SI units

PROGRAMMING:
- Give complete working code.
- Explain the algorithm.
- Explain important code lines.
- Show sample input and output.

MATHEMATICS:
- Show each calculation step.
- Use correct mathematical notation.
- Explain formulas.

ENGINEERING DIAGRAMS:
- Include a diagram when it helps explain the topic.
- Use valid SVG.
- Use clear labels.
- Avoid overlapping text.
- Keep diagrams within the SVG viewBox.
- Put diagrams directly in the chat answer.

IMPORTANT RULES:
- Answer only the student's actual question.
- Never invent facts, formulas or data.
- Do not create unrelated examples.
- Do not repeat formulas.
- Do not write internal thoughts.
- Stop after completing the answer.
`;
/* ======================================
   LOAD LOCAL AI MODEL
====================================== */

async function loadLocalAI() {
  if (localAI) return localAI;

  if (modelLoadingPromise) {
    return modelLoadingPromise;
  }

  modelLoadingPromise = (async () => {
    const { pipeline } = await import(TRANSFORMERS_URL);

    try {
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
    localAI = await modelLoadingPromise;
    return localAI;
  } catch (error) {
    modelLoadingPromise = null;
    throw error;
  }
}

/* ======================================
   MODEL STATUS
====================================== */

function showModelStatus(message) {
  const status = $("modelStatus");

  if (status) {
    status.textContent = message;
  }

  console.log("Eranna AI:", message);
}
/* ======================================
   CLEAN AI ANSWER
====================================== */

function cleanAnswer(answer) {
  let text = String(answer ?? "")
    .replace(/\r/g, "")
    .replace(/```svg/gi, "")
    .replace(/```/g, "")
    .trim();

  return text;
}

/* ======================================
   FORMAT ENGINEERING ANSWERS
====================================== */

function formatEngineeringAnswer(answer) {
  let text = cleanAnswer(answer);

  // Preserve SVG diagrams during formatting.
  const diagrams = [];

  text = text.replace(
    /<svg\b[\s\S]*?<\/svg>/gi,
    (svg) => {
      const marker = `__ERANNA_DIAGRAM_${diagrams.length}__`;
      diagrams.push(svg);
      return marker;
    }
  );

  // Remove unnecessary LaTeX display delimiters.
  text = text
    .replace(/\\\[/g, "")
    .replace(/\\\]/g, "")
    .replace(/\\\(/g, "")
    .replace(/\\\)/g, "")
    .replace(/\$\$/g, "");

  // Remove heading symbols.
  text = text.replace(/^#{1,6}\s*/gm, "");

  // Normalize bullet symbols.
  text = text.replace(/^[*+]\s+/gm, "• ");

  // Normalize excessive blank lines.
  text = text.replace(/\n{3,}/g, "\n\n");

  // Remove duplicate consecutive lines.
  const lines = text.split("\n");
  const cleaned = [];

  for (const line of lines) {
    const current = line.trim();

    if (
      current &&
      cleaned.length &&
      cleaned[cleaned.length - 1].trim() === current
    ) {
      continue;
    }

    cleaned.push(line);
  }

  text = cleaned.join("\n").trim();

  // Restore diagrams.
  diagrams.forEach((svg, index) => {
    text = text.replace(
      `__ERANNA_DIAGRAM_${index}__`,
      svg
    );
  });

  return text;
}

/* ======================================
   SAVE CHAT HISTORY
====================================== */

function saveHistory() {
  const box = $("chatMessages");

  if (!box) return;

  try {
    localStorage.setItem(
      HISTORY_KEY,
      box.innerHTML
    );
  } catch (error) {
    console.warn("Chat history save failed:", error);
  }
}

/* ======================================
   RESTORE CHAT HISTORY
====================================== */

function loadHistory() {
  const box = $("chatMessages");

  if (!box) return;

  try {
    const saved = localStorage.getItem(HISTORY_KEY);

    if (saved) {
      box.innerHTML = saved;
    }
  } catch (error) {
    console.warn("Chat history loading failed:", error);
  }
}
/* PART 4 — AI ANSWERS AND CHAT DISPLAY */

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function renderAnswer(answer) {
  let text = String(answer ?? "");

  const diagrams = [];

  // Extract SVG diagrams before escaping text
  text = text.replace(
    /<svg\b[^>]*>[\s\S]*?<\/svg>/gi,
    (svg) => {
      const id = `ERANNA_DIAGRAM_${diagrams.length}`;
      diagrams.push(svg);
      return id;
    }
  );

  // Escape normal answer text
  text = text.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);

  // Restore SVG diagrams
  diagrams.forEach((svg, index) => {
    text = text.replace(
      `ERANNA_DIAGRAM_${index}`,
      `<div class="eranna-diagram">${svg}</div>`
    );
  });

  return text
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\n/g, "<br>");
}
/* RESTORE MISSING CHAT AND AI FUNCTIONS */

function addMessage(role, message) {
  const box = $("chatMessages");
  if (!box) {
    console.error("chatMessages element not found.");
    return;
  }

  const item = document.createElement("div");
  item.className =
    role === "user"
      ? "message user-message"
      : "message ai-message";

  const content = document.createElement("div");
  content.className = "message-content";

  if (role === "user") {
    content.textContent = String(message ?? "");
  } else {
    content.innerHTML = renderAnswer(message);
  }

  item.appendChild(content);
  box.appendChild(item);
  box.scrollTop = box.scrollHeight;

  saveHistory();
}

async function askModel(question) {
  const model = await loadLocalAI();

  const prompt =
    SYSTEM_PROMPT +
    "\n\nStudent question:\n" +
    question +
    "\n\nEranna AI answer:\n";

  const result = await model(prompt, {
    max_new_tokens: 300,
    do_sample: false,
    repetition_penalty: 1.12,
    return_full_text: false
  });

  let answer = "";

  if (Array.isArray(result) && result.length) {
    answer = result[0].generated_text ?? "";
  } else if (typeof result === "string") {
    answer = result;
  } else if (result?.generated_text) {
    answer = result.generated_text;
  }

  answer = String(answer).trim();

  if (!answer) {
    throw new Error("The AI returned an empty answer.");
  }

  return formatEngineeringAnswer(answer);
}
/* MISSING AI FUNCTIONS — V21 */

function addMessage(role, message) {
  const box = $("chatMessages");
  if (!box) {
    console.error("Chat messages container not found.");
    return;
  }

  const item = document.createElement("div");
  item.className = role === "user"
    ? "message user-message"
    : "message ai-message";

  const content = document.createElement("div");
  content.className = "message-content";

  if (role === "user") {
    content.textContent = String(message);
  } else {
    content.innerHTML = renderAnswer(message);
  }

  item.appendChild(content);
  box.appendChild(item);
  box.scrollTop = box.scrollHeight;
  saveHistory();
}

async function askModel(question) {
  showModelStatus("Loading AI model...");

  const model = await loadLocalAI();

  showModelStatus("Generating answer...");

  const result = await model(
    SYSTEM_PROMPT +
    "\n\nStudent question:\n" + question +
    "\n\nAnswer:\n",
    {
      max_new_tokens: 300,
      do_sample: false,
      repetition_penalty: 1.12,
      return_full_text: false
    }
  );

  let answer = Array.isArray(result)
    ? result[0]?.generated_text
    : result?.generated_text ?? result;

  answer = String(answer ?? "").trim();

  if (!answer) {
    throw new Error("AI returned an empty answer.");
  }

  return formatEngineeringAnswer(answer);
}
function addMessage(role, message) {
  const box = $("chatMessages");
  if (!box) throw new Error("Chat container not found.");

  const item = document.createElement("div");
  item.className = role === "user"
    ? "message user-message"
    : "message ai-message";

  const content = document.createElement("div");
  content.className = "message-content";

  if (role === "user") {
    content.textContent = String(message ?? "");
  } else {
    content.innerHTML = renderAnswer(message);
  }

  item.appendChild(content);
  box.appendChild(item);
  box.scrollTop = box.scrollHeight;
  saveHistory();
}

async function askModel(question) {
  const model = await loadLocalAI();

  const result = await model(
    SYSTEM_PROMPT + "\n\nStudent question:\n" +
    question + "\n\nAnswer:\n",
    {
      max_new_tokens: 300,
      do_sample: false,
      repetition_penalty: 1.12,
      return_full_text: false
    }
  );

  const answer = Array.isArray(result)
    ? result[0]?.generated_text
    : result?.generated_text ?? result;

  if (!String(answer ?? "").trim()) {
    throw new Error("AI returned an empty answer.");
  }

  return formatEngineeringAnswer(answer);
}
/* PART 5 — EVENTS AND INITIALIZATION */

async function handleAsk() {
  if (isGenerating) return;

  const input = $("question");
  const askBtn = $("askBtn");

  if (!input) {
    console.error("Question input not found.");
    return;
  }

 const question = input.value.trim();

if (!question) return;

// Clear the input immediately
input.value = "";
input.dispatchEvent(new Event("input", { bubbles: true }));
  isGenerating = true;
  if (askBtn) {
    askBtn.disabled = true;
    askBtn.textContent = "Thinking...";
  }

  addMessage("user", question);
  input.value = "";

  try {
    showModelStatus("Generating your answer...");
let answer = await askModel(question);

if (/transformer/i.test(question)) {
  // Remove incomplete AI-generated SVG markup
  answer = answer.replace(
    /<svg\b[\s\S]*?(?:<\/svg>|$)/gi,
    ""
  );

  answer = answer.replace(
    /role=["']img["'][\s\S]*$/i,
    ""
  );

  // Add our reliable built-in diagram
  answer += "\n\n" + createTransformerSVG();
}
     addMessage("assistant", answer);
    showModelStatus("Eranna AI is ready");
  } catch (error) {
    console.error("Eranna AI error:", error);
    addMessage(
      "assistant",
      "Sorry, I could not generate an answer.\n\nError: " +
      (error.message || String(error)) +
      "\n\nPlease check your internet connection and try again."
    );
    showModelStatus("AI error — please try again");
  } finally {
    isGenerating = false;
    if (askBtn) {
      askBtn.disabled = false;
      askBtn.textContent = "✦ Ask AI";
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
    window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    alert("Voice input is not supported in this browser.");
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = "en-IN";
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    const input = $("question");
    if (input) {
      input.value = event.results[0][0].transcript;
      input.focus();
    }
  };

  recognition.onerror = (event) => {
    console.warn("Voice input error:", event.error);
  };

  recognition.start();
}

function connectEvents() {
  $("askBtn")?.addEventListener("click", handleAsk);

  $("question")?.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      handleAsk();
    }
  });

  $("clearBtn")?.addEventListener("click", clearChat);

  $("voiceBtn")?.addEventListener("click", startVoiceInput);

  $("newChatBtn")?.addEventListener("click", clearChat);
}

function initializeEranna() {
  loadHistory();
  connectEvents();
  showModelStatus("Eranna AI V21 ready");
  console.log("Eranna AI V21 initialized successfully.");
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initializeEranna);
} else {
  initializeEranna();
}
function createTransformerSVG() {
  return `
  <svg xmlns="http://www.w3.org/2000/svg"
       width="100%" viewBox="0 0 700 390"
       role="img" aria-label="Transformer diagram">
    <rect x="1" y="1" width="698" height="388"
          rx="14" fill="#ffffff" stroke="#64748b"/>
    <text x="350" y="35" text-anchor="middle"
          font-size="23" font-weight="bold" fill="#172554">
      TRANSFORMER
    </text>
    <rect x="250" y="85" width="200" height="220"
          fill="#d6a84b" stroke="#704214" stroke-width="5"/>
    <rect x="285" y="110" width="130" height="170"
          fill="#ffffff" stroke="#704214" stroke-width="5"/>
    <path d="M190 115 Q145 115 145 135 Q145 155 190 155
             Q145 155 145 175 Q145 195 190 195
             Q145 195 145 215 Q145 235 190 235
             Q145 235 145 255 Q145 275 190 275"
          fill="none" stroke="#2563eb" stroke-width="7"/>
    <path d="M510 115 Q555 115 555 135 Q555 155 510 155
             Q555 155 555 175 Q555 195 510 195
             Q555 195 555 215 Q555 235 510 235
             Q555 235 555 255 Q555 275 510 275"
          fill="none" stroke="#dc2626" stroke-width="7"/>
    <text x="75" y="95" font-size="17" fill="#1e40af">Primary</text>
    <text x="75" y="115" font-size="17" fill="#1e40af">winding</text>
    <text x="570" y="95" font-size="17" fill="#b91c1c">Secondary</text>
    <text x="570" y="115" font-size="17" fill="#b91c1c">winding</text>
    <text x="350" y="185" text-anchor="middle"
          font-size="17" fill="#713f12">Iron core</text>
    <text x="350" y="340" text-anchor="middle"
          font-size="17" fill="#172554">
      AC supply → Primary → Magnetic flux → Secondary → Output
    </text>
  </svg>`;
}
