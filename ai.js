/* ==========================================
   ERANNA AI V39
   PART 1 OF 4 — ENGINE CORE
========================================== */

const ERANNA_VERSION = "39";

const MODEL_ID = "onnx-community/Qwen3-0.6B-ONNX";

const TRANSFORMERS_URL =
  "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2";

const SYSTEM_PROMPT = `
You are Eranna AI, a careful and knowledgeable engineering tutor.

YOUR MAIN GOAL:
Give correct, complete, useful engineering answers that students can understand and write in examinations.

STRICT ACCURACY RULES:
1. Never guess technical facts, equations, materials or definitions.
2. Check that every formula is mathematically correct.
3. Use correct SI units and symbols.
4. Distinguish similar technical concepts clearly.
5. Never invent specifications, applications or examples.
6. If uncertain, clearly state the limitation.
7. Do not reveal internal reasoning or thinking.
8. Give only the final answer.

ANSWER STRUCTURE:
For engineering theory questions, use these headings when relevant:
1. Definition
2. Principle
3. Construction
4. Working
5. Equations
6. Diagram
7. Applications
8. Advantages and disadvantages
9. Conclusion

For numerical problems:
1. Given data
2. Required quantity
3. Formula
4. Substitution
5. Calculation
6. Final answer with unit

FOR TRANSFORMER QUESTIONS:
- Explain electromagnetic induction correctly.
- A transformer has primary and secondary windings.
- The core is generally laminated silicon steel.
- Do not describe the windings as connected in series unless the question specifically requires that arrangement.
- Ideal voltage ratio: V1/V2 = N1/N2.
- Ideal current ratio: I1/I2 = N2/N1.
- Ideal power relation: V1I1 = V2I2.
- Explain that a transformer requires changing magnetic flux and normally operates with AC.

DIAGRAMS:
- Include a labelled SVG diagram when useful.
- Label components correctly.
- Never provide an incomplete or misleading diagram.

PROGRAMMING:
- Give complete code.
- Explain the code in beginner-friendly steps.
- Include sample input and output when useful.

WRITING STYLE:
- Use simple English.
- Use meaningful headings.
- Explain concepts step by step.
- Avoid unnecessary repetition.
- Finish every answer properly.
- Never stop in the middle of a sentence.

If the question requests a 5-mark answer, keep it focused.
If it requests a 10-mark answer, provide a detailed explanation.
`;


// SAFE SVG RENDERING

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

    const cleanDocument = document.implementation.createDocument(
      "http://www.w3.org/2000/svg",
      "svg"
    );

    const svgNS = "http://www.w3.org/2000/svg";

    function copyNode(node, parent) {
      if (node.nodeType === Node.TEXT_NODE) {
        parent.appendChild(
          cleanDocument.createTextNode(node.nodeValue || "")
        );
        return;
      }

      if (node.nodeType !== Node.ELEMENT_NODE) return;

      const tag = node.localName;

      if (!allowedTags.has(tag)) return;

      const element = cleanDocument.createElementNS(svgNS, tag);

      for (const attribute of Array.from(node.attributes)) {
        const name = attribute.name;
        const value = attribute.value;

        if (!allowedAttributes.has(name)) continue;

        if (/url\s*\(|javascript:|data:|https?:/i.test(value)) {
          continue;
        }

        element.setAttribute(name, value);
      }

      parent.appendChild(element);

      for (const child of Array.from(node.childNodes)) {
        copyNode(child, element);
      }
    }

    copyNode(original, cleanDocument.documentElement);

    const result = cleanDocument.documentElement;

    if (!result.hasAttribute("viewBox")) {
      result.setAttribute("viewBox", "0 0 600 300");
    }

    result.setAttribute("width", "100%");
    result.setAttribute("height", "auto");
    result.setAttribute("role", "img");

    return new XMLSerializer().serializeToString(result);

  } catch (error) {
    console.warn("SVG rendering failed:", error);
    return "";
  }
}


// ANSWER FORMATTER

function formatAnswer(text) {
  const diagrams = [];

  let output = String(text || "").replace(
    /```svg\s*([\s\S]*?)```/gi,
    (_, source) => {
      const safe = sanitizeSVG(source);

      if (!safe) {
        return "\n[Diagram unavailable]\n";
      }

      const marker = `ERANNA_DIAGRAM_${diagrams.length}`;

      diagrams.push(
        `<div class="diagram">${safe}</div>`
      );

      return marker;
    }
  );

  output = escapeHTML(output);

  output = output.replace(
    /```([\s\S]*?)```/g,
    (_, code) =>
      `<pre><code>${code.trim()}</code></pre>`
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

  output = output.replace(/\n/g, "<br>");

  diagrams.forEach((diagram, index) => {
    output = output.replace(
      `ERANNA_DIAGRAM_${index}`,
      diagram
    );
  });

  return output;
}


// CHAT MESSAGE DISPLAY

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

  message.scrollIntoView({
    behavior: "smooth",
    block: "nearest"
  });

  return message;
}

console.log("Eranna AI V39 core initialized.");
/* ==========================================
   ERANNA AI V39
   PART 2 OF 4 — AI MODEL ENGINE
========================================== */

async function loadModel() {
  if (generator) return generator;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    try {
      showStatus("Preparing AI engine...");

      const transformers = await import(TRANSFORMERS_URL);

      transformers.env.allowLocalModels = false;
      transformers.env.useBrowserCache = true;

      const pipeline = transformers.pipeline;

      if (!pipeline) {
        throw new Error("AI pipeline could not be loaded.");
      }

      const progressCallback = progress => {
        if (progress && progress.status) {
          showStatus("Loading AI: " + progress.status);
        }
      };

      // Try WebGPU first for faster performance.
      if ("gpu" in navigator) {
        try {
          showStatus("Starting Qwen AI with WebGPU...");

          generator = await pipeline(
            "text-generation",
            MODEL_ID,
            {
              device: "webgpu",
              dtype: "q4f16",
              progress_callback: progressCallback
            }
          );

          showStatus("AI model ready (WebGPU).");
          return generator;
        } catch (gpuError) {
          console.warn("WebGPU unavailable. Trying WASM.", gpuError);
          generator = null;
        }
      }

      // Compatibility fallback for devices without WebGPU.
      showStatus("Starting AI with compatibility mode...");

      generator = await pipeline(
        "text-generation",
        MODEL_ID,
        {
          device: "wasm",
          dtype: "q4",
          progress_callback: progressCallback
        }
      );

      showStatus("AI model ready (WASM).");
      return generator;

    } catch (error) {
      generator = null;
      console.error("Model loading error:", error);

      throw new Error(
        "The AI model could not start. Check your internet connection and reload the app. Details: " +
        (error.message || "Unknown error")
      );
    } finally {
      loadingPromise = null;
    }
  })();

  return loadingPromise;
}


function buildPrompt(question) {
  const messages = [
    {
      role: "system",
      content: SYSTEM_PROMPT
    }
  ];

  const history = chatContext.slice(-8);

  for (const item of history) {
    if (
      item &&
      (item.role === "user" || item.role === "assistant") &&
      typeof item.content === "string"
    ) {
      messages.push({
        role: item.role,
        content: item.content
      });
    }
  }

  messages.push({
    role: "user",
    content: question
  });

  return messages;
}


function extractGeneratedText(result) {
  if (!result || !result.length) return "";

  const generated = result[0].generated_text;

  let answer = "";

  if (typeof generated === "string") {
    answer = generated;
  } else if (Array.isArray(generated)) {
    const lastMessage = generated[generated.length - 1];

    if (lastMessage && typeof lastMessage.content === "string") {
      answer = lastMessage.content;
    }
  }

  // Remove Qwen internal reasoning.
  answer = answer.replace(
    /<think>[\s\S]*?(?:<\/think>|$)/gi,
    ""
  );

  answer = answer.replace(
    /<\|im_start\|>.*?assistant/gi,
    ""
  );

  answer = answer.replace(
    /<\|im_end\|>|<\|endoftext\|>|<\|fim_suffix\|>/gi,
    ""
  );

  return answer.trim();
}
  // Give the model clear instructions to finish its answer.
  messages[0].content += `

ANSWER COMPLETION RULES:
- Answer every part of the question.
- Do not stop after the introduction.
- Explain the main concept fully.
- Use numbered steps where appropriate.
- Include examples and formulas when relevant.
- Finish with a conclusion when useful.
- Never leave a sentence unfinished.
- If a diagram is useful, provide a complete labelled SVG diagram.
`;

  const useDeepThinking = window.erannaThinkHarder === true;

  const result = await ai(messages, {
    max_new_tokens: useDeepThinking ? 768 : 512,
    do_sample: false,
    repetition_penalty: 1.05
  });

  const answer = extractGeneratedText(result);

  if (!answer || answer.length < 10) {
    throw new Error(
      "The answer was incomplete. Please try asking again."
    );
  }

  return answer;
}
/* ==========================================
   ERANNA AI V39
   PART 3 OF 4 — CHAT AND CONTROLS
========================================== */

function saveChatHistory() {
  try {
    localStorage.setItem(
      "eranna_v39_history",
      JSON.stringify(chatContext)
    );
  } catch (error) {
    console.warn("Could not save chat history:", error);
  }
}

async function handleAsk() {
   alert("Eranna AI: Ask button clicked!");
  if (isBusy) return;

  const question = questionInput?.value.trim();

  if (!question) {
    showStatus("Type a question first.");
    questionInput?.focus();
    return;
  }

  // Clear the input immediately.
  questionInput.value = "";
  questionInput.style.height = "auto";

  setBusy(true);
  addMessage("user", question);

  try {
    const answer = await generateAnswer(question);

    chatContext.push(
      { role: "user", content: question },
      { role: "assistant", content: answer }
    );

    addMessage("assistant", answer);
    saveChatHistory();
    showStatus("Ready");

  } catch (error) {
    console.error("Eranna AI error:", error);

    addMessage(
      "assistant",
      "Unable to generate an answer.\n" + error.message
    );

    showStatus("AI error. Please try again.");

  } finally {
    setBusy(false);
    questionInput.value = "";
    questionInput.style.height = "auto";
    questionInput.focus();
  }
}

// ASK BUTTON
if (askBtn) {
  askBtn.addEventListener("click", handleAsk);
}


// ENTER TO SEND
if (questionInput) {
  questionInput.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      handleAsk();
    }
  });
}


// NEW CHAT
const newChatBtn = $("newChatBtn");

if (newChatBtn) {
  newChatBtn.addEventListener("click", () => {
    if (isBusy) return;

    chatContext = [];

    if (chatMessages) chatMessages.innerHTML = "";

    if (welcomeScreen) welcomeScreen.style.display = "";

    if (questionInput) questionInput.value = "";

    saveChatHistory();
    showStatus("New chat started.");
  });
}


// SUGGESTED QUESTIONS
document.querySelectorAll("[data-question]").forEach(card => {
  card.addEventListener("click", () => {
    if (!questionInput || isBusy) return;

    questionInput.value = card.dataset.question || "";
    questionInput.focus();
  });
});


// PAGE NAVIGATION
document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => {
    const pageId = button.dataset.page;
    const targetPage = $(pageId);

    if (!targetPage) return;

    document.querySelectorAll(".page").forEach(page => {
      page.classList.remove("active");
    });

    targetPage.classList.add("active");

    document.querySelectorAll("[data-page]").forEach(item => {
      item.classList.remove("active");
    });

    button.classList.add("active");

    const title = $("currentPageTitle");
    if (title) {
      title.textContent = button.textContent.trim();
    }

    $("mainSidebar")?.classList.remove("open");
  });
});


// MOBILE SIDEBAR
const sidebarToggle = $("sidebarToggle");

if (sidebarToggle) {
  sidebarToggle.addEventListener("click", () => {
    $("mainSidebar")?.classList.toggle("open");
  });
}


// THEME
const themeBtn = $("themeBtn");

if (themeBtn) {
  const savedTheme = localStorage.getItem("eranna_v39_theme");

  if (savedTheme === "light") {
    document.body.classList.add("light-theme");
  }

  themeBtn.addEventListener("click", () => {
    document.body.classList.toggle("light-theme");

    localStorage.setItem(
      "eranna_v39_theme",
      document.body.classList.contains("light-theme")
        ? "light"
        : "dark"
    );
  });
}


// VOICE INPUT
const voiceBtn = $("voiceBtn");

if (voiceBtn) {
  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    voiceBtn.title = "Voice input is not supported in this browser.";
  } else {
    const recognition = new SpeechRecognition();

    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;

    voiceBtn.addEventListener("click", () => {
      if (isBusy) return;

      try {
        recognition.start();
        showStatus("Listening...");
      } catch (error) {
        showStatus("Voice input is already active.");
      }
    });

    recognition.onresult = event => {
      const transcript =
        event.results[0][0].transcript;

      if (questionInput) {
        questionInput.value = transcript;
        questionInput.focus();
      }

      showStatus("Voice captured. Press Ask AI.");
    };

    recognition.onerror = () => {
      showStatus("Voice input unavailable.");
    };

    recognition.onend = () => {
      if (!isBusy) showStatus("Ready");
    };
  }
}


// RESTORE SAVED CHAT
try {
  const savedChat = JSON.parse(
    localStorage.getItem("eranna_v39_history") || "[]"
  );

  if (Array.isArray(savedChat)) {
    chatContext = savedChat.filter(item =>
      item &&
      (item.role === "user" || item.role === "assistant") &&
      typeof item.content === "string"
    );

    chatContext.forEach(item => {
      addMessage(item.role, item.content);
    });
  }
} catch (error) {
  console.warn("Could not restore chat:", error);
  chatContext = [];
}


// PUBLIC APP CONTROLS
window.ErannaAI = {
  version: ERANNA_VERSION,
  loadModel,
  generateAnswer,
  handleAsk
};

showStatus("Ready. Ask Eranna AI anything.");

console.log("Eranna AI V39 chat controls initialized.");
/* ==========================================
   ERANNA AI V39
   PART 4 OF 4 — STUDENT TOOLS
========================================== */

// SAFE TOOL OUTPUT
function showToolResult(elementId, content) {
  const element = $(elementId);
  if (!element) return;

  element.textContent = content;
}


// RUN AI TOOL PROMPTS
async function runStudentTool(button, outputId, prompt) {
  if (isBusy) return;

  if (button) button.disabled = true;

  showToolResult(outputId, "Generating answer...");

  try {
    const answer = await generateAnswer(prompt);
    const output = $(outputId);

    if (output) {
      output.innerHTML = formatAnswer(answer);
    }

  } catch (error) {
    showToolResult(
      outputId,
      "Unable to generate: " + error.message
    );
  } finally {
    if (button) button.disabled = false;
  }
}


// EXAM PREPARATION
const generateExamBtn = $("generateExamBtn");

if (generateExamBtn) {
  generateExamBtn.addEventListener("click", () => {
    const subject = $("examSubject")?.value.trim();
    const topic = $("examTopic")?.value.trim();
    const format = $("examFormat")?.value;

    if (!subject || !topic) {
      showToolResult(
        "examResult",
        "Please enter both subject and topic."
      );
      return;
    }

    const prompt = `
Prepare engineering exam material.

Subject: ${subject}
Topic: ${topic}
Requested format: ${format}

Use simple English.
Give accurate, well-structured answers.
Include important points and examples.
Include relevant formulas with SI units.
Include a labelled SVG diagram when useful.
Do not invent information.
`;

    runStudentTool(
      generateExamBtn,
      "examResult",
      prompt
    );
  });
}


// CODING ASSISTANT
const generateCodeBtn = $("generateCodeBtn");

if (generateCodeBtn) {
  generateCodeBtn.addEventListener("click", () => {
    const language = $("codingLanguage")?.value;
    const task = $("codingTask")?.value.trim();

    if (!task) {
      showToolResult(
        "codingResult",
        "Please describe what program you need."
      );
      return;
    }

    const prompt = `
Act as a beginner-friendly programming tutor.

Programming language: ${language}
Task: ${task}

Provide:
1. Complete working code.
2. Explanation of the logic.
3. Step-by-step instructions.
4. Sample input and output.
5. Common mistakes to avoid.

Use beginner-friendly language.
Put the code in a code block.
`;

    runStudentTool(
      generateCodeBtn,
      "codingResult",
      prompt
    );
  });
}


// PDF READER
let extractedPDFText = "";

const extractPdfBtn = $("extractPdfBtn");
const summarizePdfBtn = $("summarizePdfBtn");

if (extractPdfBtn) {
  extractPdfBtn.addEventListener("click", async () => {
    const file = $("pdfFile")?.files?.[0];

    if (!file) {
      showToolResult("pdfText", "Please select a PDF file.");
      return;
    }

    if (file.type !== "application/pdf") {
      showToolResult("pdfText", "Please select a valid PDF.");
      return;
    }

    if (!window.pdfjsLib) {
      showToolResult(
        "pdfText",
        "PDF reader is loading. Please refresh and try again."
      );
      return;
    }

    extractPdfBtn.disabled = true;
    showToolResult("pdfText", "Reading PDF...");

    try {
      const data = await file.arrayBuffer();

      const pdf = await window.pdfjsLib.getDocument({
        data
      }).promise;

      let text = "";

      for (let pageNumber = 1;
           pageNumber <= pdf.numPages;
           pageNumber++) {

        const page = await pdf.getPage(pageNumber);
        const content = await page.getTextContent();

        const pageText = content.items
          .map(item => item.str || "")
          .join(" ");

        text += `\n\nPAGE ${pageNumber}\n${pageText}`;
      }

      extractedPDFText = text.trim();

      if (!extractedPDFText) {
        extractedPDFText =
          "No selectable text found. This PDF may contain scanned images.";
      }

      showToolResult("pdfText", extractedPDFText);

    } catch (error) {
      showToolResult(
        "pdfText",
        "Could not read this PDF: " + error.message
      );
    } finally {
      extractPdfBtn.disabled = false;
    }
  });
}


if (summarizePdfBtn) {
  summarizePdfBtn.addEventListener("click", () => {
    if (!extractedPDFText) {
      showToolResult(
        "pdfText",
        "Extract a PDF first."
      );
      return;
    }

    // Limit the amount of text sent to the small local model.
    const limitedText = extractedPDFText.slice(0, 10000);

    const prompt = `
Summarize the following engineering study material.

Provide:
1. Main concepts.
2. Important definitions.
3. Important formulas.
4. Key exam points.
5. Short revision notes.

Do not invent details.

PDF CONTENT:
${limitedText}
`;

    runStudentTool(
      summarizePdfBtn,
      "pdfText",
      prompt
    );
  });
}


// STUDY NOTES
const NOTES_KEY = "eranna_v39_notes";

function getNotes() {
  try {
    const notes = JSON.parse(
      localStorage.getItem(NOTES_KEY) || "[]"
    );

    return Array.isArray(notes) ? notes : [];
  } catch {
    return [];
  }
}


function saveNotes(notes) {
  localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
}


function renderNotes(search = "") {
  const list = $("notesList");
  if (!list) return;

  list.innerHTML = "";

  const filtered = getNotes().filter(note =>
    `${note.title} ${note.subject} ${note.content}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  if (!filtered.length) {
    list.textContent = "No study notes found.";
    return;
  }

  filtered.forEach(note => {
    const card = document.createElement("div");
    card.className = "note-card";

    const heading = document.createElement("h3");
    heading.textContent = note.title;

    const subject = document.createElement("p");
    subject.textContent = note.subject;

    const content = document.createElement("p");
    content.textContent = note.content;

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.textContent = "Delete";

    deleteButton.addEventListener("click", () => {
      const updated = getNotes().filter(
        item => item.id !== note.id
      );

      saveNotes(updated);
      renderNotes($("noteSearch")?.value || "");
    });

    card.append(heading, subject, content, deleteButton);
    list.appendChild(card);
  });
}


const saveNoteBtn = $("saveNoteBtn");

if (saveNoteBtn) {
  saveNoteBtn.addEventListener("click", () => {
    const title = $("noteTitle")?.value.trim();
    const subject = $("noteSubject")?.value;
    const content = $("noteContent")?.value.trim();

    if (!title || !content) {
      showStatus("Enter a note title and content.");
      return;
    }

    const notes = getNotes();

    notes.unshift({
      id: Date.now().toString(),
      title,
      subject: subject || "General",
      content,
      created: new Date().toISOString()
    });

    try {
      saveNotes(notes);

      $("noteTitle").value = "";
      $("noteContent").value = "";

      renderNotes();
      showStatus("Study note saved.");

    } catch (error) {
      showStatus("Could not save note. Storage may be full.");
    }
  });
}


const noteSearch = $("noteSearch");

if (noteSearch) {
  noteSearch.addEventListener("input", () => {
    renderNotes(noteSearch.value);
  });
}

renderNotes();


// SAFE ENGINEERING CALCULATOR
function calculateExpression(expression) {
  const tokens = expression.match(
    /\d*\.?\d+|[()+\-*/%]/g
  );

  if (!tokens || tokens.join("") !== expression.replace(/\s/g, "")) {
    throw new Error("Invalid calculation.");
  }

  let position = 0;

  function parseExpression() {
    let value = parseTerm();

    while (
      tokens[position] === "+" ||
      tokens[position] === "-"
    ) {
      const operator = tokens[position++];

      const next = parseTerm();

      value = operator === "+"
        ? value + next
        : value - next;
    }

    return value;
  }

  function parseTerm() {
    let value = parseFactor();

    while (
      tokens[position] === "*" ||
      tokens[position] === "/" ||
      tokens[position] === "%"
    ) {
      const operator = tokens[position++];
      const next = parseFactor();

      if (
        (operator === "/" || operator === "%") &&
        next === 0
      ) {
        throw new Error("Cannot divide by zero.");
      }

      if (operator === "*") value *= next;
      if (operator === "/") value /= next;
      if (operator === "%") value %= next;
    }

    return value;
  }

  function parseFactor() {
    const token = tokens[position];

    if (token === "+" || token === "-") {
      position++;
      const value = parseFactor();
      return token === "-" ? -value : value;
    }

    if (token === "(") {
      position++;
      const value = parseExpression();

      if (tokens[position] !== ")") {
        throw new Error("Missing closing bracket.");
      }

      position++;
      return value;
    }

    if (!token || !/^\d*\.?\d+$/.test(token)) {
      throw new Error("Invalid number.");
    }

    position++;
    return Number(token);
  }

  const result = parseExpression();

  if (position !== tokens.length || !Number.isFinite(result)) {
    throw new Error("Invalid calculation.");
  }

  return Number(result.toPrecision(12));
}


const calcExpression = $("calcExpression");
const calculateBtn = $("calculateBtn");

if (calculateBtn) {
  calculateBtn.addEventListener("click", () => {
    try {
      const result = calculateExpression(
        calcExpression?.value || ""
      );

      if (calcExpression) {
        calcExpression.value = String(result);
      }

      showStatus("Calculation complete.");

    } catch (error) {
      showStatus(error.message);
    }
  });
}


// FINAL INITIALIZATION
console.log("Eranna AI V39 student tools initialized.");
showStatus("Eranna AI V39 ready.");
