// ============================================
// ERANNA AI V7 - COMPLETE JAVASCRIPT
// ============================================

const $ = id => document.getElementById(id);

const SYSTEM_PROMPT = `
You are Eranna AI V7, an engineering student tutor.

RULES:
- Use simple English.
- Explain step by step.
- Give accurate educational answers.
- Use headings and examples.
- For exam questions, provide exam-ready answers.
- For numerical problems, show formulas and calculations.
- For programming, provide beginner-friendly code.
- Never invent facts.
`;

const HISTORY_KEY = "eranna_chat_history";
const NOTES_KEY = "eranna_v7_notes";

let chatHistory = [];
let aiWorker = null;
let requestNumber = 0;
const pendingRequests = new Map();

// ============================================
// CHAT HISTORY
// ============================================

function loadHistory() {
  try {
    chatHistory = JSON.parse(
      localStorage.getItem(HISTORY_KEY) || "[]"
    );

    if (!Array.isArray(chatHistory)) {
      chatHistory = [];
    }
  } catch {
    chatHistory = [];
  }

  renderHistory();
}

function saveHistory() {
  try {
    localStorage.setItem(
      HISTORY_KEY,
      JSON.stringify(chatHistory)
    );
  } catch (error) {
    console.error("History save error:", error);
  }
}

function renderHistory() {
  const box = $("chatMessages");
  if (!box) return;

  box.innerHTML = "";

  chatHistory.forEach(message => {
    addMessage(message.role, message.text, false);
  });

  box.scrollTop = box.scrollHeight;
}

// ============================================
// DISPLAY MESSAGES
// ============================================

function addMessage(role, text, save = true) {
  const box = $("chatMessages");
  if (!box) return;

  const message = document.createElement("div");

  message.className =
    role === "user" ? "message user" : "message bot";

  message.style.padding = "12px";
  message.style.margin = "10px 0";
  message.style.borderRadius = "10px";
  message.style.whiteSpace = "pre-wrap";
  message.style.overflowWrap = "anywhere";

  message.textContent = text;

  box.appendChild(message);
  box.scrollTop = box.scrollHeight;

  if (save) {
    chatHistory.push({ role, text });
    saveHistory();
  }
}

// ============================================
// AI WORKER
// ============================================

function startWorker() {
  if (aiWorker) return true;

  try {
    aiWorker = new Worker("./ai-worker.js", {
      type: "module"
    });

    aiWorker.onmessage = event => {
      const data = event.data;
      const request = pendingRequests.get(data.id);

      if (!request) return;

      if (data.type === "loading") {
        request.status("Downloading/loading AI model...");
      }

      if (data.type === "generating") {
        request.status("Eranna AI is thinking...");
      }

      if (data.type === "result") {
        pendingRequests.delete(data.id);
        request.resolve(data.answer);
      }

      if (data.type === "error") {
        pendingRequests.delete(data.id);
        request.reject(new Error(data.message));
      }
    };

    aiWorker.onerror = error => {
      console.error("AI worker error:", error);

      pendingRequests.forEach(request => {
        request.reject(new Error("AI worker failed to load."));
      });

      pendingRequests.clear();
      aiWorker.terminate();
      aiWorker = null;
    };

    return true;

  } catch (error) {
    console.error(error);
    return false;
  }
}

function askModel(prompt, statusCallback = () => {}) {
  return new Promise((resolve, reject) => {
    if (!startWorker()) {
      reject(new Error("Could not start the AI worker."));
      return;
    }

    const id = ++requestNumber;

    pendingRequests.set(id, {
      resolve,
      reject,
      status: statusCallback
    });

    try {
      aiWorker.postMessage({
        id,
        question: SYSTEM_PROMPT + "\n\n" + prompt
      });
    } catch (error) {
      pendingRequests.delete(id);
      reject(error);
    }
  });
}

// ============================================
// MAIN CHAT
// ============================================

async function sendQuestion() {
  const input = $("question");
  const button = $("askBtn");

  if (!input || !button) return;

  const question = input.value.trim();

  if (!question) {
    alert("Please enter a question.");
    return;
  }

  input.value = "";
  button.disabled = true;

  addMessage("user", question);

  const status = document.createElement("p");
  status.textContent = "Starting Eranna AI...";
  status.id = "aiStatus";

  $("chatMessages").appendChild(status);

  try {
    const answer = await askModel(
      question,
      message => {
        status.textContent = message;
      }
    );

    status.remove();

    addMessage(
      "bot",
      answer || "I could not generate an answer. Please try again."
    );

  } catch (error) {
    status.remove();

    addMessage(
      "bot",
      "Sorry, Eranna AI encountered an error.\n\n" +
      error.message +
      "\n\nPlease check your internet connection and try again."
    );

    console.error(error);

  } finally {
    button.disabled = false;
  }
}

// ============================================
// CLEAR CHAT
// ============================================

function clearChat() {
  if (!confirm("Clear your current chat history?")) return;

  chatHistory = [];
  saveHistory();

  const box = $("chatMessages");
  if (box) box.innerHTML = "";
}

// ============================================
// VOICE INPUT
// ============================================

function startVoiceInput() {
  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    alert("Voice input is not supported by this browser.");
    return;
  }

  const recognition = new SpeechRecognition();

  recognition.lang = "en-IN";
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onstart = () => {
    const button = $("voiceBtn");
    if (button) button.textContent = "🎤 Listening...";
  };

  recognition.onresult = event => {
    const result = event.results[0][0].transcript;

    if ($("question")) {
      $("question").value = result;
    }
  };

  recognition.onerror = event => {
    console.error("Voice error:", event.error);
  };

  recognition.onend = () => {
    const button = $("voiceBtn");
    if (button) button.textContent = "🎤 Speak";
  };

  recognition.start();
}

// ============================================
// TEXT TO SPEECH
// ============================================

function speakText(text) {
  if (!("speechSynthesis" in window)) {
    alert("Speech output is not supported.");
    return;
  }

  window.speechSynthesis.cancel();

  const speech = new SpeechSynthesisUtterance(text);
  speech.lang = "en-IN";
  speech.rate = 0.95;

  window.speechSynthesis.speak(speech);
}

// ============================================
// EXAM PREPARATION
// ============================================

async function prepareExam() {
  const subject = $("subject")?.value.trim();
  const topic = $("topic")?.value.trim();
  const type = $("examType")?.value;

  if (!subject || !topic) {
    alert("Enter the subject and topic.");
    return;
  }

  const button = $("examBtn");
  const result = $("examResult");

  button.disabled = true;
  result.textContent = "Preparing your exam material...";

  try {
    const prompt = `
Prepare ${type} for an engineering student.

Subject: ${subject}
Topic: ${topic}

Use simple English.
Include important points and examples.
Make the answer suitable for college examinations.
`;

    result.textContent = await askModel(prompt);

  } catch (error) {
    result.textContent = "Error: " + error.message;
  }

  button.disabled = false;
}

// ============================================
// CODING ASSISTANT
// ============================================

async function solveCoding() {
  const language = $("language")?.value;
  const question = $("codeQuestion")?.value.trim();

  if (!question) {
    alert("Describe your coding problem.");
    return;
  }

  const button = $("codeBtn");
  const result = $("codeResult");

  button.disabled = true;
  result.textContent = "Solving your coding problem...";

  try {
    const prompt = `
Act as a beginner-friendly programming tutor.

Programming language: ${language}

Problem:
${question}

Explain:
1. The concept.
2. The solution.
3. Complete code.
4. How to run the code.
5. Expected output.
`;

    result.textContent = await askModel(prompt);

  } catch (error) {
    result.textContent = "Error: " + error.message;
  }

  button.disabled = false;
}

// ============================================
// PDF TEXT EXTRACTION
// ============================================

async function loadPDFLibrary() {
  if (window.pdfjsLib) return window.pdfjsLib;

  const script = document.createElement("script");

  script.src =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";

  document.head.appendChild(script);

  await new Promise((resolve, reject) => {
    script.onload = resolve;
    script.onerror = reject;
  });

  window.pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

  return window.pdfjsLib;
}

async function readPDF() {
  const file = $("pdfFile")?.files[0];
  const result = $("pdfResult");
  const button = $("readPdfBtn");

  if (!file) {
    alert("Please select a PDF file.");
    return;
  }

  if (file.type !== "application/pdf") {
    alert("Please select a valid PDF file.");
    return;
  }

  button.disabled = true;
  result.textContent = "Reading PDF...";

  try {
    const pdfjs = await loadPDFLibrary();
    const data = await file.arrayBuffer();

    const pdf = await pdfjs.getDocument({
      data
    }).promise;

    let fullText = "";

    const maxPages = Math.min(pdf.numPages, 30);

    for (let pageNumber = 1; pageNumber <= maxPages; pageNumber++) {
      result.textContent =
        "Reading page " + pageNumber + " of " + maxPages + "...";

      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();

      fullText +=
        content.items.map(item => item.str).join(" ") + "\n\n";
    }

    if (!fullText.trim()) {
      result.textContent =
        "No selectable text found. This PDF may contain scanned images.";
    } else {
      result.textContent =
        fullText.slice(0, 30000) +
        (fullText.length > 30000 ? "\n\n[Text shortened]" : "");
    }

  } catch (error) {
    result.textContent = "PDF error: " + error.message;
    console.error(error);

  } finally {
    button.disabled = false;
  }
}

// ============================================
// STUDY NOTES
// ============================================

function loadNotes() {
  if ($("notesText")) {
    $("notesText").value =
      localStorage.getItem(NOTES_KEY) || "";
  }
}

function saveNotes() {
  const notes = $("notesText")?.value || "";

  try {
    localStorage.setItem(NOTES_KEY, notes);

    if ($("notesStatus")) {
      $("notesStatus").textContent =
        "Notes saved successfully!";
    }
  } catch (error) {
    $("notesStatus").textContent =
      "Could not save notes: " + error.message;
  }
}

// ============================================
// ENGINEERING CALCULATOR
// ============================================

function calculate() {
  const input = $("calcInput")?.value.trim();
  const result = $("calcResult");

  if (!input) {
    result.textContent = "Enter a calculation.";
    return;
  }

  // Only allow mathematical characters.
  if (!/^[0-9+\-*/().%\s]+$/.test(input)) {
    result.textContent = "Invalid mathematical expression.";
    return;
  }

  try {
    const tokens = input.match(
      /\d+(?:\.\d+)?|[()+\-*/%]/g
    );

    if (!tokens || tokens.join("") !== input.replace(/\s/g, "")) {
      throw new Error("Invalid expression.");
    }

    let position = 0;

    function expression() {
      let value = term();

      while (
        tokens[position] === "+" ||
        tokens[position] === "-"
      ) {
        const operator = tokens[position++];
        const right = term();

        value = operator === "+"
          ? value + right
          : value - right;
      }

      return value;
    }

    function term() {
      let value = factor();

      while (
        ["*", "/", "%"].includes(tokens[position])
      ) {
        const operator = tokens[position++];
        const right = factor();

        if (
          (operator === "/" || operator === "%") &&
          right === 0
        ) {
          throw new Error("Cannot divide by zero.");
        }

        if (operator === "*") value *= right;
        if (operator === "/") value /= right;
        if (operator === "%") value %= right;
      }

      return value;
    }

    function factor() {
      if (tokens[position] === "+") {
        position++;
        return factor();
      }

      if (tokens[position] === "-") {
        position++;
        return -factor();
      }

      if (tokens[position] === "(") {
        position++;
        const value = expression();

        if (tokens[position++] !== ")") {
          throw new Error("Missing closing bracket.");
        }

        return value;
      }

      const token = tokens[position++];

      if (!token || !/^\d+(\.\d+)?$/.test(token)) {
        throw new Error("Invalid number.");
      }

      return Number(token);
    }

    const answer = expression();

    if (position !== tokens.length || !Number.isFinite(answer)) {
      throw new Error("Invalid calculation.");
    }

    result.textContent = "Answer: " + answer;

  } catch (error) {
    result.textContent = "Error: " + error.message;
  }
}

// ============================================
// EVENT LISTENERS
// ============================================

function setupEvents() {
  $("askBtn")?.addEventListener("click", sendQuestion);

  $("question")?.addEventListener("keydown", event => {
    if (
      event.key === "Enter" &&
      !event.shiftKey
    ) {
      event.preventDefault();
      sendQuestion();
    }
  });

  $("clearBtn")?.addEventListener("click", clearChat);

  $("voiceBtn")?.addEventListener(
    "click",
    startVoiceInput
  );

  $("examBtn")?.addEventListener(
    "click",
    prepareExam
  );

  $("codeBtn")?.addEventListener(
    "click",
    solveCoding
  );

  $("readPdfBtn")?.addEventListener(
    "click",
    readPDF
  );

  $("saveNotesBtn")?.addEventListener(
    "click",
    saveNotes
  );

  $("calcBtn")?.addEventListener(
    "click",
    calculate
  );
}

// ============================================
// START ERANNA AI
// ============================================

document.addEventListener("DOMContentLoaded", () => {
  loadHistory();
  loadNotes();
  setupEvents();

  console.log("Eranna AI V7 loaded successfully.");
});
