"use strict";

/* ERANNA AI -  STUDENT PARTNER */

const ERANNA_VERSION = "V18";

const MODEL_NAME =
  "onnx-community/SmolLM2-360M-Instruct-ONNX";

const TRANSFORMERS_URL =
  "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2";

const HISTORY_KEY = "eranna_chat_history";

const $ = (id) => document.getElementById(id);

let isGenerating = false;
let localAI = null;
let modelLoadingPromise = null;

/* ENGINEERING SYSTEM INSTRUCTIONS */

const SYSTEM_PROMPT = `
You are Eranna AI, an engineering student partner.

GENERAL:
- Use simple, clear English.
- Explain concepts step by step.
- Give accurate answers.
- Never invent formulas or facts.
- Match the answer length to the question.

ENGINEERING THEORY:
- Start with a definition.
- Explain the working principle.
- Include components and applications.
- Include advantages and disadvantages when relevant.

5-MARK ANSWERS:
- Give a short introduction.
- Include 4 to 5 important points.
- Add examples where useful.
- End with a conclusion.

10-MARK ANSWERS:
- Give a detailed introduction.
- Use clear headings.
- Explain important points.
- Include relevant labelled diagrams.
- Include applications and advantages.

NUMERICAL PROBLEMS:
- List given data.
- Identify what is required.
- Select the correct formula.
- Substitute values step by step.
- Show units and final answer.

PROGRAMMING:
- Give complete beginner-friendly code.
- Explain the logic.
- Show sample input and output.
- Mention common errors.

DIAGRAMS:
- Generate valid SVG diagrams when relevant.
- Include diagrams directly in the answer.
- Use black outlines and white backgrounds.
- Include correct labels, arrows and components.
- Keep all text inside the SVG viewBox.
- Avoid overlapping labels and arrows.
- Use suitable width, height and margins.
- Never invent technical connections.
- Do not force diagrams into unrelated answers.

FORMATTING:
- Use readable plain text.
- Avoid unnecessary Markdown symbols.
- Organize answers clearly.
`;

/* LOAD LOCAL AI MODEL - SINGLE INITIALIZER */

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
          dtype: "q4f16",
          device: "webgpu"
        }
      );
    } catch (gpuError) {
      console.warn(
        "WebGPU unavailable. Trying WASM.",
        gpuError
      );

      return await pipeline(
        "text-generation",
        MODEL_NAME,
        {
          dtype: "q4",
          device: "wasm"
        }
      );
    }
  })();

  try {
    localAI = await modelLoadingPromise;
    return localAI;
  } finally {
    modelLoadingPromise = null;
  }
}
/* CLEAN AI ANSWER */

function cleanAnswer(message) {
  return String(message ?? "")
    .replace(/\r/g, "")
    .replace(/```svg/gi, "")
    .replace(/```/g, "")
    .trim();
}

/* SAVE CHAT HISTORY */

function saveHistory() {
  const box = $("chatMessages");
  if (!box) return;

  try {
    localStorage.setItem(
      HISTORY_KEY,
      box.innerHTML
    );
  } catch (error) {
    console.warn("Could not save chat history:", error);
  }
}

/* LOAD CHAT HISTORY */

function loadHistory() {
  const box = $("chatMessages");
  if (!box) return;

  try {
    const saved = localStorage.getItem(HISTORY_KEY);

    if (saved) {
      box.innerHTML = saved;
    }
  } catch (error) {
    console.warn("Could not load chat history:", error);
  }
}

/* GENERATE AI ANSWER */

async function askModel(question) {
  const generator = await loadLocalAI();

  const prompt =
    `${SYSTEM_PROMPT}\n\nStudent question: ${question}\n\nEranna AI answer:`;

  const result = await generator(prompt, {
    max_new_tokens: 350,
    do_sample: false,
    repetition_penalty: 1.1
  });

  const answer = result?.[0]?.generated_text;

  if (typeof answer !== "string" || !answer.trim()) {
    throw new Error("The local AI returned an empty answer.");
  }

  return cleanAnswer(
    answer.startsWith(prompt)
      ? answer.slice(prompt.length)
      : answer
  );
}
/* DISPLAY CHAT MESSAGE */

function addMessage(message, sender = "ai") {
  const box = $("chatMessages");
  if (!box) return null;

  const bubble = document.createElement("div");
  bubble.className =
    sender === "user" ? "user-message" : "ai-message";

  const content = document.createElement("div");
  content.className = "message-content";

  const text = String(message ?? "");
  const svgPattern = /<svg\b[\s\S]*?<\/svg>/gi;

  let lastIndex = 0;
  let match;

  while ((match = svgPattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      const paragraph = document.createElement("div");
      paragraph.textContent =
        text.slice(lastIndex, match.index);
      content.appendChild(paragraph);
    }

    const diagram = document.createElement("div");
    diagram.className = "diagram-container";

    const parser = new DOMParser();
    const doc = parser.parseFromString(
      match[0],
      "image/svg+xml"
    );

    if (!doc.querySelector("parsererror")) {
      const svg = doc.documentElement;

      const allowedTags = [
        "svg", "g", "rect", "circle", "ellipse",
        "line", "polyline", "polygon", "path",
        "text", "tspan", "defs", "marker"
      ];

      const cleanSvg = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "svg"
      );

      function copySafeNode(source, target) {
        if (!allowedTags.includes(
          source.localName.toLowerCase()
        )) return;

        for (const attr of source.attributes) {
          if (
            ["xmlns", "viewBox", "width", "height",
             "x", "y", "x1", "y1", "x2", "y2",
             "cx", "cy", "r", "rx", "ry",
             "d", "points", "fill", "stroke",
             "stroke-width", "font-size",
             "font-family", "text-anchor",
             "marker-end", "marker-start",
             "transform", "id", "refX", "refY",
             "markerWidth", "markerHeight",
             "orient"].includes(attr.name)
          ) {
            target.setAttribute(attr.name, attr.value);
          }
        }

        for (const child of source.children) {
          const copied = document.createElementNS(
            "http://www.w3.org/2000/svg",
            child.localName
          );

          copySafeNode(child, copied);
          target.appendChild(copied);
        }

        if (source.localName === "text" ||
            source.localName === "tspan") {
          target.textContent = source.textContent;
        }
      }

      copySafeNode(svg, cleanSvg);

      cleanSvg.setAttribute("width", "100%");
      cleanSvg.style.maxWidth = "100%";
      cleanSvg.style.height = "auto";

      diagram.appendChild(cleanSvg);
      content.appendChild(diagram);
    }

    lastIndex = svgPattern.lastIndex;
  }

  if (lastIndex < text.length) {
    const paragraph = document.createElement("div");
    paragraph.textContent = text.slice(lastIndex);
    content.appendChild(paragraph);
  }

  bubble.appendChild(content);
  box.appendChild(bubble);
  box.scrollTop = box.scrollHeight;

  return bubble;
}

/* ASK AI */

async function handleAsk() {
  if (isGenerating) return;

  const input = $("question");
  const button = $("askBtn");

  if (!input || !button) return;

  const question = input.value.trim();

  if (!question) {
    input.focus();
    return;
  }

  isGenerating = true;

  /* CLEAR INPUT IMMEDIATELY */
  input.value = "";

  /* MOVE QUESTION INTO CHAT */
  addMessage(question, "user");
  saveHistory();

  const originalButtonText = button.textContent;
  button.disabled = true;
  button.textContent = "Thinking...";

  const loadingMessage = addMessage(
    "Eranna AI is preparing your answer. The first model download may take time.",
    "ai"
  );

  try {
    const answer = await askModel(question);

    if (loadingMessage) {
      loadingMessage.remove();
    }

    addMessage(answer, "ai");
    saveHistory();

  } catch (error) {
    console.error("Eranna AI error:", error);

    if (loadingMessage) {
      loadingMessage.remove();
    }

    addMessage(
      "Sorry, Eranna AI could not generate an answer.\n\nError: " +
      (error?.message || "Unknown error"),
      "ai"
    );

    saveHistory();

  } finally {
    isGenerating = false;
    button.disabled = false;
    button.textContent = originalButtonText;
    input.value = "";
  }
}
/* CLEAR CHAT */

function clearChat() {
  const box = $("chatMessages");
  if (!box) return;

  if (!confirm("Clear all Eranna AI chat messages?")) {
    return;
  }

  box.innerHTML = "";
  localStorage.removeItem(HISTORY_KEY);
}

/* VOICE INPUT */

function startVoiceInput() {
  const input = $("question");

  if (!input) return;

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

  recognition.onresult = (event) => {
    input.value =
      event.results[0][0].transcript;

    input.focus();
  };

  recognition.onerror = (event) => {
    console.error("Voice input error:", event.error);
  };

  recognition.start();
}

/* VOICE OUTPUT */

function speakAnswer() {
  const box = $("chatMessages");

  if (!box || !window.speechSynthesis) {
    alert("Voice output is not supported.");
    return;
  }

  const messages = box.querySelectorAll(".ai-message");
  const lastMessage = messages[messages.length - 1];

  if (!lastMessage) return;

  const text = lastMessage.innerText.trim();

  if (!text) return;

  window.speechSynthesis.cancel();

  const speech = new SpeechSynthesisUtterance(text);
  speech.lang = "en-IN";
  speech.rate = 1;

  window.speechSynthesis.speak(speech);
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
      if (
        event.key === "Enter" &&
        !event.shiftKey
      ) {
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
    `Eranna AI ${ERANNA_VERSION} initialized successfully.`
  );
}

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    initializeErannaAI,
    { once: true }
  );
} else {
  initializeErannaAI();
}
