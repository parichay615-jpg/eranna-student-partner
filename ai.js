// =====================================
// ERANNA AI V7 - CONFIGURATION
// =====================================

const $ = id => document.getElementById(id);

const SYSTEM_PROMPT = `
You are Eranna AI V7, an engineering student tutor.
Use simple English and explain step by step.
For exam answers, use clear headings and examples.
For numerical problems, show formulas, SI units and calculations.
For programming, provide beginner-friendly code.
Never invent facts.
`;

let chatHistory = [];

const NOTES_KEY = "eranna_v7_notes";
const OLD_NOTES_KEY = "eranna_notes";
const HISTORY_KEY = "eranna_chat_history";

// =====================================
// BACKGROUND AI WORKER
// =====================================

let aiWorker = null;
let workerRequestId = 0;
const workerRequests = new Map();

function getAIWorker() {
  if (aiWorker) return aiWorker;

  aiWorker = new Worker("./ai-worker.js", {
    type: "module"
  });

  aiWorker.onmessage = event => {
    const { id, type, answer, message } = event.data;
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

  aiWorker.onerror = () => {
    workerRequests.forEach(request => {
      request.reject(new Error("AI worker failed."));
    });

    workerRequests.clear();
    aiWorker.terminate();
    aiWorker = null;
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
      question:
        SYSTEM_PROMPT +
        "\n\nUser: " + cleanQuestion +
        "\nAssistant:"
    });
  });
}

// =====================================
// CHAT HISTORY
// =====================================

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
}

function saveHistory() {
  localStorage.setItem(
    HISTORY_KEY,
    JSON.stringify(chatHistory)
  );
}

// =====================================
// CHAT MESSAGES
// =====================================

function addMessage(text, sender) {
  const box = $("chatBox");
  if (!box) return;

  const message = document.createElement("div");
  message.className = "message " + sender;
  message.textContent = text;

  if (sender === "bot" && "speechSynthesis" in window) {
    const speakButton = document.createElement("button");
    speakButton.textContent = "🔊 Listen";

    speakButton.onclick = () => {
      speechSynthesis.cancel();

      const speech = new SpeechSynthesisUtterance(text);
      speech.lang = "en-IN";
      speechSynthesis.speak(speech);
    };

    message.appendChild(speakButton);
  }

  box.appendChild(message);
  box.scrollTop = box.scrollHeight;
}

// =====================================
// ASK AI
// =====================================

async function askAI(question) {
  const button = $("askBtn");
  const input = $("question");

  if (!button || !input || button.disabled) return;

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

if ($("askBtn")) {
  $("askBtn").addEventListener("click", () => {
    const question = $("question").value.trim();

    if (!question) {
      alert("Enter a question first.");
      return;
    }

    addMessage(question, "user");
    $("question").value = "";
    askAI(question);
  });
}

if ($("question")) {
  $("question").addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      $("askBtn")?.click();
    }
  });
}

if ($("clearBtn")) {
  $("clearBtn").addEventListener("click", () => {
    chatHistory = [];
    saveHistory();

    $("chatBox")?.replaceChildren();
    addMessage("Chat cleared!", "bot");
  });
}
// =====================================
// VOICE ASSISTANT
// =====================================

if ($("voiceBtn")) {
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
      alert("Voice recognition failed.");
    };

    recognition.start();
  });
}

// =====================================
// EXAM PREPARATION
// =====================================

if ($("examBtn")) {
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
        `Subject: ${subject}.
         Topic: ${topic}.
         Prepare a ${type} engineering exam answer.
         Include definitions, explanations, formulas,
         SI units and examples where relevant.`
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
}

// =====================================
// CODING ASSISTANT
// =====================================

if ($("codeBtn")) {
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
        `Act as a beginner-friendly ${language} tutor.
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
}

// =====================================
// PDF READER
// =====================================

if ($("readPdfBtn")) {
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
        throw new Error("No selectable text found in PDF.");
      }

      const summary = await generateAI(
        "Summarize these study materials with important points:\n" +
        fullText.slice(0, 4000)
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
}
// =====================================
// ERANNA AI V7 - ADVANCED NOTES
// =====================================

let studyNotes = [];
let editingNoteId = null;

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
  if (!section) return;

  const wrapper = document.createElement("div");
  wrapper.id = "advancedNotes";

  wrapper.innerHTML = `
    <hr>
    <h3>📚 Advanced Engineering Notes</h3>

    <input id="noteTitle" placeholder="Note title">

    <select id="noteSubject">
      <option>General</option>
      <option>Engineering Mathematics</option>
      <option>Engineering Physics</option>
      <option>Engineering Chemistry</option>
      <option>C Programming</option>
      <option>Python</option>
      <option>Basic Electrical Engineering</option>
      <option>Mechanical Engineering</option>
      <option>Other</option>
    </select>

    <textarea id="advancedNoteText"
      placeholder="Write your notes here..."></textarea>

    <button id="addNoteBtn">Save New Note</button>
    <button id="cancelEditBtn" style="display:none">
      Cancel Editing
    </button>

    <p id="advancedNoteStatus"></p>

    <h3>My Saved Notes</h3>

    <input id="noteSearch" placeholder="Search notes...">

    <select id="noteFilter">
      <option value="All">All Subjects</option>
      <option>General</option>
      <option>Engineering Mathematics</option>
      <option>Engineering Physics</option>
      <option>Engineering Chemistry</option>
      <option>C Programming</option>
      <option>Python</option>
      <option>Basic Electrical Engineering</option>
      <option>Mechanical Engineering</option>
      <option>Other</option>
    </select>

    <div id="savedNotesList"></div>
  `;

  section.appendChild(wrapper);
}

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
  if (!list) return;

  const search = $("noteSearch").value.toLowerCase();
  const filter = $("noteFilter").value;

  list.replaceChildren();

  const filtered = studyNotes.filter(note => {
    const matchesSearch =
      note.title.toLowerCase().includes(search) ||
      note.content.toLowerCase().includes(search) ||
      note.subject.toLowerCase().includes(search);

    return matchesSearch &&
      (filter === "All" || note.subject === filter);
  });

  if (!filtered.length) {
    list.textContent = "No matching notes found.";
    return;
  }

  filtered.forEach(note => {
    const card = document.createElement("div");
    card.className = "note-card";

    const title = document.createElement("h3");
    title.textContent = note.title;

    const subject = document.createElement("p");
    subject.textContent = "Subject: " + note.subject;

    const content = document.createElement("p");
    content.textContent = note.content;
    content.style.whiteSpace = "pre-wrap";

    const edit = document.createElement("button");
    edit.textContent = "✏️ Edit";

    edit.onclick = () => {
      editingNoteId = note.id;
      $("noteTitle").value = note.title;
      $("noteSubject").value = note.subject;
      $("advancedNoteText").value = note.content;

      $("addNoteBtn").textContent = "Update Note";
      $("cancelEditBtn").style.display = "inline-block";
      $("noteTitle").scrollIntoView({ behavior: "smooth" });
    };

    const remove = document.createElement("button");
    remove.textContent = "🗑️ Delete";

    remove.onclick = () => {
      if (!confirm("Delete this note?")) return;

      studyNotes = studyNotes.filter(
        item => item.id !== note.id
      );

      saveNotesToStorage();
      renderNotes();
    };

    const copy = document.createElement("button");
    copy.textContent = "📋 Copy";

    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(
          note.title + "\n" + note.content
        );

        $("advancedNoteStatus").textContent = "Note copied!";
      } catch {
        $("advancedNoteStatus").textContent = "Copy unavailable.";
      }
    };

    card.append(title, subject, content, edit, remove, copy);
    list.appendChild(card);
  });
}

function saveAdvancedNote() {
  const title = $("noteTitle").value.trim();
  const subject = $("noteSubject").value;
  const content = $("advancedNoteText").value.trim();

  if (!title || !content) {
    alert("Enter a title and note content.");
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
  } else {
    studyNotes.unshift({
      id: Date.now().toString(),
      title,
      subject,
      content,
      createdAt: Date.now()
    });
  }

  saveNotesToStorage();
  resetNoteEditor();
  renderNotes();

  $("advancedNoteStatus").textContent =
    "Note saved successfully!";
}

function setupAdvancedNotes() {
  loadNotes();
  createNoteInterface();

  if (!$("addNoteBtn")) return;

  $("addNoteBtn").addEventListener(
    "click",
    saveAdvancedNote
  );

  $("cancelEditBtn").addEventListener("click", resetNoteEditor);
  $("noteSearch").addEventListener("input", renderNotes);
  $("noteFilter").addEventListener("change", renderNotes);

  renderNotes();
}
