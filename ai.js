import { pipeline, env } from
  "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1";

const $ = id => document.getElementById(id);

env.allowLocalModels = false;
env.useBrowserCache = true;
env.backends.onnx.wasm.numThreads = 1;

let generator = null;
let loadingModel = null;
let chatHistory = JSON.parse(localStorage.getItem("erannaChat") || "[]");

const SYSTEM_PROMPT = `You are Eranna AI, a helpful engineering student assistant.
Explain concepts in simple language.
Use headings, bullet points and examples.
For exams, use clear 5-mark and 10-mark formats.
For programming, explain code step by step.
Never invent facts. If uncertain, say so.`;

function addMessage(text, sender) {
  const message = document.createElement("div");
  message.className = "message " + sender;
  message.textContent = text;

  $("chatBox").appendChild(message);
  $("chatBox").scrollTop = $("chatBox").scrollHeight;

  if (sender === "bot" && "speechSynthesis" in window) {
    const speakButton = document.createElement("button");
    speakButton.textContent = "🔊 Listen";
    speakButton.className = "speak-button";

    speakButton.onclick = () => {
      window.speechSynthesis.cancel();

      const speech = new SpeechSynthesisUtterance(text);
      speech.lang = "en-IN";
      speech.rate = 1;
      speech.pitch = 1;

      window.speechSynthesis.speak(speech);
    };

    message.appendChild(speakButton);
  }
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
    try {
      addMessage("Preparing Eranna AI. Please wait...", "bot");

      const model = await pipeline(
        "text-generation",
        "onnx-community/SmolLM2-135M-Instruct-ONNX-MHA",
        {
          dtype: "q4",
          device: "wasm"
        }
      );

      generator = model;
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

async function generateAI(question) {
  const model = await loadAI();

  const cleanQuestion = String(question).trim().slice(0, 2000);

  if (!cleanQuestion) {
    return "Please enter a question.";
  }

  const messages = [
    {
      role: "system",
      content: SYSTEM_PROMPT
    },
    {
      role: "user",
      content: cleanQuestion
    }
  ];

  const result = await model(messages, {
    max_new_tokens: 120,
    do_sample: false
  });

  const generated = result[0].generated_text;

  if (Array.isArray(generated)) {
    return generated[generated.length - 1].content;
  }

  return String(generated);
}

// Navigation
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

// AI chat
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
    addMessage("AI error: " + error.message, "bot");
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
  addMessage("Chat cleared!", "bot");
});

// Exam preparation
$("examBtn").addEventListener("click", async () => {
  const subject = $("subject").value.trim();
  const topic = $("topic").value.trim();

  if (!subject || !topic) return alert("Enter subject and topic.");

  $("examBtn").disabled = true;
  showResult("examResult", "Preparing exam material...");

  try {
    const answer = await generateAI(
      `Prepare ${$("examType").value} for ${subject}, topic ${topic}.
       Use simple language and accurate information.`
    );

    showResult("examResult", answer);
  } catch (error) {
    showResult("examResult", "AI error: " + error.message);
  } finally {
    $("examBtn").disabled = false;
  }
});

// Coding assistant
$("codeBtn").addEventListener("click", async () => {
  const problem = $("codeQuestion").value.trim();

  if (!problem) return alert("Describe your coding problem.");

  $("codeBtn").disabled = true;
  showResult("codeResult", "Solving your question...");

  try {
    const answer = await generateAI(
      `Help me with ${$("language").value} programming.
       Explain the problem and give example code if appropriate:
       ${problem}`
    );

    showResult("codeResult", answer);
  } catch (error) {
    showResult("codeResult", "AI error: " + error.message);
  } finally {
    $("codeBtn").disabled = false;
  }
});

// Study notes
$("notesText").value = localStorage.getItem("erannaNotes") || "";

$("saveNotesBtn").addEventListener("click", () => {
  localStorage.setItem("erannaNotes", $("notesText").value);
  $("notesStatus").textContent = "Notes saved on this device!";
});

// Calculator
$("calcBtn").addEventListener("click", () => {
  const expression = $("calcInput").value.trim();

  if (!/^[0-9+\-*/().%\s]+$/.test(expression)) {
    return showResult("calcResult", "Enter a valid arithmetic expression.");
  }

  try {
    const result = Function('"use strict";return (' + expression + ')')();
    showResult("calcResult",
      Number.isFinite(result) ? String(result) : "Invalid calculation."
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

// PDF reader and AI summarizer
$("readPdfBtn").addEventListener("click", async () => {
  const file = $("pdfFile").files[0];

  if (!file) return alert("Choose a PDF first.");

  if (file.type !== "application/pdf") {
    return alert("Please select a PDF file.");
  }

  const button = $("readPdfBtn");
  button.disabled = true;

  try {
    showResult("pdfResult", "Opening PDF reader...");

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

    for (let pageNumber = 1;
         pageNumber <= Math.min(pdf.numPages, 30);
         pageNumber++) {

      showResult(
        "pdfResult",
        `Reading PDF page ${pageNumber} of ${pdf.numPages}...`
      );

      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();

      const pageText = content.items
        .map(item => item.str || "")
        .join(" ");

      fullText += `\nPage ${pageNumber}:\n${pageText}\n`;

      if (fullText.length > 12000) break;
    }

    if (!fullText.trim()) {
      throw new Error("No readable text found in this PDF.");
    }

    showResult(
      "pdfResult",
      "PDF text extracted successfully. Generating summary..."
    );

    const summary = await generateAI(
      `Summarise this engineering study document.
       Include important concepts, definitions, formulas and exam points.
       Use simple language.
       Document text:\n${fullText.slice(0, 10000)}`
    );

    showResult(
      "pdfResult",
      `PDF: ${file.name}\nPages: ${pdf.numPages}\n\nAI SUMMARY:\n${summary}`
    );

    $("notesText").value =
      $("notesText").value +
      "\n\n--- PDF SUMMARY: " + file.name + " ---\n" + summary;

  } catch (error) {
    console.error(error);
    showResult("pdfResult", "PDF error: " + error.message);
  } finally {
    button.disabled = false;
  }
});

// Restore notes and welcome message
addMessage("Welcome to Eranna AI Advanced V4!", "bot");

if (chatHistory.length) {
  addMessage(
    `${chatHistory.length} previous conversations are saved on this device.`,
    "bot"
  );
}
