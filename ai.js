import { pipeline, env } from
  "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1";

const $ = id => document.getElementById(id);

env.allowLocalModels = false;
env.useBrowserCache = true;

let generator = null;
let loadingModel = null;
let chatHistory = JSON.parse(localStorage.getItem("erannaChat") || "[]");

const SYSTEM_PROMPT = `You are Eranna AI, a helpful engineering student assistant.
Explain concepts in simple language.
Use headings, bullet points and examples.
For exam answers, use clear 5-mark or 10-mark formats.
For programming, explain code step by step.
Never invent facts. If uncertain, say so.`;

function addMessage(text, sender) {
  const message = document.createElement("div");
  message.className = "message " + sender;
  message.textContent = text;
  $("chatBox").appendChild(message);
  $("chatBox").scrollTop = $("chatBox").scrollHeight;
}

function saveHistory() {
  localStorage.setItem("erannaChat", JSON.stringify(chatHistory));
}

function showResult(id, text) {
  $(id).textContent = text;
}

async function loadAI() {
  if (generator) return generator;
  if (loadingModel) return loadingModel;

  loadingModel = (async () => {
    addMessage(
      "Loading Eranna AI model. The first download may take some time. Please keep this page open.",
      "bot"
    );

    generator = await pipeline(
      "text-generation",
      "onnx-community/SmolLM2-135M-Instruct-ONNX-MHA",
      { dtype: "q4" }
    );

    return generator;
  })();

  try {
    return await loadingModel;
  } catch (error) {
    generator = null;
    throw error;
  } finally {
    loadingModel = null;
  }
}

async function generateAI(question) {
  const model = await loadAI();

  const messages = [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: question }
  ];

  const result = await model(messages, {
    max_new_tokens: 220,
    do_sample: false
  });

  const generated = result[0].generated_text;

  if (Array.isArray(generated)) {
    return generated[generated.length - 1].content;
  }

  return String(generated);
}

async function askAI(question) {
  const button = $("askBtn");
  button.disabled = true;
  button.textContent = "Thinking...";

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
    addMessage(
      "AI could not start. Check your internet connection, reload the page and try again. Details: " +
      error.message,
      "bot"
    );
  } finally {
    button.disabled = false;
    button.textContent = "Ask AI";
  }
}

$("askBtn").addEventListener("click", () => {
  const question = $("question").value.trim();
  if (!question) return alert("Enter a question first.");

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
  addMessage("Chat cleared. Ask a new question!", "bot");
});

function switchPage(page) {
  document.querySelectorAll(".page").forEach(element =>
    element.classList.remove("active")
  );
  document.querySelectorAll(".tab").forEach(element =>
    element.classList.remove("active")
  );

  $(page).classList.add("active");
  document.querySelector(`[data-page="${page}"]`).classList.add("active");
}

document.querySelectorAll(".tab").forEach(button => {
  button.addEventListener("click", () => switchPage(button.dataset.page));
});

// Exam preparation
$("examBtn").addEventListener("click", async () => {
  const subject = $("subject").value.trim();
  const topic = $("topic").value.trim();
  const type = $("examType").value;

  if (!subject || !topic) return alert("Enter subject and topic.");

  const button = $("examBtn");
  button.disabled = true;
  showResult("examResult", "Preparing your exam material...");

  try {
    const answer = await generateAI(
      `Subject: ${subject}. Topic: ${topic}. Create ${type}. 
       Explain in simple engineering student language.`
    );
    showResult("examResult", answer);
  } catch (error) {
    showResult("examResult", "AI error: " + error.message);
  } finally {
    button.disabled = false;
  }
});

// Coding assistant
$("codeBtn").addEventListener("click", async () => {
  const language = $("language").value;
  const problem = $("codeQuestion").value.trim();

  if (!problem) return alert("Describe your coding problem.");

  const button = $("codeBtn");
  button.disabled = true;
  showResult("codeResult", "Solving your coding question...");

  try {
    const answer = await generateAI(
      `Help me with ${language} programming.
       Explain this problem and provide corrected code if appropriate:
       ${problem}`
    );
    showResult("codeResult", answer);
  } catch (error) {
    showResult("codeResult", "AI error: " + error.message);
  } finally {
    button.disabled = false;
  }
});

// Study notes
$("notesText").value = localStorage.getItem("erannaNotes") || "";

$("saveNotesBtn").addEventListener("click", () => {
  localStorage.setItem("erannaNotes", $("notesText").value);
  $("notesStatus").textContent = "Notes saved on this device!";
});

// Safe basic arithmetic calculator
$("calcBtn").addEventListener("click", () => {
  const expression = $("calcInput").value.trim();

  if (!/^[0-9+\-*/().%\s]+$/.test(expression)) {
    return showResult("calcResult", "Only basic arithmetic is supported.");
  }

  try {
    const answer = Function('"use strict";return (' + expression + ')')();

    showResult(
      "calcResult",
      Number.isFinite(answer) ? String(answer) : "Invalid calculation."
    );
  } catch {
    showResult("calcResult", "Invalid expression.");
  }
});

// Dark mode
$("themeBtn").addEventListener("click", () => {
  document.body.classList.toggle("dark");
});

// Voice input
$("voiceBtn").addEventListener("click", () => {
  const Recognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!Recognition) {
    return alert("Voice input is not supported in this browser.");
  }

  const recognition = new Recognition();
  recognition.lang = "en-IN";

  recognition.onresult = event => {
    $("question").value = event.results[0][0].transcript;
  };

  recognition.start();
});

// PDF selection placeholder
$("readPdfBtn").addEventListener("click", () => {
  const file = $("pdfFile").files[0];

  if (!file) return alert("Choose a PDF first.");

  showResult(
    "pdfResult",
    "Selected: " + file.name +
    "\nPDF text extraction is the next upgrade."
  );
});

// Restore saved notes and previous chat
addMessage("Welcome to Eranna AI Advanced V4!", "bot");

if (chatHistory.length) {
  addMessage("Previous conversations are saved on this device.", "bot");
}
