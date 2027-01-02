/* =====================================================
   ERANNA AI V32 - SPEED EDITION
   SmolLM2 135M | WebGPU + WASM
===================================================== */

(() => {
  "use strict";

  const MODEL_ID =
    "onnx-community/SmolLM2-135M-Instruct-ONNX";

  const LIBRARY_URL =
    "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2";

  const $ = id => document.getElementById(id);

  let generator = null;
  let loadingPromise = null;
  let busy = false;
  let chatContext = [];

  const question = $("question");
  const askBtn = $("askBtn");
  const chatMessages = $("chatMessages");
  const voiceBtn = $("voiceBtn");

  if (!question || !askBtn || !chatMessages) {
    console.error(
      "Eranna AI V32: Required chat elements are missing."
    );
    return;
  }

  console.log("Eranna AI V32 initialized successfully.");

  /* ---------- SAFE TEXT FORMATTING ---------- */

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
      (_, code) => `<pre><code>${code.trim()}</code></pre>`
    );

    html = html.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
    html = html.replace(/\*(.*?)\*/g, "<em>$1</em>");
    html = html.replace(/^### (.*)$/gm, "<h3>$1</h3>");
    html = html.replace(/^## (.*)$/gm, "<h3>$1</h3>");
    html = html.replace(/^# (.*)$/gm, "<h3>$1</h3>");
    html = html.replace(/\n/g, "<br>");

    return html;
  }

  /* ---------- DISPLAY CHAT MESSAGES ---------- */

  function addMessage(text, sender = "assistant") {
    const message = document.createElement("div");
    message.className = `message ${sender}`;

    const avatar = document.createElement("div");
    avatar.className = "avatar";
    avatar.textContent = sender === "user" ? "You" : "✦";

    const body = document.createElement("div");
    body.className = "message-body";

    if (sender === "assistant") {
      body.innerHTML = formatAnswer(text);
    } else {
      body.textContent = text;
    }

    message.append(avatar, body);
    chatMessages.appendChild(message);

    chatMessages.scrollTop = chatMessages.scrollHeight;

    return message;
  }

  /* ---------- BUTTON STATUS ---------- */

  function setBusy(value) {
    busy = value;
    askBtn.disabled = value;
    askBtn.textContent = value ? "Thinking..." : "Ask AI";
  }
   /* ---------- LOAD SMALL AI MODEL ---------- */

  async function loadModel() {
    if (generator) return generator;
    if (loadingPromise) return loadingPromise;

    loadingPromise = (async () => {
      try {
        addMessage("Loading Eranna AI Speed Engine...");

        const { pipeline, env } = await import(LIBRARY_URL);

        // Keep model files cached by the browser.
        env.useBrowserCache = true;

        // Try WebGPU first.
        if (navigator.gpu) {
          try {
            generator = await pipeline(
              "text-generation",
              MODEL_ID,
              {
                device: "webgpu",
                dtype: "q4f16"
              }
            );

            console.log("Eranna AI: WebGPU acceleration enabled.");
            return generator;

          } catch (gpuError) {
            console.warn(
              "WebGPU unavailable. Switching to WASM.",
              gpuError
            );

            generator = null;
          }
        }

        // WASM fallback.
        generator = await pipeline(
          "text-generation",
          MODEL_ID,
          {
            device: "wasm",
            dtype: "q4"
          }
        );

        console.log("Eranna AI: WASM engine ready.");

        return generator;
} catch (error) {
  console.error("AI MODEL LOADING FAILED:", error);
  console.error("ERROR TYPE:", typeof error);
  console.error("ERROR MESSAGE:", error?.message);
  console.error("ERROR STACK:", error?.stack);

  generator = null;
  throw error;
}
     
    })();

    try {
      return await loadingPromise;
    } finally {
      loadingPromise = null;
    }
  }
   /* ---------- ENGINEERING AI PROMPT ---------- */

  function createPrompt(userQuestion) {
    const recentContext = chatContext
      .slice(-4)
      .map(item => `${item.role}: ${item.text}`)
      .join("\n");

    return `
<|im_start|>system
You are Eranna AI, an engineering student assistant.

Answer in simple English.

Rules:
1. Give direct answers first.
2. Explain concepts step by step.
3. Use headings and bullet points when useful.
4. Include formulas for numerical problems.
5. Show substitutions and units.
6. Give simple C and Python examples.
7. Help with engineering mathematics, physics,
   chemistry, electrical, mechanical, civil,
   computer science and AI/ML.
8. Keep ordinary answers short and useful.
9. Never invent facts.
10. If you do not know something, say so.
<|im_end|>
<|im_start|>user
Previous conversation:
${recentContext}

Question:
${userQuestion}
<|im_end|>
<|im_start|>assistant
`;
  }

  /* ---------- GENERATE ANSWER ---------- */

  async function generateAnswer(userQuestion) {
    const model = await loadModel();

    const output = await model(
      createPrompt(userQuestion),
      {
        max_new_tokens: 120,
        do_sample: false,
        repetition_penalty: 1.05
      }
    );

    let answer = output?.[0]?.generated_text;

    if (Array.isArray(answer)) {
      answer = answer
        .filter(item => item.role === "assistant")
        .map(item => item.content)
        .join("\n");
    }

    if (typeof answer !== "string") {
      throw new Error("No answer was returned by the model.");
    }

    // Remove the original prompt if returned with the answer.
    const promptEnd = answer.lastIndexOf("<|im_start|>assistant");

    if (promptEnd >= 0) {
      answer = answer.slice(
        promptEnd + "<|im_start|>assistant".length
      );
    } else if (answer.startsWith(createPrompt(userQuestion))) {
      answer = answer.slice(createPrompt(userQuestion).length);
    }

    answer = answer
      .replace(/<\|im_end\|>/g, "")
      .replace(/<\|endoftext\|>/g, "")
      .trim();

    if (!answer) {
      throw new Error("The model returned an empty answer.");
    }

    return answer;
  }
   /* ---------- ASK ERANNA AI ---------- */

  async function askEranna() {
    if (busy) return;

    const userQuestion = question.value.trim();

    if (!userQuestion) {
      question.focus();
      return;
    }

    question.value = "";
    question.style.height = "auto";

    addMessage(userQuestion, "user");

    chatContext.push({
      role: "user",
      text: userQuestion
    });

    setBusy(true);

    const thinkingMessage = addMessage(
      "Eranna AI is preparing your answer..."
    );

    try {
      const answer = await generateAnswer(userQuestion);

      thinkingMessage.remove();

      addMessage(answer, "assistant");

      chatContext.push({
        role: "assistant",
        text: answer
      });

      chatContext = chatContext.slice(-10);

    } catch (error) {
      console.error("Eranna AI error:", error);

      thinkingMessage.remove();

      addMessage(
        "Sorry, I couldn't generate your answer.\n\n" +
        "Please check your internet connection and try again.\n\n" +
        "Error: " + (error.message || "Unknown error")
      );

    } finally {
      setBusy(false);
      question.focus();
    }
  }

  /* ---------- ASK BUTTON ---------- */

  askBtn.addEventListener("click", askEranna);

  /* ---------- ENTER TO SEND ---------- */

  question.addEventListener("keydown", event => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.isComposing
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
          voiceBtn.textContent = "Listening...";
        } catch (error) {
          console.warn("Voice recognition:", error);
        }
      });

      recognition.onresult = event => {
        question.value = event.results[0][0].transcript;
        voiceBtn.textContent = "🎙";
        question.focus();
      };

      recognition.onerror = () => {
        voiceBtn.textContent = "🎙";
      };

      recognition.onend = () => {
        voiceBtn.textContent = "🎙";
      };

    } else {
      voiceBtn.addEventListener("click", () => {
        addMessage("Voice input is not supported in this browser.");
      });
    }
  }
   /* ---------- CLEAR CHAT ---------- */

  const clearBtn = $("clearBtn");

  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      chatMessages.innerHTML = "";
      chatContext = [];
    });
  }

  /* ---------- ERANNA AI STATUS ---------- */

  window.ErannaAI = {
    version: "32",

    get ready() {
      return Boolean(generator);
    },

    load: loadModel
  };

})();
