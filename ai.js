import { pipeline } from
  "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2";

const MODEL = "onnx-community/Qwen2.5-0.5B-Instruct";

const statusBox = document.getElementById("ai-status");
const chatBox = document.getElementById("ai-chat");
const questionBox = document.getElementById("ai-question");
const sendButton = document.getElementById("ai-send");
const modeBox = document.getElementById("answerMode");
const clearButton = document.getElementById("clear-chat");

let generator = null;
let loadingPromise = null;
let busy = false;
let history = [];

function addMessage(text, type) {
  const item = document.createElement("div");
  item.className = type === "user"
    ? "user-message"
    : "ai-message";

  item.textContent = text;
  chatBox.appendChild(item);
  chatBox.scrollTop = chatBox.scrollHeight;
  return item;
}

async function loadAI() {
  if (generator) return generator;
  if (loadingPromise) return loadingPromise;

  statusBox.textContent =
    "Downloading AI model. First download may be large. Please wait.";

  loadingPromise = pipeline(
    "text-generation",
    MODEL,
    { dtype: "q4" }
  );

  try {
    generator = await loadingPromise;
    statusBox.textContent = "Eranna AI is ready!";
    return generator;
  } catch (error) {
    loadingPromise = null;
    statusBox.textContent =
      "Model could not load. Check internet and try again.";
    throw error;
  }
}

function getInstructions(mode) {
  if (mode === "simple") {
    return "Explain in very simple English, step by step, with an easy example.";
  }

  if (mode === "exam") {
    return "Write an exam-ready answer with definition, headings, important points, examples and conclusion. Use a suitable length for an engineering student.";
  }

  if (mode === "short") {
    return "Give a concise and direct answer. Include only the most important points.";
  }

  return "Give a detailed, accurate, well-organized explanation. Use headings, steps, examples, formulas and practical applications when useful.";
}

async function askAI() {
  const question = questionBox.value.trim();

  if (!question || busy) return;

  busy = true;
  sendButton.disabled = true;

  addMessage(question, "user");
  questionBox.value = "";

  const answerBox = addMessage("Thinking...", "ai");

  try {
    const ai = await loadAI();

    statusBox.textContent = "Preparing your answer...";

    const systemPrompt =
      "You are Eranna AI, a helpful and honest engineering student tutor. " +
      "Answer questions in clear English. Help with engineering, mathematics, " +
      "science, programming and general learning. " +
      "Show calculations step by step when needed. " +
      "Check units in numerical problems. " +
      "Never invent facts, formulas or references. " +
      "If information is uncertain, clearly say so. " +
      getInstructions(modeBox.value);

    const recentHistory = history.slice(-4);

    let prompt =
      "<|im_start|>system\n" +
      systemPrompt +
      "<|im_end|>\n";

    for (const item of recentHistory) {
      prompt +=
        "<|im_start|>user\n" + item.question +
        "<|im_end|>\n" +
        "<|im_start|>assistant\n" + item.answer +
        "<|im_end|>\n";
    }

    prompt +=
      "<|im_start|>user\n" +
      question +
      "<|im_end|>\n" +
      "<|im_start|>assistant\n";

    statusBox.textContent = "Generating your answer...";

    const result = await ai(prompt, {
      max_new_tokens: 220,
      do_sample: false,
      return_full_text: false
    });

    let answer = result?.[0]?.generated_text;

    if (typeof answer !== "string") {
      answer = "";
    }

    answer = answer
      .replace(/<\|im_end\|>/g, "")
      .replace(/<\|endoftext\|>/g, "")
      .trim();

    if (!answer) {
      answer = "I couldn't generate an answer. Please try again.";
    }

    answerBox.textContent = answer;

    history.push({ question, answer });
    history = history.slice(-6);

    statusBox.textContent = "Answer generated successfully.";

  } catch (error) {
    console.error("Eranna AI error:", error);

    answerBox.textContent =
      "Sorry, I could not generate your answer. " +
      "Check your internet connection and try again.";

    statusBox.textContent = "AI error. Please try again.";
  } finally {
    busy = false;
    sendButton.disabled = false;
  }
}

sendButton.addEventListener("click", askAI);

questionBox.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    askAI();
  }
});

clearButton.addEventListener("click", () => {
  history = [];
  chatBox.replaceChildren();

  addMessage(
    "Chat cleared. Ask me a new question!",
    "ai"
  );

  statusBox.textContent = generator
    ? "Eranna AI is ready!"
    : "AI is waiting to load.";
});
