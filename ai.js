const $ = (id) => document.getElementById(id);

let chatHistory = JSON.parse(localStorage.getItem("erannaChat") || "[]");

function addMessage(text, sender) {
  const box = $("chatBox");
  const message = document.createElement("div");
  message.className = "message " + sender;
  message.textContent = text;
  box.appendChild(message);
  box.scrollTop = box.scrollHeight;
}

function saveHistory() {
  localStorage.setItem("erannaChat", JSON.stringify(chatHistory));
}

function showResult(id, text) {
  $(id).textContent = text;
}

function switchPage(page) {
  document.querySelectorAll(".page").forEach(p => p.classList.remove("active"));
  document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
  $(page).classList.add("active");
  document.querySelector(`[data-page="${page}"]`).classList.add("active");
}

document.querySelectorAll(".tab").forEach(button => {
  button.addEventListener("click", () => switchPage(button.dataset.page));
});

// Local study assistant: does not require an API key.
function studyAnswer(question) {
  const q = question.toLowerCase();

  const answers = [
    {
      words: ["ohm", "resistance", "voltage", "current"],
      answer: "Ohm's Law states that voltage is directly proportional to current when temperature remains constant.\n\nFormula: V = IR\nV = Voltage (volts)\nI = Current (amperes)\nR = Resistance (ohms)\n\nExample: If I = 2 A and R = 5 Ω, then V = 2 × 5 = 10 V."
    },
    {
      words: ["newton", "force", "motion"],
      answer: "Newton's Second Law states that force equals mass multiplied by acceleration.\n\nFormula: F = ma\nF = Force (N)\nm = Mass (kg)\na = Acceleration (m/s²)\n\nExample: A 2 kg object accelerating at 3 m/s² experiences 6 N of force."
    },
    {
      words: ["photosynthesis"],
      answer: "Photosynthesis is the process by which green plants prepare food using sunlight, carbon dioxide and water.\n\nEquation: 6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂\n\nIt takes place mainly in the chloroplasts."
    },
    {
      words: ["python", "programming language"],
      answer: "Python is a high-level, interpreted programming language known for its simple syntax.\n\nExample:\nname = input('Enter your name: ')\nprint('Hello', name)\n\nImportant concepts include variables, data types, conditions, loops and functions."
    },
    {
      words: ["c programming", "pointer", "array"],
      answer: "In C programming:\n\nAn array stores multiple values of the same data type.\nA pointer stores the memory address of another variable.\n\nExample:\nint a = 10;\nint *p = &a;\n\nHere, p stores the address of a."
    },
    {
      words: ["machine learning", "artificial intelligence", " ai "],
      answer: "Artificial Intelligence (AI) is the ability of computer systems to perform tasks that normally require human intelligence.\n\nMachine Learning is a branch of AI in which systems learn patterns from data.\n\nApplications include image recognition, recommendations and language processing."
    }
  ];

  for (const item of answers) {
    if (item.words.some(word => q.includes(word))) return item.answer;
  }

  return "I can help with engineering concepts, formulas, programming and exam preparation.\n\nI don't have a connected advanced language model yet, so I cannot generate a reliable answer to every question. Try asking about Ohm's Law, Newton's Laws, Python, C programming or AI.";
}

function askAI(question) {
  const answer = studyAnswer(question);
  addMessage(answer, "bot");
  chatHistory.push({ question, answer, time: Date.now() });
  saveHistory();
}

$("askBtn").addEventListener("click", () => {
  const question = $("question").value.trim();
  if (!question) return alert("Please enter a question.");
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
  addMessage("Chat cleared. Ask me a new question!", "bot");
});

$("examBtn").addEventListener("click", () => {
  const subject = $("subject").value.trim();
  const topic = $("topic").value.trim();
  const type = $("examType").value;
  if (!subject || !topic) return alert("Enter subject and topic.");

  const prompt = `Prepare ${type} for ${subject}, topic: ${topic}.`;
  showResult("examResult", prompt + "\n\n" + studyAnswer(topic + " " + subject));
});

$("codeBtn").addEventListener("click", () => {
  const language = $("language").value;
  const problem = $("codeQuestion").value.trim();
  if (!problem) return alert("Describe your coding problem.");

  showResult("codeResult",
    "Language: " + language + "\nProblem: " + problem +
    "\n\nThis version provides basic study guidance only. A full code-generating AI model is not connected yet.");
});

$("saveNotesBtn").addEventListener("click", () => {
  localStorage.setItem("erannaNotes", $("notesText").value);
  $("notesStatus").textContent = "Notes saved on this device!";
});

$("notesText").value = localStorage.getItem("erannaNotes") || "";

$("calcBtn").addEventListener("click", () => {
  const expression = $("calcInput").value.trim();
  if (!/^[0-9+\-*/().%\s]+$/.test(expression)) {
    return showResult("calcResult", "Enter a valid arithmetic expression.");
  }

  try {
    const result = Function('"use strict"; return (' + expression + ')')();
    showResult("calcResult", Number.isFinite(result) ? String(result) : "Invalid calculation.");
  } catch {
    showResult("calcResult", "Invalid expression.");
  }
});

$("themeBtn").addEventListener("click", () => {
  document.body.classList.toggle("dark");
});

$("voiceBtn").addEventListener("click", () => {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) return alert("Voice recognition is not supported in this browser.");

  const recognition = new SpeechRecognition();
  recognition.lang = "en-IN";
  recognition.onresult = event => {
    $("question").value = event.results[0][0].transcript;
  };
  recognition.start();
});

$("readPdfBtn").addEventListener("click", () => {
  const file = $("pdfFile").files[0];
  if (!file) return alert("Choose a PDF first.");
  showResult("pdfResult", "PDF selected: " + file.name +
    "\nPDF text extraction will be added in a later upgrade.");
});

addMessage("Welcome back! Your chat history is saved on this device.", "bot");
