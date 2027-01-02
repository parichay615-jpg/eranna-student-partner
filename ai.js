/* ==========================================
   ERANNA AI V33 - STABLE SPEED EDITION
   Model: SmolLM2 135M Instruct ONNX
   Runtime: Transformers.js + WASM
========================================== */

(() => {
  "use strict";

  const VERSION = "33";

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
      "Eranna AI V33: Chat elements missing."
    );
    return;
  }

  console.log("Eranna AI V33 initialized.");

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

  function setBusy(value) {
    busy = value;

    askBtn.disabled = value;

    askBtn.textContent =
      value ? "Thinking..." : "Ask AI";
  }

  function showStatus(message) {
    console.log("Eranna AI:", message);
  }
   /* ---------- MODEL LOADING ENGINE ---------- */

  async function loadModel() {
    if (generator) return generator;
    if (loadingPromise) return loadingPromise;

    loadingPromise = (async () => {
      try {
        showStatus("Loading Transformers.js...");

        const { pipeline, env } =
          await import(LIBRARY_URL);

        env.allowRemoteModels = true;
        env.useBrowserCache = true;

        showStatus("Preparing SmolLM2 135M...");

        generator = await pipeline(
          "text-generation",
          MODEL_ID,
          {
            device: "wasm",
            dtype: "q4",

            progress_callback: progress => {
              if (progress.status === "progress") {
                const percent =
                  Math.round(progress.progress || 0);

                showStatus(
                  `Downloading AI model: ${percent}%`
                );
              } else if (progress.status) {
                showStatus(progress.status);
              }
            }
          }
        );

        console.log(
          "Eranna AI V33: Model loaded successfully."
        );

        showStatus("AI model ready.");

        return generator;

      } catch (error) {
        generator = null;

        console.error(
          "ERANNA V33 MODEL LOADING ERROR:",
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
   /* ---------- ENGINEERING AI BRAIN ---------- */

  function createPrompt(userQuestion) {
    const systemPrompt = `
You are Eranna AI V33, an engineering student assistant.

Your responsibilities:
1. Explain concepts in simple English.
2. Give accurate engineering answers.
3. Explain calculations step by step.
4. Include formulas and SI units.
5. Give examples wherever useful.
6. Help with C, Python and programming.
7. Format exam answers with headings.
8. Keep answers clear and useful.
9. Never invent facts.
10. If unsure, say so honestly.

Answer the student's question directly.
`;

    const history = chatContext
      .slice(-4)
      .map(item =>
        `${item.role}: ${item.content}`
      )
      .join("\n");

    return `${systemPrompt}

${history}

Student: ${userQuestion}

Eranna AI:`;
  }

  /* ---------- GENERATE ANSWER ---------- */

  async function generateAnswer(userQuestion) {
    const ai = await loadModel();

    const prompt = createPrompt(userQuestion);

    const output = await ai(prompt, {
      max_new_tokens: 120,
      do_sample: false,
      repetition_penalty: 1.05
    });

    let answer = output?.[0]?.generated_text;

    if (typeof answer !== "string") {
      throw new Error(
        "The AI model returned an unexpected response."
      );
    }

    if (answer.startsWith(prompt)) {
      answer = answer.slice(prompt.length);
    }

    answer = answer
      .replace(/<\|.*?\|>/g, "")
      .trim();

    if (!answer) {
      throw new Error(
        "The AI model generated an empty answer."
      );
    }

    chatContext.push({
      role: "Student",
      content: userQuestion
    });

    chatContext.push({
      role: "Eranna AI",
      content: answer
    });

    return answer;
  }
   /* ---------- ASK AI HANDLER ---------- */

  async function askEranna() {
    if (busy) return;

    const userQuestion = question.value.trim();

    if (!userQuestion) {
      question.focus();
      return;
    }

    setBusy(true);

    addMessage(userQuestion, "user");
    question.value = "";

    try {
      showStatus("Preparing your answer...");

      const answer =
        await generateAnswer(userQuestion);

      addMessage(answer, "assistant");

    } catch (error) {
      console.error("Eranna AI error:", error);

      addMessage(
        "Sorry, Eranna AI could not load its model. " +
        "Please check your internet connection and try again.",
        "assistant"
      );

    } finally {
      setBusy(false);
      question.focus();
    }
  }

  askBtn.addEventListener("click", askEranna);

  question.addEventListener("keydown", event => {
    if (
      event.key === "Enter" &&
      !event.shiftKey
    ) {
      event.preventDefault();
      askEranna();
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
        try {
          recognition.start();
          showStatus("Listening...");
        } catch (error) {
          console.warn("Voice input:", error);
        }
      });

      recognition.onresult = event => {
        question.value =
          event.results[0][0].transcript;

        question.focus();
      };

      recognition.onerror = event => {
        console.error(
          "Voice recognition error:",
          event.error
        );
      };

    } else {
      voiceBtn.addEventListener("click", () => {
        addMessage(
          "Voice input is not supported in this browser.",
          "assistant"
        );
      });
    }
  }
   /* ---------- FINAL INITIALIZATION ---------- */

  const clearBtn = $("clearBtn");

  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      chatContext = [];
      chatMessages.innerHTML = "";

      addMessage(
        "Hello! I'm Eranna AI V33. How can I help you with your engineering studies?",
        "assistant"
      );
    });
  }

  window.ErannaAI = {
    version: VERSION,

    loadModel,

    generateAnswer,

    get ready() {
      return Boolean(generator);
    }
  };

  console.log(
    "Eranna AI V33 loaded successfully."
  );

  addMessage(
    "Hello! I'm Eranna AI V33. Ask me an engineering question!",
    "assistant"
  );

})();
