(() => {
  "use strict";

  // ERANNA AI V35 - FAST EDITION

  const VERSION = "35";

  const MODEL_ID =
    "onnx-community/SmolLM2-135M-Instruct-ONNX-MHA";

  const LIBRARY_URL =
    "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.4.0";

  let generator = null;
  let loadingPromise = null;
  let isBusy = false;

  const chatContext = [];

  const questionInput =
    document.getElementById("question");

  const askButton =
    document.getElementById("askBtn");

  const chatMessages =
    document.getElementById("chatMessages");

  const voiceButton =
    document.getElementById("voiceBtn");

  const clearButton =
    document.getElementById("clearBtn");

  function showStatus(message) {
    console.log("[Eranna AI V35]", message);
  }

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[character]);
  }

  function addMessage(role, message) {
    if (!chatMessages) {
      console.error("Chat messages area not found.");
      return null;
    }

    const item = document.createElement("div");
    item.className = `message ${role}`;

    const content = document.createElement("div");
    content.className = "message-content";

    content.innerHTML =
      escapeHTML(message).replace(/\n/g, "<br>");

    item.appendChild(content);
    chatMessages.appendChild(item);

    chatMessages.scrollTop =
      chatMessages.scrollHeight;

    return item;
  }

  function setBusy(busy) {
    isBusy = busy;

    if (askButton) {
      askButton.disabled = busy;
      askButton.textContent =
        busy ? "Thinking..." : "Ask AI";
    }

    if (questionInput) {
      questionInput.disabled = busy;
    }
  }
   async function loadModel() {
    if (generator) return generator;
    if (loadingPromise) return loadingPromise;

    loadingPromise = (async () => {
      try {
        showStatus("Loading Eranna AI model...");

        const transformers = await import(LIBRARY_URL);
        const { pipeline, env } = transformers;

        env.allowRemoteModels = true;
        env.useBrowserCache = true;

        generator = await pipeline(
          "text-generation",
          MODEL_ID,
          {
            device: "wasm",
            dtype: "q4",

            progress_callback: (progress) => {
              if (progress.status === "progress") {
                const percent = Math.round(
                  progress.progress || 0
                );

                showStatus(
                  `Loading AI model: ${percent}%`
                );
              }
            }
          }
        );

        showStatus("Eranna AI is ready!");
        return generator;

      } catch (error) {
        console.error(
          "Eranna AI model error:",
          error
        );

        generator = null;
        loadingPromise = null;

        throw new Error(
          "Model loading failed. Check your internet connection and refresh the page."
        );
      }
    })();

    return loadingPromise;
  }
   function createMessages(userQuestion) {
    const systemPrompt = `
You are Eranna AI V35, a helpful engineering student tutor.

YOUR RULES:

1. Answer accurately and clearly.
2. Use simple English.
3. Explain difficult concepts step by step.
4. Give formulas with correct SI units.
5. Show calculations step by step.
6. For programming, provide beginner-friendly code.
7. Explain the code after giving it.
8. For exam questions, organise answers for 5 or 10 marks.
9. Use headings, examples and important points.
10. For MCQs, give the correct option and explanation.
11. Never invent facts or formulas.
12. If information is uncertain, say so.
13. Answer general questions too, not only engineering questions.
14. Keep simple answers short and direct.

For numerical problems:
- Write the given values.
- Identify the required quantity.
- Write the formula.
- Substitute values.
- Calculate the final answer with units.
`;

    const messages = [
      {
        role: "system",
        content: systemPrompt
      }
    ];

    const recentContext = chatContext.slice(-6);

    for (const item of recentContext) {
      messages.push(item);
    }

    messages.push({
      role: "user",
      content: userQuestion
    });

    return messages;
  }

  async function generateAnswer(userQuestion) {
    if (!userQuestion || !userQuestion.trim()) {
      throw new Error("Please enter a question.");
    }

    const model = await loadModel();
    const messages = createMessages(userQuestion);

    const result = await model(messages, {
      max_new_tokens: 160,
      do_sample: false,
      repetition_penalty: 1.08
    });

    let answer = "";

    if (
      result &&
      result[0] &&
      result[0].generated_text
    ) {
      const generated = result[0].generated_text;

      if (Array.isArray(generated)) {
        const lastMessage = generated[generated.length - 1];
        answer = lastMessage?.content || "";
      } else {
        answer = String(generated);
      }
    }

    answer = answer.trim();

    if (!answer) {
      throw new Error("The AI returned an empty answer. Please try again.");
    }

    chatContext.push(
      { role: "user", content: userQuestion },
      { role: "assistant", content: answer }
    );

    if (chatContext.length > 12) {
      chatContext.splice(0, chatContext.length - 12);
    }

    return answer;
  }
   async function handleAsk() {
    if (isBusy) return;

    const question = questionInput?.value.trim();

    if (!question) {
      showStatus("Please enter your question.");
      return;
    }

    addMessage("user", question);
    questionInput.value = "";

    setBusy(true);

    const thinkingMessage = addMessage(
      "assistant",
      "Thinking... Please wait."
    );

    try {
      const answer = await generateAnswer(question);

      if (thinkingMessage) {
        thinkingMessage.remove();
      }

      addMessage("assistant", answer);

    } catch (error) {
      console.error(error);

      if (thinkingMessage) {
        thinkingMessage.remove();
      }

      addMessage(
        "assistant",
        "Sorry, I couldn't generate an answer. Please try again."
      );

      showStatus(error.message);

    } finally {
      setBusy(false);
    }
  }

  if (askButton) {
    askButton.addEventListener("click", handleAsk);
  }

  if (questionInput) {
    questionInput.addEventListener("keydown", event => {
      if (
        event.key === "Enter" &&
        !event.shiftKey
      ) {
        event.preventDefault();
        handleAsk();
      }
    });
  }

  if (voiceButton && "webkitSpeechRecognition" in window) {
    const recognition = new webkitSpeechRecognition();

    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;

    voiceButton.addEventListener("click", () => {
      recognition.start();
    });

    recognition.onresult = event => {
      questionInput.value =
        event.results[0][0].transcript;
    };

    recognition.onerror = event => {
      showStatus("Voice input error: " + event.error);
    };
  }
   if (clearButton) {
    clearButton.addEventListener("click", () => {
      chatContext.length = 0;

      if (chatMessages) {
        chatMessages.innerHTML = "";
      }

      addMessage(
        "assistant",
        "Hello! I'm Eranna AI V35. Ask me anything about engineering, programming, mathematics or general topics."
      );
    });
  }

  window.ErannaAI = {
    version: VERSION,

    loadModel,

    generateAnswer,

    get ready() {
      return generator !== null;
    }
  };

  addMessage(
    "assistant",
    "Welcome to Eranna AI V35! Your engineering study partner is ready."
  );

  console.log("Eranna AI V35 initialised.");

})();
