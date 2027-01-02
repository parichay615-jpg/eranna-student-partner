/* ==========================================
   ERANNA AI V38 — ENGINE CORE
   PART 1 OF 5
========================================== */

const VERSION = "38";
const MODEL_ID = "onnx-community/Qwen2.5-0.5B-Instruct";
const TRANSFORMERS_URL =
  "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2";

let generator = null;
let loadingPromise = null;
let isBusy = false;
let thinkHarder = false;
let chatContext = [];
let savedNotes = [];
let selectedFiles = [];
let pdfContent = "";

const $ = id => document.getElementById(id);

const questionInput = $("question");
const askBtn = $("askBtn");
const chatMessages = $("chatMessages");
const welcomeScreen = $("welcomeScreen");

const SYSTEM_PROMPT = `
You are Eranna AI V38, a helpful engineering student tutor.

Your job:
- Answer accurately and clearly.
- Use simple English suitable for first-year engineering students.
- Explain difficult topics step by step.
- Give definitions, principles, formulas and examples.
- Show SI units in calculations.
- Explain every calculation step.
- For exam questions, organize answers into headings.
- For programming, provide working beginner-friendly code.
- Never invent facts, formulas or references.
- If uncertain, say so honestly.
- Keep answers focused on the question.
- Do not claim to create a diagram unless you provide its diagram code or a clear description.
`;

function showStatus(message) {
  const status = $("aiStatus");
  if (status) status.textContent = message;
  console.log("[Eranna AI V38]", message);
}

function setBusy(value) {
  isBusy = value;

  if (askBtn) {
    askBtn.disabled = value;
    askBtn.textContent = value ? "…" : "↑";
  }

  if (questionInput) {
    questionInput.disabled = value;
  }
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function formatAnswer(text) {
  let output = escapeHTML(text);

  output = output.replace(
    /```([\s\S]*?)```/g,
    (_, code) => `<pre><code>${code.trim()}</code></pre>`
  );

  output = output.replace(
    /^### (.*)$/gm,
    "<h3>$1</h3>"
  );

  output = output.replace(
    /^## (.*)$/gm,
    "<h2>$1</h2>"
  );

  output = output.replace(
    /^# (.*)$/gm,
    "<h1>$1</h1>"
  );

  output = output.replace(
    /\*\*(.*?)\*\*/g,
    "<strong>$1</strong>"
  );

  output = output.replace(
    /\n/g,
    "<br>"
  );

  return output;
}

function addMessage(role, content) {
  if (!chatMessages) return;

  if (welcomeScreen) {
    welcomeScreen.style.display = "none";
  }

  const message = document.createElement("div");
  message.className = `message ${role}`;

  const avatar = document.createElement("div");
  avatar.className = "message-avatar";
  avatar.textContent = role === "user" ? "Y" : "✦";

  const body = document.createElement("div");
  body.className = "message-content";

  body.innerHTML = role === "assistant"
    ? formatAnswer(content)
    : escapeHTML(content);

  message.appendChild(avatar);
  message.appendChild(body);

  chatMessages.appendChild(message);

  window.scrollTo({
    top: document.body.scrollHeight,
    behavior: "smooth"
  });

  return message;
}

function saveChatHistory() {
  try {
    const history = JSON.parse(
      localStorage.getItem("eranna_v38_history") || "[]"
    );

    history.push({
      role: "assistant",
      content: chatContext.at(-1)?.content || "",
      time: Date.now()
    });

    localStorage.setItem(
      "eranna_v38_history",
      JSON.stringify(history.slice(-60))
    );
  } catch (error) {
    console.warn("Could not save chat history:", error);
  }
}

function showError(message) {
  showStatus("AI needs attention");
  addMessage("assistant", "⚠️ " + message);
}
/* ==========================================
   PART 2 — QWEN MODEL LOADER
========================================== */

async function loadModel() {
  if (generator) return generator;

  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    try {
      showStatus("Preparing AI engine...");

      const { pipeline, env } = await import(TRANSFORMERS_URL);

      // Use browser cache for subsequent visits.
      env.allowLocalModels = false;
      env.useBrowserCache = true;

      // Keep WASM resource usage controlled on phones.
      if (env.backends?.onnx?.wasm) {
        env.backends.onnx.wasm.numThreads = 1;
        env.backends.onnx.wasm.proxy = true;
      }

      const progress = info => {
        if (info.status === "progress" && info.progress != null) {
          const percent = Math.round(info.progress);
          showStatus(`Downloading AI model: ${percent}%`);
        } else if (info.status === "done") {
          showStatus("Model file ready...");
        } else if (info.status === "initiate") {
          showStatus("Loading AI model...");
        }
      };

      // Try WebGPU first when available.
      if (navigator.gpu) {
        try {
          showStatus("Starting AI with WebGPU...");

          generator = await pipeline(
            "text-generation",
            MODEL_ID,
            {
              device: "webgpu",
              dtype: "q4f16",
              progress_callback: progress
            }
          );

          showStatus("AI ready · WebGPU acceleration");
          return generator;

        } catch (gpuError) {
          console.warn("WebGPU unavailable. Trying WASM.", gpuError);
          generator = null;
          showStatus("Switching to compatibility mode...");
        }
      }

      // Compatibility fallback for browsers without WebGPU.
      showStatus("Loading AI with WASM...");

      generator = await pipeline(
        "text-generation",
        MODEL_ID,
        {
          device: "wasm",
          dtype: "q4",
          progress_callback: progress
        }
      );

      showStatus("AI ready · WASM mode");
      return generator;

    } catch (error) {
      generator = null;
      console.error("Eranna model loading failed:", error);

      showStatus("AI model failed to load");

      throw new Error(
        "Unable to load the Qwen AI model. Check your internet connection, refresh the page and try again. Details: " +
        (error.message || "Unknown model loading error")
      );

    } finally {
      loadingPromise = null;
    }
  })();

  return loadingPromise;
}
/* ==========================================
   PART 3 — INTELLIGENT ANSWER GENERATION
========================================== */

function buildPrompt(question) {
  const diagramInstructions = `
DIAGRAM REQUIREMENTS:
- Include a diagram when the question involves a physical system,
  circuit, machine, process, structure or mathematical graph.
- Prefer a simple, clearly labelled SVG diagram.
- For SVG diagrams, output a fenced code block beginning with
  svg, containing valid SVG markup.
- Use a white diagram background and dark readable labels.
- Use simple shapes, arrows and labels.
- Do not create a diagram when it is unnecessary.
- Never claim a diagram is included if you did not provide one.
`;

  const recentMessages = chatContext
    .slice(-6)
    .map(item => ({
      role: item.role,
      content: item.content
    }));

  return [
    {
      role: "system",
      content: SYSTEM_PROMPT + diagramInstructions
    },
    ...recentMessages,
    {
      role: "user",
      content: question
    }
  ];
}

function extractGeneratedText(result) {
  let answer = result?.[0]?.generated_text;

  if (Array.isArray(answer)) {
    const lastMessage = answer[answer.length - 1];
    answer = lastMessage?.content || "";
  }

  if (typeof answer !== "string") {
    answer = String(answer || "");
  }

  return answer.trim();
}

async function generateAnswer(userQuestion) {
  const question = String(userQuestion || "").trim();

  if (!question) {
    throw new Error("Please enter a question first.");
  }

  showStatus("Preparing your answer...");

  const model = await loadModel();

  showStatus("Eranna AI is thinking...");

  const messages = buildPrompt(question);

  const result = await model(messages, {
    max_new_tokens: thinkHarder ? 384 : 256,
    do_sample: false,
    repetition_penalty: 1.08
  });

  const answer = extractGeneratedText(result);

  if (!answer) {
    throw new Error("The AI returned an empty answer. Please try again.");
  }

  showStatus("Answer generated successfully");

  return answer;
}
/* ==========================================
   PART 4 — CHAT SYSTEM + SAFE SVG DIAGRAMS
========================================== */

// Build the prompt without repeating the latest question.
function buildPrompt(question) {
  const diagramInstructions = `
DIAGRAM REQUIREMENTS:
- Include diagrams when useful for circuits, machines,
  structures, physical systems and processes.
- Use fenced SVG code blocks for diagrams.
- Label important parts clearly.
- Do not invent diagram details.
- Do not include a diagram when it is unnecessary.
`;

  const previous = [...chatContext];

  // Prevent the current question from appearing twice.
  const last = previous[previous.length - 1];

  if (
    last &&
    last.role === "user" &&
    last.content === question
  ) {
    previous.pop();
  }

  return [
    {
      role: "system",
      content: SYSTEM_PROMPT + diagramInstructions
    },
    ...previous.slice(-6),
    {
      role: "user",
      content: question
    }
  ];
}


// Allow only safe SVG elements and attributes.
function sanitizeSVG(source) {
  const allowedTags = new Set([
    "svg", "g", "rect", "circle", "ellipse",
    "line", "polyline", "polygon", "path",
    "text", "tspan", "title", "defs", "marker"
  ]);

  const allowedAttributes = new Set([
    "viewBox", "width", "height",
    "x", "y", "x1", "y1", "x2", "y2",
    "cx", "cy", "r", "rx", "ry",
    "d", "points", "fill", "stroke",
    "stroke-width", "font-size", "font-family",
    "text-anchor", "marker-end", "marker-start",
    "transform", "opacity", "id", "class",
    "refX", "refY", "orient", "markerWidth",
    "markerHeight"
  ]);

  try {
    const parsed = new DOMParser().parseFromString(
      source,
      "image/svg+xml"
    );

    const original = parsed.documentElement;

    if (
      original.localName !== "svg" ||
      parsed.querySelector("parsererror")
    ) {
      return "";
    }

    const cleanDocument = document.implementation
      .createDocument("http://www.w3.org/2000/svg", "svg");

    const svgNS = "http://www.w3.org/2000/svg";

    function cleanNode(node, parent) {
      if (node.nodeType === Node.TEXT_NODE) {
        parent.appendChild(
          cleanDocument.createTextNode(node.nodeValue || "")
        );
        return;
      }

      if (node.nodeType !== Node.ELEMENT_NODE) return;

      const tag = node.localName;

      if (!allowedTags.has(tag)) return;

      const cleanElement = cleanDocument.createElementNS(
        svgNS,
        tag
      );

      for (const attribute of Array.from(node.attributes)) {
        const name = attribute.name;
        const value = attribute.value;

        if (!allowedAttributes.has(name)) continue;

        // Reject URLs and potentially dangerous values.
        if (/url\s*\(|javascript:|data:|https?:/i.test(value)) {
          continue;
        }

        cleanElement.setAttribute(name, value);
      }

      parent.appendChild(cleanElement);

      for (const child of Array.from(node.childNodes)) {
        cleanNode(child, cleanElement);
      }
    }

    cleanNode(original, cleanDocument.documentElement);

    const cleanSVG = cleanDocument.documentElement;

    if (!cleanSVG.hasAttribute("viewBox")) {
      cleanSVG.setAttribute("viewBox", "0 0 600 300");
    }

    cleanSVG.setAttribute("role", "img");
    cleanSVG.setAttribute("width", "100%");
    cleanSVG.setAttribute("height", "auto");

    return new XMLSerializer().serializeToString(cleanSVG);

  } catch (error) {
    console.warn("SVG could not be rendered:", error);
    return "";
  }
}


// Format answers and safely display valid SVG diagrams.
function formatAnswer(text) {
  const diagrams = [];

  let content = String(text || "").replace(
    /```svg\s*([\s\S]*?)```/gi,
    (_, svgSource) => {
      const safeSVG = sanitizeSVG(svgSource);

      if (!safeSVG) {
        return "\n[Diagram could not be displayed]\n";
      }

      const marker = `@@ERANNA_DIAGRAM_${diagrams.length}@@`;

      diagrams.push(
        `<div class="diagram">${safeSVG}</div>`
      );

      return marker;
    }
  );

  // Escape all ordinary answer text.
  content = escapeHTML(content);

  // Format ordinary code blocks.
  content = content.replace(
    /```([\s\S]*?)```/g,
    (_, code) =>
      `<pre><code>${code.trim()}</code></pre>`
  );

  content = content.replace(
    /^### (.*)$/gm,
    "<h3>$1</h3>"
  );

  content = content.replace(
    /^## (.*)$/gm,
    "<h2>$1</h2>"
  );

  content = content.replace(
    /^# (.*)$/gm,
    "<h1>$1</h1>"
  );

  content = content.replace(
    /\*\*(.*?)\*\*/g,
    "<strong>$1</strong>"
  );

  content = content.replace(/\n/g, "<br>");

  // Insert only sanitized diagrams.
  diagrams.forEach((diagram, index) => {
    content = content.replace(
      `@@ERANNA_DIAGRAM_${index}@@`,
      diagram
    );
  });

  return content;
}


// Save the complete conversation.
function saveChatHistory() {
  try {
    localStorage.setItem(
      "eranna_v38_history",
      JSON.stringify(chatContext.slice(-60))
    );
  } catch (error) {
    console.warn("Chat history could not be saved:", error);
  }
}


// Main Ask AI function.
async function handleAsk() {
  if (isBusy) return;

  const question = questionInput?.value.trim();

  if (!question) {
    showStatus("Enter a question first");
    questionInput?.focus();
    return;
  }

  setBusy(true);

  addMessage("user", question);

  if (questionInput) {
    questionInput.value = "";
  }

  chatContext.push({
    role: "user",
    content: question
  });

  try {
    const answer = await generateAnswer(question);

    chatContext.push({
      role: "assistant",
      content: answer
    });

    addMessage("assistant", answer);

    saveChatHistory();

    showStatus("AI ready");

  } catch (error) {
    console.error("Ask AI error:", error);

    showError(
      error.message || "Something went wrong. Please try again."
    );

  } finally {
    setBusy(false);
  }
}


// Connect the Ask AI button.
if (askBtn) {
  askBtn.addEventListener("click", handleAsk);
}


// Enter sends the question.
// Shift + Enter creates a new line.
if (questionInput) {
  questionInput.addEventListener("keydown", event => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.isComposing
    ) {
      event.preventDefault();
      handleAsk();
    }
  });
}

console.log("Eranna AI V38 Part 4 loaded.");
/* ==========================================
   ERANNA AI V38 — PART 5 OF 5
   APP CONTROLS + NAVIGATION
========================================== */

// PAGE NAVIGATION
function openPage(pageId, title) {
  document.querySelectorAll(".page").forEach(page => {
    page.classList.remove("active");
  });

  const selectedPage = $(pageId);

  if (selectedPage) {
    selectedPage.classList.add("active");
  }

  const titleElement = $("currentPageTitle");

  if (titleElement) {
    titleElement.textContent = title;
  }

  $("mainSidebar")?.classList.remove("open");
}

document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => {
    const pageId = button.dataset.page;
    const title = button.textContent.trim();

    openPage(pageId, title);
  });
});


// MOBILE SIDEBAR
$("sidebarToggle")?.addEventListener("click", () => {
  $("mainSidebar")?.classList.toggle("open");
});


// NEW CHAT
$("newChatBtn")?.addEventListener("click", () => {
  chatContext = [];

  if (chatMessages) {
    chatMessages.innerHTML = "";
  }

  if (welcomeScreen) {
    welcomeScreen.style.display = "";
  }

  if (questionInput) {
    questionInput.value = "";
    questionInput.focus();
  }

  showStatus("New chat started");
  $("mainSidebar")?.classList.remove("open");
});


// THEME SWITCH
$("themeBtn")?.addEventListener("click", () => {
  document.body.classList.toggle("light-theme");

  const light = document.body.classList.contains("light-theme");

  localStorage.setItem("eranna_v38_theme", light ? "light" : "dark");

  $("themeBtn").textContent = light ? "☀️" : "🌙";
});

// Restore saved theme.
if (localStorage.getItem("eranna_v38_theme") === "light") {
  document.body.classList.add("light-theme");

  if ($("themeBtn")) {
    $("themeBtn").textContent = "☀️";
  }
}


// VOICE INPUT
const SpeechRecognition =
  window.SpeechRecognition ||
  window.webkitSpeechRecognition;

if (SpeechRecognition && $("voiceBtn")) {
  const recognition = new SpeechRecognition();

  recognition.lang = "en-IN";
  recognition.continuous = false;
  recognition.interimResults = false;

  $("voiceBtn").addEventListener("click", () => {
    try {
      recognition.start();
      showStatus("Listening...");
    } catch (error) {
      showStatus("Voice input is already active");
    }
  });

  recognition.onresult = event => {
    const spokenText =
      event.results[0][0].transcript;

    if (questionInput) {
      questionInput.value = spokenText;
      questionInput.focus();
    }

    showStatus("Voice captured");
  };

  recognition.onerror = () => {
    showStatus("Voice input unavailable");
  };

  recognition.onend = () => {
    if (!isBusy) showStatus("AI ready");
  };

} else {
  $("voiceBtn")?.addEventListener("click", () => {
    showStatus("Voice input is not supported in this browser");
  });
}


// CLEAR CHAT
$("clearBtn")?.addEventListener("click", () => {
  chatContext = [];

  if (chatMessages) {
    chatMessages.innerHTML = "";
  }

  if (welcomeScreen) {
    welcomeScreen.style.display = "";
  }

  localStorage.removeItem("eranna_v38_history");

  showStatus("Chat cleared");
});


// EXAM PREPARATION
$("generateExamBtn")?.addEventListener("click", async () => {
  const subject = $("examSubject")?.value.trim();
  const topic = $("examTopic")?.value.trim();
  const format = $("examFormat")?.value;

  if (!subject || !topic) {
    $("examResult").textContent =
      "Enter the subject and topic first.";
    return;
  }

  const button = $("generateExamBtn");

  button.disabled = true;
  button.textContent = "Generating...";

  try {
    const prompt = `
Prepare engineering exam material.

Subject: ${subject}
Topic: ${topic}
Format: ${format}

Use simple English.
Give accurate, structured answers.
Include examples and diagrams when useful.
`;

    const answer = await generateAnswer(prompt);

    $("examResult").innerHTML = formatAnswer(answer);

  } catch (error) {
    $("examResult").textContent = error.message;

  } finally {
    button.disabled = false;
    button.textContent = "Generate";
  }
});


// CODING ASSISTANT
$("generateCodeBtn")?.addEventListener("click", async () => {
  const language = $("codingLanguage")?.value;
  const task = $("codingTask")?.value.trim();

  if (!task) {
    $("codingResult").textContent =
      "Enter a programming task first.";
    return;
  }

  const button = $("generateCodeBtn");

  button.disabled = true;
  button.textContent = "Generating...";

  try {
    const prompt = `
Programming language: ${language}

Task:
${task}

Give beginner-friendly working code.
Explain how it works.
Mention how to run it.
`;

    const answer = await generateAnswer(prompt);

    $("codingResult").innerHTML = formatAnswer(answer);

  } catch (error) {
    $("codingResult").textContent = error.message;

  } finally {
    button.disabled = false;
    button.textContent = "Generate Code";
  }
});


// ENGINEERING CALCULATOR
$("calculateBtn")?.addEventListener("click", () => {
  const expression = $("calcExpression")?.value.trim();

  if (!expression) {
    $("calcResult").textContent = "Enter an expression.";
    return;
  }

  // Accept only basic arithmetic characters.
  if (!/^[0-9+\-*/().%\s]+$/.test(expression)) {
    $("calcResult").textContent =
      "Invalid expression.";
    return;
  }

  try {
    const result = Function(
      `"use strict"; return (${expression})`
    )();

    $("calcResult").textContent =
      Number.isFinite(result)
        ? String(result)
        : "Invalid calculation";

  } catch (error) {
    $("calcResult").textContent =
      "Unable to calculate this expression.";
  }
});


// EXPOSE PUBLIC APP FUNCTIONS
window.ErannaAI = {
  version: VERSION,
  loadModel,
  generateAnswer,
  handleAsk
};

showStatus("Eranna AI V38 loaded · Model loads when needed");

console.log("Eranna AI V38 fully initialized.");
