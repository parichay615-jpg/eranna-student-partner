import { pipeline, env } from
  "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1";

env.allowLocalModels = false;
env.useBrowserCache = true;
env.backends.onnx.wasm.numThreads = 1;

// =====================================
// ERANNA AI V6 - CONFIGURATION
// =====================================

const $ = id => document.getElementById(id);

const SYSTEM_PROMPT = `
You are Eranna AI V7, a helpful engineering student tutor.

GENERAL RULES:
- Use simple, clear English.
- Explain concepts step by step.
- Give accurate and educational answers.
- Use headings and numbered lists.
- Include practical examples where useful.
- Explain technical words in simple language.
- Never invent facts or pretend to know something uncertain.

ENGINEERING SUBJECTS:
- Explain Physics, Chemistry, Mathematics,
  Electrical and Mechanical Engineering.
- Include relevant formulas and define every symbol.
- Mention SI units.
- Show calculation steps for numerical problems.

EXAM PREPARATION:
- For 5-mark answers, give a definition,
  4-5 important points and an example.
- For 10-mark answers, provide an introduction,
  detailed explanation, applications and conclusion.
- For MCQs, provide four options and the correct answer.
- For revision, highlight important definitions and formulas.

PROGRAMMING:
- Explain code line by line when requested.
- Provide beginner-friendly examples.
- Identify errors and suggest corrections.
- Use readable code formatting.

IMPORTANT:
- Answer the exact question asked.
- Avoid unnecessary long introductions.
- If a question is unclear, ask for clarification.
- Do not claim to have searched the internet.
`;
let generator = null;
let loadingModel = null;
let chatHistory = [];

const NOTES_KEY = "eranna_v6_notes";
const OLD_NOTES_KEY = "eranna_notes";

// =====================================
// CHAT HISTORY
// =====================================

function loadHistory() {
  try {
    chatHistory = JSON.parse(
      localStorage.getItem("eranna_chat_history") || "[]"
    );
  } catch {
    chatHistory = [];
  }
}

function saveHistory() {
  localStorage.setItem(
    "eranna_chat_history",
    JSON.stringify(chatHistory)
  );
}

function addMessage(text, sender) {
  const message = document.createElement("div");
  message.className = "message " + sender;
  message.textContent = text;

  if (sender === "bot" && "speechSynthesis" in window) {
    const speakButton = document.createElement("button");
    speakButton.textContent = "🔊 Listen";
    speakButton.className = "speak-button";

    speakButton.onclick = () => {
      speechSynthesis.cancel();
      const speech = new SpeechSynthesisUtterance(text);
      speech.lang = "en-IN";
      speech.rate = 1;
      speechSynthesis.speak(speech);
    };

    message.appendChild(speakButton);
  }

  $("chatBox").appendChild(message);
  $("chatBox").scrollTop = $("chatBox").scrollHeight;
}

// =====================================
// AI MODEL
// =====================================

async function loadAI() {
  if (generator) return generator;
  if (loadingModel) return loadingModel;

  loadingModel = (async () => {
    try {
      addMessage("Loading Eranna AI model. Please wait...", "bot");

      generator = await pipeline(
        "text-generation",
        "onnx-community/SmolLM2-135M-Instruct-ONNX-MHA",
        {
          dtype: "q4",
          device: "wasm"
        }
      );

      return generator;
    } catch (error) {
      generator = null;
      console.error("AI loading error:", error);
      throw error;
    } finally {
      loadingModel = null;
    }
  })();

  return loadingModel;
}

let aiWorker = null;
let workerRequestId = 0;
const workerRequests = new Map();

function getAIWorker() {
  if (aiWorker) return aiWorker;

  aiWorker = new Worker("./ai-worker.js", {
    type: "module"
  });

  aiWorker.onmessage = (event) => {
    const { type, answer, message, id } = event.data;
    const request = workerRequests.get(id);

    if (!request) return;

    if (type === "result") {
      workerRequests.delete(id);
      request.resolve(answer);
    }

    if (type === "error") {
      workerRequests.delete(id);
      request.reject(new Error(message));
    }
  };

  aiWorker.onerror = (error) => {
    workerRequests.forEach((request) => {
      request.reject(new Error("AI worker failed to load."));
    });
    workerRequests.clear();
  };

  return aiWorker;
}

async function generateAI(question) {
  const cleanQuestion = String(question)
    .trim()
    .slice(0, 2000);

  if (!cleanQuestion) {
    return "Please enter a question.";
  }

  const worker = getAIWorker();
  const id = ++workerRequestId;

  return new Promise((resolve, reject) => {
    workerRequests.set(id, { resolve, reject });

    worker.postMessage({
      id,
      question: `${SYSTEM_PROMPT}\n\nUser: ${cleanQuestion}\nAssistant:`
    });
  });
}
// =====================================
// AI CHAT
// =====================================

async function askAI(question) {
  const button = $("askBtn");
  const input = $("question");

  if (button.disabled) return;

  button.disabled = true;
  button.textContent = "Thinking...";
  input.disabled = true;

  try {
    const answer = await generateAI(question);
    addMessage(answer, "bot");

    chatHistory.push({
      question,
      answer,
      time: Date.now()
    });

    saveHistory();
  } catch (error) {
    console.error(error);
    addMessage("AI error: " + error.message, "bot");
  } finally {
    button.disabled = false;
    button.textContent = "Ask AI";
    input.disabled = false;
    input.focus();
  }
}

$("askBtn").addEventListener("click", () => {
  const question = $("question").value.trim();

  if (!question) {
    alert("Enter a question first.");
    return;
  }

  if ($("askBtn").disabled) return;

  addMessage(question, "user");
  $("question").value = "";
  askAI(question);
});

$("question").addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    $("askBtn").click();
  }
});

$("clearBtn").addEventListener("click", () => {
  chatHistory = [];
  saveHistory();
  $("chatBox").replaceChildren();
  addMessage("Chat cleared!", "bot");
});

// =====================================
// VOICE INPUT
// =====================================

$("voiceBtn").addEventListener("click", () => {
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

  recognition.onresult = event => {
    $("question").value =
      event.results[0][0].transcript;
  };

  recognition.onerror = () => {
    alert("Voice recognition failed. Please try again.");
  };

  recognition.start();
});

// =====================================
// EXAM PREPARATION
// =====================================

$("examBtn").addEventListener("click", async () => {
  const subject = $("subject").value.trim();
  const topic = $("topic").value.trim();
  const type = $("examType").value;
  const button = $("examBtn");

  if (!subject || !topic) {
    alert("Enter subject and topic.");
    return;
  }

  button.disabled = true;
  button.textContent = "Preparing...";

  try {
    const answer = await generateAI(
      `Subject: ${subject}. Topic: ${topic}.
       Prepare ${type} for an engineering student.
       Make the answer easy to understand.`
    );

    $("examResult").textContent = answer;
  } catch (error) {
    $("examResult").textContent =
      "Error: " + error.message;
  } finally {
    button.disabled = false;
    button.textContent = "Prepare for Exam";
  }
});

// =====================================
// CODING ASSISTANT
// =====================================

$("codeBtn").addEventListener("click", async () => {
  const language = $("language").value;
  const question = $("codeQuestion").value.trim();
  const button = $("codeBtn");

  if (!question) {
    alert("Describe your coding problem.");
    return;
  }

  button.disabled = true;
  button.textContent = "Solving...";

  try {
    const answer = await generateAI(
      `Act as a ${language} programming tutor.
       Explain this problem step by step:
       ${question}`
    );

    $("codeResult").textContent = answer;
  } catch (error) {
    $("codeResult").textContent =
      "Error: " + error.message;
  } finally {
    button.disabled = false;
    button.textContent = "Solve Coding Problem";
  }
});

// =====================================
// PDF READER
// =====================================

$("readPdfBtn").addEventListener("click", async () => {
  const file = $("pdfFile").files[0];
  const button = $("readPdfBtn");

  if (!file) {
    alert("Please select a PDF file.");
    return;
  }

  button.disabled = true;
  button.textContent = "Reading PDF...";
  $("pdfResult").textContent = "Extracting PDF text...";

  try {
    const pdfjs = await import(
      "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs"
    );

    pdfjs.GlobalWorkerOptions.workerSrc =
      "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs";

    const buffer = await file.arrayBuffer();

    const pdf = await pdfjs.getDocument({
      data: new Uint8Array(buffer)
    }).promise;

    let fullText = "";

    for (
      let pageNumber = 1;
      pageNumber <= Math.min(pdf.numPages, 30);
      pageNumber++
    ) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();

      fullText += content.items
        .map(item => item.str)
        .join(" ") + "\n";
    }

    if (!fullText.trim()) {
      throw new Error("No selectable text found in this PDF.");
    }

    const summary = await generateAI(
      "Summarize these PDF study materials with important points:\n" +
      fullText.slice(0, 12000)
    );

    $("pdfResult").textContent = summary;
  } catch (error) {
    $("pdfResult").textContent =
      "PDF error: " + error.message;
  } finally {
    button.disabled = false;
    button.textContent = "Read PDF";
  }
});

// =====================================
// V6 ADVANCED ENGINEERING NOTES
// =====================================

let studyNotes = [];

function loadNotes() {
  try {
    studyNotes = JSON.parse(
      localStorage.getItem(NOTES_KEY) || "[]"
    );

    if (!Array.isArray(studyNotes)) {
      studyNotes = [];
    }
  } catch {
    studyNotes = [];
  }
}

function saveNotesToStorage() {
  localStorage.setItem(
    NOTES_KEY,
    JSON.stringify(studyNotes)
  );
}

function createNoteInterface() {
  const section = $("notes");

  const wrapper = document.createElement("div");
  wrapper.id = "advancedNotes";

  wrapper.innerHTML = `
    <hr>
    <h3>📚 Advanced Engineering Notes</h3>

    <input id="noteTitle"
      placeholder="Enter note title">

    <select id="noteSubject">
      <option value="General">General</option>
      <option value="Engineering Mathematics">Engineering Mathematics</option>
      <option value="Engineering Physics">Engineering Physics</option>
      <option value="Engineering Chemistry">Engineering Chemistry</option>
      <option value="C Programming">C Programming</option>
      <option value="Python">Python</option>
      <option value="Basic Electrical Engineering">Basic Electrical Engineering</option>
      <option value="Mechanical Engineering">Mechanical Engineering</option>
      <option value="Other">Other</option>
    </select>

    <textarea id="advancedNoteText"
      placeholder="Write your engineering notes here..."></textarea>

    <button id="addNoteBtn" class="primary">
      Save New Note
    </button>

    <button id="cancelEditBtn" class="secondary"
      style="display:none">
      Cancel Editing
    </button>

    <p id="advancedNoteStatus"></p>

    <h3>My Saved Notes</h3>

    <input id="noteSearch"
      placeholder="Search notes...">

    <select id="noteFilter">
      <option value="All">All Subjects</option>
      <option value="General">General</option>
      <option value="Engineering Mathematics">Engineering Mathematics</option>
      <option value="Engineering Physics">Engineering Physics</option>
      <option value="Engineering Chemistry">Engineering Chemistry</option>
      <option value="C Programming">C Programming</option>
      <option value="Python">Python</option>
      <option value="Basic Electrical Engineering">Basic Electrical Engineering</option>
      <option value="Mechanical Engineering">Mechanical Engineering</option>
      <option value="Other">Other</option>
    </select>

    <div id="savedNotesList"></div>
  `;

  section.appendChild(wrapper);
}

let editingNoteId = null;

function resetNoteEditor() {
  $("noteTitle").value = "";
  $("noteSubject").value = "General";
  $("advancedNoteText").value = "";
  editingNoteId = null;
  $("addNoteBtn").textContent = "Save New Note";
  $("cancelEditBtn").style.display = "none";
}

function renderNotes() {
  const list = $("savedNotesList");
  const search = $("noteSearch").value.toLowerCase();
  const filter = $("noteFilter").value;

  list.replaceChildren();

  const filtered = studyNotes.filter(note => {
    const matchesSearch =
      note.title.toLowerCase().includes(search) ||
      note.content.toLowerCase().includes(search) ||
      note.subject.toLowerCase().includes(search);

    const matchesSubject =
      filter === "All" || note.subject === filter;

    return matchesSearch && matchesSubject;
  });

  if (filtered.length === 0) {
    list.textContent = "No matching notes found.";
    return;
  }

  filtered.forEach(note => {
    const card = document.createElement("div");
    card.className = "note-card";
    card.style.padding = "12px";
    card.style.margin = "12px 0";
    card.style.border = "1px solid #cccccc";
    card.style.borderRadius = "10px";

    const title = document.createElement("h3");
    title.textContent = note.title;

    const subject = document.createElement("p");
    subject.textContent = "Subject: " + note.subject;

    const content = document.createElement("p");
    content.textContent = note.content;
    content.style.whiteSpace = "pre-wrap";

    const editButton = document.createElement("button");
    editButton.textContent = "✏️ Edit";

    editButton.onclick = () => {
      editingNoteId = note.id;
      $("noteTitle").value = note.title;
      $("noteSubject").value = note.subject;
      $("advancedNoteText").value = note.content;
      $("addNoteBtn").textContent = "Update Note";
      $("cancelEditBtn").style.display = "inline-block";
      $("noteTitle").scrollIntoView({ behavior: "smooth" });
    };

    const deleteButton = document.createElement("button");
    deleteButton.textContent = "🗑️ Delete";

    deleteButton.onclick = () => {
      if (!confirm("Delete this note permanently?")) return;

      studyNotes = studyNotes.filter(
        item => item.id !== note.id
      );

      saveNotesToStorage();
      renderNotes();
      $("advancedNoteStatus").textContent = "Note deleted.";
    };

    const copyButton = document.createElement("button");
    copyButton.textContent = "📋 Copy";

    copyButton.onclick = async () => {
      try {
        await navigator.clipboard.writeText(
          note.title + "\n" + note.subject +
          "\n\n" + note.content
        );
        $("advancedNoteStatus").textContent =
          "Note copied successfully.";
      } catch {
        $("advancedNoteStatus").textContent =
          "Copy is unavailable in this browser.";
      }
    };

    card.append(
      title,
      subject,
      content,
      editButton,
      deleteButton,
      copyButton
    );

    list.appendChild(card);
  });
}

function saveAdvancedNote() {
  const title = $("noteTitle").value.trim();
  const subject = $("noteSubject").value;
  const content = $("advancedNoteText").value.trim();

  if (!title || !content) {
    alert("Enter both a note title and note content.");
    return;
  }

  if (editingNoteId !== null) {
    const note = studyNotes.find(
      item => item.id === editingNoteId
    );

    if (note) {
      note.title = title;
      note.subject = subject;
      note.content = content;
      note.updatedAt = Date.now();
    }

    $("advancedNoteStatus").textContent =
      "Note updated successfully.";
  } else {
    studyNotes.unshift({
      id: Date.now().toString() + Math.random().toString(16).slice(2),
      title,
      subject,
      content,
      createdAt: Date.now(),
      updatedAt: Date.now()
    });

    $("advancedNoteStatus").textContent =
      "New note saved successfully.";
  }

  saveNotesToStorage();
  resetNoteEditor();
  renderNotes();
}

function setupAdvancedNotes() {
  loadNotes();
  createNoteInterface();

  $("addNoteBtn").addEventListener(
    "click",
    saveAdvancedNote
  );

  $("cancelEditBtn").addEventListener("click", () => {
    resetNoteEditor();
  });

  $("noteSearch").addEventListener(
    "input",
    renderNotes
  );

  $("noteFilter").addEventListener(
    "change",
    renderNotes
  );

  renderNotes();
}

// =====================================
// ORIGINAL STUDY NOTES COMPATIBILITY
// =====================================

$("saveNotesBtn").addEventListener("click", () => {
  const text = $("notesText").value;

  localStorage.setItem(OLD_NOTES_KEY, text);

  $("notesStatus").textContent =
    "Your original study notes have been saved.";
});

// Restore previously saved original notes
$("notesText").value =
  localStorage.getItem(OLD_NOTES_KEY) || "";

// =====================================
// ENGINEERING CALCULATOR
// =====================================

function calculateExpression(expression) {
  const tokens = expression.match(
    /\d*\.?\d+|[()+\-*/%^]/g
  );

  if (!tokens || tokens.join("") !== expression.replace(/\s/g, "")) {
    throw new Error("Use a valid arithmetic expression.");
  }

  let position = 0;

  function parseExpression() {
    let value = parseTerm();

    while (tokens[position] === "+" ||
           tokens[position] === "-") {
      const operator = tokens[position++];
      const next = parseTerm();

      value = operator === "+"
        ? value + next
        : value - next;
    }

    return value;
  }

  function parseTerm() {
    let value = parsePower();

    while (["*", "/", "%"].includes(tokens[position])) {
      const operator = tokens[position++];
      const next = parsePower();

      if (next === 0 && operator === "/") {
        throw new Error("Cannot divide by zero.");
      }

      if (operator === "*") value *= next;
      if (operator === "/") value /= next;
      if (operator === "%") value %= next;
    }

    return value;
  }

  function parsePower() {
    let value = parsePrimary();

    if (tokens[position] === "^") {
      position++;
      value = Math.pow(value, parsePower());
    }

    return value;
  }

  function parsePrimary() {
    if (tokens[position] === "-") {
      position++;
      return -parsePrimary();
    }

    if (tokens[position] === "+") {
      position++;
      return parsePrimary();
    }

    if (tokens[position] === "(") {
      position++;
      const value = parseExpression();

      if (tokens[position] !== ")") {
        throw new Error("Missing closing bracket.");
      }

      position++;
      return value;
    }

    const token = tokens[position++];

    if (!token || !/^\d*\.?\d+$/.test(token)) {
      throw new Error("Invalid expression.");
    }

    return Number(token);
  }

  const result = parseExpression();

  if (position !== tokens.length || !Number.isFinite(result)) {
    throw new Error("Invalid calculation.");
  }

  return result;
}

$("calcBtn").addEventListener("click", () => {
  try {
    const expression = $("calcInput").value;
    const result = calculateExpression(expression);

    $("calcResult").textContent = "Answer: " + result;
  } catch (error) {
    $("calcResult").textContent =
      "Calculation error: " + error.message;
  }
});

// =====================================
// DARK MODE
// =====================================

$("themeBtn").addEventListener("click", () => {
  document.body.classList.toggle("dark");

  const isDark =
    document.body.classList.contains("dark");

  localStorage.setItem("eranna_dark_mode", isDark);
  $("themeBtn").textContent = isDark ? "☀️" : "🌙";
});

if (localStorage.getItem("eranna_dark_mode") === "true") {
  document.body.classList.add("dark");
  $("themeBtn").textContent = "☀️";
}

// =====================================
// NAVIGATION TABS
// =====================================

document.querySelectorAll(".tab").forEach(tab => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach(item => {
      item.classList.remove("active");
    });

    document.querySelectorAll(".page").forEach(page => {
      page.classList.remove("active");
    });

    tab.classList.add("active");

    const page = $(tab.dataset.page);
    if (page) page.classList.add("active");
  });
});

// =====================================
// START ERANNA AI V6
// =====================================

loadHistory();
setupAdvancedNotes();

console.log("Eranna AI V6 initialized successfully.");
/* ERANNA AI V6.1 - ENGINEERING STUDY LIBRARY */

(function addEngineeringLibrary() {
  const notesSection = document.getElementById("notes");

  if (!notesSection || !window.engineeringLibrary) return;
  if (document.getElementById("engineeringLibrary")) return;

  const library = document.createElement("div");
  library.id = "engineeringLibrary";
  library.className = "result";

  library.innerHTML = `
    <h2>📚 Engineering Study Library</h2>
    <p>Explore ready-made engineering notes and answers.</p>

    <input id="librarySearch" type="search"
      placeholder="Search subjects or topics...">

    <select id="librarySubject">
      <option value="all">All Subjects</option>
    </select>

    <div id="libraryResults"></div>
  `;

  notesSection.appendChild(library);

  const search = library.querySelector("#librarySearch");
  const subject = library.querySelector("#librarySubject");
  const results = library.querySelector("#libraryResults");

  const subjects = [...new Set(
    window.engineeringLibrary.map(item => item.subject)
  )];

  subjects.forEach(name => {
    const option = document.createElement("option");
    option.value = name;
    option.textContent = name;
    subject.appendChild(option);
  });

  function renderLibrary() {
    const query = search.value.toLowerCase();
    const selectedSubject = subject.value;

    const filtered = window.engineeringLibrary.filter(item => {
      const matchesSearch =
        item.topic.toLowerCase().includes(query) ||
        item.subject.toLowerCase().includes(query) ||
        item.content.toLowerCase().includes(query);

      const matchesSubject =
        selectedSubject === "all" ||
        item.subject === selectedSubject;

      return matchesSearch && matchesSubject;
    });

    results.replaceChildren();

    if (!filtered.length) {
      results.textContent = "No matching study notes found.";
      return;
    }

    filtered.forEach(item => {
      const card = document.createElement("article");
      card.className = "library-card";

      const heading = document.createElement("h3");
      heading.textContent = item.topic;

      const details = document.createElement("p");
      details.textContent = item.subject + " • " + item.type;

      const content = document.createElement("pre");
      content.textContent = item.content;

      const copy = document.createElement("button");
      copy.textContent = "📋 Copy Answer";

      copy.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(item.content);
          copy.textContent = "✓ Copied";
        } catch {
          copy.textContent = "Copy unavailable";
        }
      });

      card.append(heading, details, content, copy);
      results.appendChild(card);
    });
  }

  search.addEventListener("input", renderLibrary);
  subject.addEventListener("change", renderLibrary);

  renderLibrary();
})();
