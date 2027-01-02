/* ==========================================
   ERANNA AI V34 - BALANCED INTELLIGENCE
   Model: SmolLM2 135M Instruct ONNX
   Runtime: Transformers.js + WASM
========================================== */

(() => {
  "use strict";

  const VERSION = "34";

  const MODEL_ID =
    "onnx-community/SmolLM2-135M-Instruct-ONNX";

  const LIBRARY_URL =
    "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2";

  const $ = id => document.getElementById(id);

  const question = $("question");
  const askBtn = $("askBtn");
  const chatMessages = $("chatMessages");
  const voiceBtn = $("voiceBtn");

  let generator = null;
  let loadingPromise = null;
  let busy = false;

  let chatContext = [];

  if (!question || !askBtn || !chatMessages) {
    console.error(
      "Eranna AI V34: Required chat elements missing."
    );
    return;
  }

  console.log("Eranna AI V34 initialized.");

  /* ---------- SAFE FORMATTING ---------- */

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]);
  }

  function formatAnswer(value) {
    let html = escapeHTML(value);

    html = html.replace(
      /```([\s\S]*?)```/g,
      (_, code) =>
        `<pre><code>${code.trim()}</code></pre>`
    );

    html = html.replace(
      /\*\*(.*?)\*\*/g,
      "<strong>$1</strong>"
    );

    html = html.replace(
      /\n/g,
      "<br>"
    );

    return html;
  }

  /* ---------- CHAT DISPLAY ---------- */

  function addMessage(text, sender = "assistant") {
    const message = document.createElement("div");

    message.className = `message ${sender}`;

    const avatar = document.createElement("div");
    avatar.className = "avatar";

    avatar.textContent =
      sender === "user" ? "You" : "✦";

    const body = document.createElement("div");
    body.className = "message-body";

    if (sender === "assistant") {
      body.innerHTML = formatAnswer(text);
    } else {
      body.textContent = text;
    }

    message.append(avatar, body);
    chatMessages.appendChild(message);

    chatMessages.scrollTop =
      chatMessages.scrollHeight;

    return message;
  }

  /* ---------- BUTTON STATUS ---------- */

  function setBusy(value) {
    busy = value;
    askBtn.disabled = value;

    askBtn.textContent =
      value ? "Thinking..." : "Ask AI";
  }

  function showStatus(message) {
    console.log("Eranna AI:", message);
  }
   /* ---------- MODEL LOADING ---------- */

  async function loadModel() {
    if (generator) return generator;
    if (loadingPromise) return loadingPromise;

    loadingPromise = (async () => {
      try {
        showStatus("Loading Eranna AI V34...");

        const { pipeline, env } =
          await import(LIBRARY_URL);

        env.allowRemoteModels = true;
        env.useBrowserCache = true;

        generator = await pipeline(
          "text-generation",
          MODEL_ID,
          {
            device: "wasm",
            dtype: "q4",

            progress_callback: progress => {
              if (progress.status === "progress") {
                showStatus(
                  "Downloading model: " +
                  Math.round(progress.progress || 0) +
                  "%"
                );
              } else if (progress.status) {
                showStatus(progress.status);
              }
            }
          }
        );

        console.log(
          "Eranna AI V34: Model loaded."
        );

        showStatus("AI ready.");

        return generator;

      } catch (error) {
        generator = null;

        console.error(
          "V34 MODEL LOADING ERROR:",
          error
        );

        throw error;
      }
    })();

    try {
      return await loadingPromise;
    } finally {
      loadingPromise = null;
    }
  }
   /* ---------- SMART ANSWER GENERATION ---------- */

function createMessages(userQuestion) {
  const systemPrompt = `
You are Eranna AI V34, an engineering student learning assistant.

ANSWER RULES:
1. Understand the student's question before answering.
2. Give correct, relevant and useful information.
3. Use simple English suitable for first-year engineering students.
4. Explain difficult concepts step by step.
5. For exam questions, use clear headings and important points.
6. For numerical problems, show formula, substitution and final answer.
7. For programming, explain the code and provide working examples.
8. For definitions, keep the answer short and clear.
9. Do not invent facts, formulas or numerical values.
10. If you are unsure, clearly say so.
11. Avoid repeating the same information.
12. Answer the exact question asked.
`;

  return [
    { role: "system", content: systemPrompt },
    ...chatContext.slice(-6),
    { role: "user", content: userQuestion }
  ];
}

async function generateAnswer(userQuestion) {
  const ai = await loadModel();

  const messages = createMessages(userQuestion);

  const output = await ai(messages, {
    max_new_tokens: 160,
    do_sample: false,
    repetition_penalty: 1.08
  });

  let answer = output?.[0]?.generated_text;

  if (Array.isArray(answer)) {
    const lastMessage = answer[answer.length - 1];
    answer = lastMessage?.content || "";
  }

  if (typeof answer !== "string" || !answer.trim()) {
    throw new Error("The AI returned an empty answer.");
  }

  answer = answer.trim();

  chatContext.push(
    { role: "user", content: userQuestion },
    { role: "assistant", content: answer }
  );

  if (chatContext.length > 12) {
    chatContext = chatContext.slice(-12);
  }

  return answer;
}
   /* ---------- ASK AI BUTTON ---------- */

askBtn.addEventListener("click", async () => {
  const userQuestion = question.value.trim();

  if (!userQuestion || busy) return;

  busy = true;
  setBusy(true);

  addMessage("user", userQuestion);
  question.value = "";

  try {
    showStatus("Eranna AI is thinking...");

    const answer = await generateAnswer(userQuestion);

    addMessage("assistant", answer);
    showStatus("AI ready.");
  } catch (error) {
    console.error("V34 ANSWER ERROR:", error);

    addMessage(
      "assistant",
      "Sorry, I couldn't generate an answer. Please try again."
    );

    showStatus("AI error. Please try again.");
  } finally {
    busy = false;
    setBusy(false);
  }
});

/* ---------- ENTER KEY ---------- */

question.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    askBtn.click();
  }
});

/* ---------- VOICE INPUT ---------- */

if (voiceBtn) {
  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (SpeechRecognition) {
    const recognition = new SpeechRecognition();

    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;

    voiceBtn.addEventListener("click", () => {
      recognition.start();
      showStatus("Listening...");
    });

    recognition.onresult = event => {
      question.value =
        event.results[0][0].transcript;
      showStatus("Voice captured.");
    };

    recognition.onerror = () => {
      showStatus("Voice input unavailable.");
    };
  }
}
   /* ---------- CLEAR CHAT ---------- */

const clearBtn = $("clearBtn");

if (clearBtn) {
  clearBtn.addEventListener("click", () => {
    chatContext = [];
    chatMessages.innerHTML = "";

    addMessage(
      "assistant",
      "Hello! I am Eranna AI V34. Ask me anything about engineering, programming, mathematics or exam preparation."
    );

    showStatus("Chat cleared.");
  });
}

/* ---------- PUBLIC AI API ---------- */

window.ErannaAI = {
  version: VERSION,

  loadModel,

  generateAnswer,

  get ready() {
    return Boolean(generator);
  }
};

/* ---------- STARTUP ---------- */

addMessage(
  "assistant",
  "Hello! I am Eranna AI V34. Your engineering study partner. What would you like to learn today?"
);

console.log("Eranna AI V34 started successfully.");

})();
