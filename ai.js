import { pipeline } from
  "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2";

const MODEL =
  "onnx-community/SmolLM2-135M-Instruct-ONNX-MHA";

const statusBox = document.getElementById("ai-status");
const chatBox = document.getElementById("ai-chat");
const questionBox = document.getElementById("ai-question");
const sendButton = document.getElementById("ai-send");

let generator = null;
let loading = false;

function addMessage(text, type = "ai-message") {
  const message = document.createElement("div");
  message.className = "ai-message " +
    (type === "user" ? "user" : "");
  message.textContent = text;
  chatBox.appendChild(message);
  chatBox.scrollTop = chatBox.scrollHeight;
  return message;
}

async function loadAI() {
  if (generator) return generator;
  if (loading) throw new Error("AI is already loading.");

  loading = true;
  statusBox.textContent =
    "Downloading AI model... First launch may take time.";

  try {
    generator = await pipeline("text-generation", MODEL);
    statusBox.textContent = "Eranna AI is ready!";
    return generator;
  } catch (error) {
    statusBox.textContent =
      "Could not load AI. Check your internet and try again.";
    throw error;
  } finally {
    loading = false;
  }
}

async function askAI() {
  const question = questionBox.value.trim();

  if (!question) {
    statusBox.textContent = "Please enter a question.";
    return;
  }

  questionBox.value = "";
  addMessage(question, "user");

  sendButton.disabled = true;

  const answerBox = addMessage("Thinking...");

  try {
    const ai = await loadAI();

    statusBox.textContent = "Generating your answer...";

    const prompt =
      "<|im_start|>system\n" +
      "You are Eranna AI, a helpful engineering student tutor. " +
      "Explain concepts in simple English. Give clear steps, " +
      "examples and formulas when useful. Be honest if unsure. " +
      "Do not invent facts.\n<|im_end|>\n" +
      "<|im_start|>user\n" +
      question +
      "\n<|im_end|>\n" +
      "<|im_start|>assistant\n";

    const result = await ai(prompt, {
      max_new_tokens: 120,
      do_sample: false,
      return_full_text: false
    });

    const answer =
      result?.[0]?.generated_text?.trim();

    answerBox.textContent =
      answer || "I couldn't generate an answer. Try again.";

    statusBox.textContent = "Answer generated.";
  } catch (error) {
    answerBox.textContent =
      "Sorry, the AI could not answer. Please try again.";
    console.error(error);
  } finally {
    sendButton.disabled = false;
    questionBox.focus();
  }
}

sendButton.addEventListener("click", askAI);

questionBox.addEventListener("keydown", (event) => {
  if (event.key === "Enter") askAI();
});

loadAI().catch(console.error);
