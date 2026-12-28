"use strict";

/* ERANNA AI V17 - ENGINEERING STUDENT PARTNER */

const ERANNA_VERSION = "V17";
const MODEL_NAME = "onnx-community/SmolLM2-360M-Instruct-ONNX";
const TRANSFORMERS_URL =
  "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2";
const HISTORY_KEY = "eranna_chat_history";

const $ = (id) => document.getElementById(id);

let isGenerating = false;
let localAI = null;
let modelLoading = false;

async function loadLocalAI() {
  if (localAI) return localAI;

  if (modelLoading) {
    throw new Error("AI model is already loading. Please wait.");
  }

  modelLoading = true;

  try {
    const { pipeline } = await import(TRANSFORMERS_URL);

    localAI = await pipeline(
      "text-generation",
      MODEL_NAME,
      {
        dtype: "q4f16",
        device: "webgpu"
      }
    );

    return localAI;
  } finally {
    modelLoading = false;
  }
}
const SYSTEM_PROMPT = `
You are Eranna AI V17, an advanced engineering student partner.

GENERAL RULES:
- Answer accurately in simple English.
- Explain concepts step by step.
- Use headings and bullet points when useful.
- Never invent facts, formulas or results.
- Match the answer length to the question.

ENGINEERING THEORY:
- Start with a definition.
- Explain the working principle.
- Include important components and applications.
- Explain advantages and disadvantages when relevant.

5-MARK ANSWERS:
- Give a short introduction.
- Include 4 to 5 explained points.
- Add an example when useful.
- End with a conclusion.

10-MARK ANSWERS:
- Give an introduction.
- Include detailed headings and 8 to 10 points when appropriate.
- Include a relevant labelled diagram.
- Explain the diagram.
- Include applications and advantages.

NUMERICAL PROBLEMS:
- Identify given data and required quantity.
- Select the correct formula.
- Explain why the formula applies.
- Substitute values carefully.
- Show calculation steps and units.
- Clearly state the final answer.

PROGRAMMING:
- Give complete beginner-friendly working code.
- Explain the logic step by step.
- Include sample input and output.
- Mention common errors.

DIAGRAMS:
- Automatically include a diagram when the topic benefits from one.
- Generate actual SVG, not ASCII drawings.
- Put SVG directly in the answer, not inside code fences.
- Use a white background with black outlines and labels.
- Use medium university-exam difficulty.
- Include correct components, labels, arrows and connections.
- Make labels readable on mobile screens.
- Explain important components below the diagram.
- Never invent technical connections.
- Do not force diagrams into unrelated topics.
- Do not use style elements or CSS classes.
- Use direct SVG attributes for stroke, fill, stroke-width and font-size.
- Use valid SVG elements supported by a basic SVG renderer.
DIAGRAM QUALITY AND LAYOUT:
- Every diagram must have a complete title.
- Keep the entire diagram inside its SVG viewBox.
- Never cut off the title, labels, arrows or shapes.
- Maintain sufficient space between components.
- Never allow labels or arrows to overlap.
- Place labels outside the main drawing when possible.
- Use leader lines to connect labels to components.
- Use consistent font sizes and line thickness.
- Keep all text horizontal and readable.
- Use a suitable SVG width and height for the diagram.
- Leave sufficient margins on all four sides.
- Arrange components in a logical engineering layout.
- Use correct symbols and proportions.
- Keep diagrams simple enough to reproduce in university examinations.
- Check label placement before generating the final SVG.
- Do not sacrifice technical accuracy for appearance.
- Keep every label completely inside the SVG viewBox.
- Reserve extra space on the left and right for labels.
- Never place arrows through text.
- Do not let labels touch the SVG boundary.
- Use shorter labels when space is limited.
- Increase the SVG viewBox dimensions when necessary.
- Keep component labels separate from the component shapes.
- Check that no text is clipped at any edge.

FORMATTING:
- Use simple readable text.
- Do not use Markdown heading symbols.
- Do not use unnecessary asterisks.
- Keep answers organized and exam-friendly.
`;

function cleanAnswer(message) {
  return String(message ?? "")
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, "$1")
    .replace(/`{1,3}/g, "")
    .replace(/\\+\[|\\+\]|\+\\+\(|\\+\)/g, "")
    .replace(/^\s*[-+]\s+/gm, "• ")
    .trim();
}

/* CHAT HISTORY */

function saveHistory() {
  const box = $("chatMessages");
  if (!box) return;

  try {
    localStorage.setItem(HISTORY_KEY, box.innerHTML);
  } catch (error) {
    console.error("Could not save chat history:", error);
  }
}

function loadHistory() {
  const box = $("chatMessages");
  if (!box) return;

  try {
    const saved = localStorage.getItem(HISTORY_KEY);
    if (saved) {
      box.innerHTML = saved;
    }
  } catch (error) {
    console.error("Could not load chat history:", error);
  }
}

/* SAFE SVG RENDERER */

function renderSafeSVG(svgText, container) {
  const parsed = new DOMParser().parseFromString(
    svgText,
    "image/svg+xml"
  );

  const source = parsed.documentElement;

  if (
    source.localName.toLowerCase() !== "svg" ||
    parsed.querySelector("parsererror")
  ) {
    throw new Error("Invalid SVG");
  }

  const allowedTags = new Set([
    "svg", "g", "rect", "circle", "ellipse",
    "line", "polyline", "polygon", "path",
    "text", "tspan", "defs", "marker"
  ]);

  const allowedAttrs = new Set([
    "xmlns", "viewBox", "width", "height",
    "x", "y", "x1", "y1", "x2", "y2",
    "cx", "cy", "r", "rx", "ry",
    "d", "points", "fill", "stroke",
    "stroke-width", "stroke-linecap",
    "stroke-linejoin", "transform",
    "font-size", "font-family", "font-weight",
    "text-anchor", "dominant-baseline",
    "opacity", "id", "refX", "refY",
    "markerWidth", "markerHeight", "orient",
    "marker-end", "marker-start"
  ]);

  function copyNode(node) {
    const tag = node.localName.toLowerCase();

    if (!allowedTags.has(tag)) return null;

    const copy = document.createElementNS(
      "http://www.w3.org/2000/svg",
      tag
    );

    Array.from(node.attributes).forEach(attr => {
      if (allowedAttrs.has(attr.name)) {
        copy.setAttribute(attr.name, attr.value);
      }
    });

    node.childNodes.forEach(child => {
      if (child.nodeType === 3) {
        copy.appendChild(
          document.createTextNode(child.textContent)
        );
      } else if (child.nodeType === 1) {
        const safeChild = copyNode(child);
        if (safeChild) copy.appendChild(safeChild);
      }
    });

    return copy;
  }

  const safeSvg = copyNode(source);

  if (!safeSvg) throw new Error("SVG could not be rendered");

  safeSvg.style.display = "block";
  safeSvg.style.width = "100%";
  safeSvg.style.height = "auto";
  safeSvg.style.maxHeight = "520px";

  container.appendChild(safeSvg);
}

/* DISPLAY CHAT MESSAGES */

function addMessage(message, sender) {
  const box = $("chatMessages");
  if (!box) return null;

  const element = document.createElement("div");
  element.className = "message " + sender;

  const content = String(message ?? "");

  if (sender !== "bot") {
    element.textContent = content;
  } else {
    const parts = content.split(
      /(<svg\b[\s\S]*?<\/svg>)/gi
    );

    parts.forEach(part => {
      if (!part.trim()) return;

      if (!/^<svg\b/i.test(part.trim())) {
        const cleaned = cleanAnswer(part);

        if (!cleaned || cleaned.toLowerCase() === "svg") return;

        const text = document.createElement("div");
        text.textContent = cleaned;
        text.style.whiteSpace = "pre-wrap";
        element.appendChild(text);
        return;
      }

      try {
        renderSafeSVG(part.trim(), element);
      } catch (error) {
        const fallback = document.createElement("pre");
        fallback.textContent = part;
        element.appendChild(fallback);
        console.error("SVG rendering error:", error);
      }
    });
  }

  element.style.whiteSpace = "pre-wrap";
  element.style.overflowX = "auto";

  box.appendChild(element);
  box.scrollTop = box.scrollHeight;

  return element;
}
/* CONNECT TO AI MODEL */

async function loadLocalAI() {
  if (localAI) return localAI;

  if (modelLoading) {
    throw new Error("AI model is already loading. Please wait.");
  }

  modelLoading = true;

  try {
    const { pipeline } = await import(TRANSFORMERS_URL);

    try {
      localAI = await pipeline(
        "text-generation",
        MODEL_NAME,
        {
          dtype: "q4f16",
          device: "webgpu"
        }
      );
    } catch (gpuError) {
      console.warn("WebGPU unavailable. Trying WASM.", gpuError);

      localAI = await pipeline(
        "text-generation",
        MODEL_NAME,
        {
          dtype: "q4f16",
          device: "wasm"
        }
      );
    }

    return localAI;
  } finally {
    modelLoading = false;
  }
}
/* ASK AI */

async function handleAsk() {
  const input = $("question");
  const button = $("askBtn");

  if (!input || !button) return;
  if (isGenerating) return;

  const question = input.value.trim();

  if (!question) {
    input.focus();
    return;
  }

  // Move question into chat immediately.
  input.value = "";
  addMessage(question, "user");
  saveHistory();

  isGenerating = true;
  button.disabled = true;
  button.textContent = "Thinking...";

  const loadingMessage = addMessage(
    "Eranna AI is thinking...",
    "bot"
  );

  try {
    const answer = await askModel(question);

    if (loadingMessage) {
      loadingMessage.remove();
    }

    addMessage(answer, "bot");
    saveHistory();

  } catch (error) {
    if (loadingMessage) {
      loadingMessage.textContent =
        "Sorry, I could not generate an answer.\n" +
        (error.message || "Please try again.");
    }

    saveHistory();
    console.error("Eranna AI error:", error);

  } finally {
    isGenerating = false;
    button.disabled = false;
    button.textContent = "✦ Ask AI";
    input.focus();
  }
}
/* CLEAR CHAT */

function clearChat() {
  const box = $("chatMessages");
  if (!box) return;

  if (isGenerating) {
    alert("Please wait until Eranna AI finishes answering.");
    return;
  }

  box.innerHTML = "";
  localStorage.removeItem(HISTORY_KEY);
}

/* VOICE INPUT */

function startVoiceInput() {
  const input = $("question");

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
  recognition.continuous = false;

  recognition.onresult = (event) => {
    const transcript =
      event.results[0][0].transcript;

    input.value = transcript;
    input.focus();
  };

  recognition.onerror = () => {
    alert("Voice input failed. Please try again.");
  };

  recognition.start();
}

/* LISTEN TO LAST ANSWER */

function speakAnswer() {
  const box = $("chatMessages");

  if (!box || !window.speechSynthesis) {
    alert("Voice output is not supported.");
    return;
  }

  const messages = box.querySelectorAll(".bot");

  if (!messages.length) {
    alert("No AI answer is available to read.");
    return;
  }

  const lastAnswer =
    messages[messages.length - 1].textContent;

  speechSynthesis.cancel();

  const speech =
    new SpeechSynthesisUtterance(lastAnswer);

  speech.lang = "en-IN";
  speech.rate = 0.95;

  speechSynthesis.speak(speech);
}
/* CONNECT BUTTONS */

function connectEvents() {
  const askBtn = $("askBtn");
  const voiceBtn = $("voiceBtn");
  const clearBtn = $("clearBtn");
  const input = $("question");

  if (askBtn && !askBtn.dataset.connected) {
    askBtn.addEventListener("click", handleAsk);
    askBtn.dataset.connected = "true";
  }

  if (voiceBtn && !voiceBtn.dataset.connected) {
    voiceBtn.addEventListener("click", startVoiceInput);
    voiceBtn.dataset.connected = "true";
  }

  if (clearBtn && !clearBtn.dataset.connected) {
    clearBtn.addEventListener("click", clearChat);
    clearBtn.dataset.connected = "true";
  }

  if (input && !input.dataset.connected) {
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        handleAsk();
      }
    });

    input.dataset.connected = "true";
  }
}

/* INITIALIZE ERANNA AI */

function initializeErannaAI() {
  loadHistory();
  connectEvents();

  console.log(
    "Eranna AI " + ERANNA_VERSION + " initialized successfully."
  );
}

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    initializeErannaAI
  );
} else {
  initializeErannaAI();
}
