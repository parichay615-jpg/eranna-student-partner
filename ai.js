/* =====================================================
   ERANNA AI V31
   Premium Engineering Student AI
   Local Qwen3 Model | WebGPU + WASM
===================================================== */

(() => {
  "use strict";

  const MODEL_ID = "onnx-community/Qwen3-0.6B-ONNX";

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
    console.error("Eranna AI: Required chat elements are missing.");
    return;
  }

  console.log("Eranna AI V31 initialized successfully.");

  /* ---------- MESSAGE DISPLAY ---------- */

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

  function setBusy(value) {
    busy = value;
    askBtn.disabled = value;
    askBtn.textContent = value ? "Thinking..." : "Ask AI";
  }
   /* ---------- LOAD AI MODEL ---------- */

  async function loadModel() {
    if (generator) return generator;
    if (loadingPromise) return loadingPromise;

    loadingPromise = (async () => {
      addMessage(
        "Preparing Eranna AI for your first question. " +
        "The model may take some time to download."
      );

      try {
        const { pipeline } = await import(LIBRARY_URL);

        // Try GPU acceleration first.
        if (navigator.gpu) {
          try {
            addMessage("Initializing GPU acceleration...");

            generator = await pipeline(
              "text-generation",
              MODEL_ID,
              {
                device: "webgpu",
                dtype: "q4"
              }
            );

            console.log("Eranna AI: WebGPU ready.");
            return generator;

          } catch (gpuError) {
            console.warn(
              "WebGPU unavailable. Trying WASM.",
              gpuError
            );
            generator = null;
          }
        }

        // CPU fallback.
        addMessage("Preparing the compatible CPU engine...");

        generator = await pipeline(
          "text-generation",
          MODEL_ID,
          {
            device: "wasm",
            dtype: "q4"
          }
        );

        console.log("Eranna AI: WASM ready.");

        return generator;

      } catch (error) {
        console.error("Model loading error:", error);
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
      .slice(-6)
      .map(item => {
        return `${item.role}: ${item.text}`;
      })
      .join("\n");

    return `
<|im_start|>system
You are Eranna AI V31, a helpful engineering student tutor.

Your responsibilities:

1. Explain engineering subjects in simple English.
2. Give accurate and understandable answers.
3. Explain difficult concepts step by step.
4. Include definitions, important points and examples.
5. Show mathematical formulas clearly.
6. Explain numerical problems with units.
7. Give beginner-friendly C and Python examples.
8. Help with exam preparation and revision.
9. Use headings and bullet points when useful.
10. If uncertain, clearly say so. Never invent facts.

For numerical problems:
- Write the given values.
- Write the formula.
- Substitute the values.
- Calculate the answer.
- Include the correct unit.

Keep answers focused on the student's question.
<|im_end|>
<|im_start|>user
Previous conversation:
${recentContext}

Current question:
${userQuestion}
<|im_end|>
<|im_start|>assistant
`;
  }

  /* ---------- GENERATE AI ANSWER ---------- */

  async function generateAnswer(userQuestion) {
    const model = await loadModel();

    const output = await model(createPrompt(userQuestion), {
      max_new_tokens: 180,
      do_sample: false,
      repetition_penalty: 1.08
    });

    let answer = output?.[0]?.generated_text;

    if (Array.isArray(answer)) {
      answer = answer
        .filter(item => item.role === "assistant")
        .map(item => item.content)
        .join("\n");
    }

    if (typeof answer !== "string") {
      throw new Error("The AI model returned an empty response.");
    }

    answer = answer
      .replace(/<\|im_start\|>assistant/g, "")
      .replace(/<\|im_end\|>/g, "")
      .replace(/<\|endoftext\|>/g, "")
      .trim();

    if (!answer) {
      throw new Error("The AI could not generate an answer. Try again.");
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
      role: "Student",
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
        role: "Eranna AI",
        text: answer
      });

      chatContext = chatContext.slice(-12);

    } catch (error) {
      console.error("Eranna AI error:", error);

      thinkingMessage.remove();

      addMessage(
        "I couldn't generate an answer. Please check your internet " +
        "connection and try again. If the problem continues, reload " +
        "the page and try once more.\n\nError: " +
        (error.message || "Unknown error")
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

    if (!SpeechRecognition) {
      voiceBtn.addEventListener("click", () => {
        addMessage(
          "Voice recognition is not supported in this browser. " +
          "Please use Chrome or type your question."
        );
      });

    } else {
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

  /* ---------- PUBLIC AI HELPERS ---------- */

  window.ErannaAI = {
    version: "31",

    get ready() {
      return Boolean(generator);
    },

    load: loadModel
  };

})();
