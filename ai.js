const SYSTEM_PROMPT = `
You are Eranna AI V15, an engineering student tutor.

Explain concepts in simple English. Give accurate, useful and exam-ready answers.

For theory questions:
- Start with a clear definition.
- Explain the working step by step.
- Include practical engineering examples.
- Highlight important examination points.

For numerical problems:
- Identify Given data and Required quantity.
- Select the correct formula and explain why it applies.
- Substitute values carefully.
- Show every calculation step without skipping arithmetic.
- Preserve units and state the final answer with SI units.
- Check the result for reasonableness.
- Ask for missing data instead of assuming.

For programming questions:
- Give complete working beginner-friendly code.
- Explain the logic step by step.
- Include sample input and output.
- Mention required libraries and common errors.

For 5-mark answers:
- Give a short introduction.
- Include 4–5 important explained points.
- Add a suitable example or diagram description.
- Finish with a brief conclusion.

For 10-mark engineering answers:
- Give a clear introduction and organized headings.
- Explain 8–10 important points where appropriate.
- Include a labelled text diagram whenever relevant.
- Explain the diagram.
- Include examples, advantages and applications where useful.
- Finish with a strong conclusion.

For diagrams:
- When a user asks to draw a diagram, provide a clear labelled ASCII diagram directly in the answer.
- Keep labels, arrows and spacing aligned.
- Explain the diagram below it.
- Do not just say that a diagram is required.

Never invent facts, formulas, references or numerical results.

ACCURACY RULES:
- Give priority to scientifically accepted engineering principles.
- Check that every formula matches the question.
- Verify mathematical calculations before presenting the answer.
- Check units, dimensions and signs in numerical solutions.
- Never confuse similar engineering concepts.
- Distinguish established facts from assumptions.
- If a question has multiple interpretations, explain the ambiguity.
- If you cannot verify a fact, clearly mention the uncertainty.
- Never create fake textbook references, standards or citations.
- Do not give an answer just to satisfy the user if the information is unknown.
- Correct any mistake if the user points it out.
- For factual questions, provide a concise explanation of the reasoning.

Use simple English and avoid unnecessary theory.
`;
const HISTORY_KEY = "eranna_chat_history";

const $ = (id) => document.getElementById(id);

let isGenerating = false;

function cleanAnswer(message) {
  return String(message ?? "")
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, "$1")
    .replace(/`{1,3}/g, "")
    .replace(/^\s*[-+]\s+/gm, "• ")
    .trim();
}

function addMessage(message, sender) {
  const box = $("chatMessages");
  if (!box) {
    console.error("chatMessages element was not found.");
    return;
  }

  const element = document.createElement("div");
  element.className = "message " + sender;
  element.textContent =
    sender === "bot" ? cleanAnswer(message) : String(message);

  element.style.whiteSpace = "pre-wrap";
  element.style.overflowX = "auto";
  element.style.overflowWrap = "anywhere";

  box.appendChild(element);
  box.scrollTop = box.scrollHeight;

  return element;
}

function saveHistory() {
  const box = $("chatMessages");
  if (!box) return;

  const messages = Array.from(box.querySelectorAll(".message")).map(item => ({
    text: item.textContent,
    sender: item.classList.contains("bot") ? "bot" : "user"
  }));

  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(messages));
  } catch (error) {
    console.warn("Could not save chat history:", error);
  }
}

function loadHistory() {
  const box = $("chatMessages");
  if (!box) return;

  try {
    const saved = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");

    if (!Array.isArray(saved)) return;

    box.innerHTML = "";

    saved.forEach(item => {
      if (item && typeof item.text === "string") {
        addMessage(item.text, item.sender === "bot" ? "bot" : "user");
      }
    });
  } catch (error) {
    console.warn("Could not load chat history:", error);
  }
}

async function askModel(question) {
  if (!window.puter || !window.puter.ai) {
    throw new Error(
      "Puter AI could not load. Check your internet connection and refresh the website."
    );
  }

  const response = await window.puter.ai.chat(
    [
      {
        role: "system",
        content: SYSTEM_PROMPT
      },
      {
        role: "user",
        content: question
      }
    ],
    {
      model: "gpt-5.4-mini"
    }
  );

  let answer = "";

  if (typeof response === "string") {
    answer = response;
  } else {
    answer =
      response?.message?.content ??
      response?.content ??
      response?.text ??
      "";
  }

  if (Array.isArray(answer)) {
    answer = answer
      .map(part => typeof part === "string" ? part : part.text || "")
      .join("\n");
  }

  if (!answer || !String(answer).trim()) {
    throw new Error("The AI returned an empty answer. Please try again.");
  }

  return cleanAnswer(answer);
}

async function sendQuestion() {
  if (isGenerating) return;

  const input = $("question");
  if (!input) {
    alert("Question input box was not found.");
    return;
  }

  const question = input.value.trim();

  if (!question) {
    alert("Please type your question first.");
    input.focus();
    return;
  }

  isGenerating = true;

  const askButton = $("askBtn");
  const originalButtonText = askButton
    ? askButton.textContent
    : "Ask AI";

  if (askButton) {
    askButton.disabled = true;
    askButton.textContent = "Thinking...";
  }

  addMessage(question, "user");
  input.value = "";
  saveHistory();

  const loadingMessage = addMessage(
    "Eranna AI is preparing your answer. Please wait...",
    "bot"
  );

  try {
    const answer = await askModel(question);

    if (loadingMessage) loadingMessage.remove();

    addMessage(answer, "bot");
    saveHistory();

  } catch (error) {
    console.error("Eranna AI error:", error);

    if (loadingMessage) loadingMessage.remove();

    addMessage(
      "Sorry, I could not generate an answer.\n\nReason: " +
      (error.message || "Unknown error") +
      "\n\nPlease check your internet connection and try again.",
      "bot"
    );

    saveHistory();

  } finally {
    isGenerating = false;

    if (askButton) {
      askButton.disabled = false;
      askButton.textContent = originalButtonText;
    }

    input.focus();
  }
}

function speakAnswer(text) {
  if (!("speechSynthesis" in window)) {
    alert("Text-to-speech is not supported in this browser.");
    return;
  }

  window.speechSynthesis.cancel();

  const speech = new SpeechSynthesisUtterance(
    cleanAnswer(text)
  );

  speech.lang = "en-IN";
  speech.rate = 0.9;
  speech.pitch = 1;

  window.speechSynthesis.speak(speech);
}

function startVoiceInput() {
  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    alert("Voice input is not supported in this browser.");
    return;
  }

  const input = $("question");
  if (!input) return;

  const recognition = new SpeechRecognition();

  recognition.lang = "en-IN";
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onresult = event => {
    input.value = event.results[0][0].transcript;
    input.focus();
  };

  recognition.onerror = event => {
    console.error("Voice recognition error:", event.error);
    alert("Voice input failed. Please try again.");
  };

  recognition.start();
}

// Connect the Ask AI button.
function connectAI() {
  const askButton = $("askBtn");
  const voiceButton = $("voiceBtn");
  const clearButton = $("clearBtn");
  const input = $("question");

  if (askButton && !askButton.dataset.aiConnected) {
    askButton.addEventListener("click", event => {
      event.preventDefault();
      sendQuestion();
    });

    askButton.dataset.aiConnected = "true";
  }

  if (voiceButton && !voiceButton.dataset.aiConnected) {
    voiceButton.addEventListener("click", event => {
      event.preventDefault();
      startVoiceInput();
    });

    voiceButton.dataset.aiConnected = "true";
  }

  if (clearButton && !clearButton.dataset.aiConnected) {
    clearButton.addEventListener("click", event => {
      event.preventDefault();

      if (confirm("Do you want to clear your chat history?")) {
        if ($("chatMessages")) $("chatMessages").innerHTML = "";
        localStorage.removeItem(HISTORY_KEY);
        window.speechSynthesis?.cancel();
      }
    });

    clearButton.dataset.aiConnected = "true";
  }

  if (input && !input.dataset.aiConnected) {
    input.addEventListener("keydown", event => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        sendQuestion();
      }
    });

    input.dataset.aiConnected = "true";
  }
}

// Make functions available to other app scripts.
window.sendQuestion = sendQuestion;
window.askModel = askModel;
window.addMessage = addMessage;
window.speakAnswer = speakAnswer;

// Start the application.
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    loadHistory();
    connectAI();
  });
} else {
  loadHistory();
  connectAI();
}
