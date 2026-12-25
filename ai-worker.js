import { pipeline, env } from
  "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1";

env.allowLocalModels = false;
env.useBrowserCache = true;
env.backends.onnx.wasm.numThreads = 1;

let generator = null;
let loadingPromise = null;

async function loadModel(id) {
  if (generator) return generator;

  if (!loadingPromise) {
    loadingPromise = pipeline(
      "text-generation",
      "onnx-community/SmolLM2-135M-Instruct-ONNX-MHA",
      {
        dtype: "q4",
        device: "wasm",
        progress_callback: (progress) => {
          self.postMessage({
            id,
            type: "progress",
            message: progress.status || "Loading AI model"
          });
        }
      }
    ).then(model => {
      generator = model;
      return model;
    }).catch(error => {
      loadingPromise = null;
      throw error;
    });
  }

  return loadingPromise;
}

function extractAnswer(result) {
  const output = Array.isArray(result)
    ? result[0]
    : result;

  if (typeof output === "string") {
    return output.trim();
  }

  if (!output) return "";

  const generated = output.generated_text;

  if (typeof generated === "string") {
    return generated.trim();
  }

  if (Array.isArray(generated)) {
    const assistantMessages = generated.filter(
      item => item?.role === "assistant"
    );

    const selected = assistantMessages.length
      ? assistantMessages[assistantMessages.length - 1]
      : generated[generated.length - 1];

    return String(
      selected?.content || selected?.text || ""
    ).trim();
  }

  if (generated && typeof generated === "object") {
    return String(
      generated.content || generated.text || ""
    ).trim();
  }

  return String(
    output.text || output.content || ""
  ).trim();
}

function makePrompt(question, retry = false) {
  const coding = /\b(c|c\+\+|python|java|javascript|program|code|coding|debug|compiler|function)\b/i.test(question);

  if (coding) {
    return (
      "You are Eranna AI, a beginner-friendly programming tutor.\n" +
      "Answer this programming question with working code.\n" +
      "Explain the code briefly and clearly.\n" +
      "Do not leave the answer blank.\n\n" +
      "Question: " + question + "\n\n" +
      (retry ? "Give the simplest correct solution.\n" : "") +
      "Answer:\n"
    );
  }

  return (
    "You are Eranna AI, an engineering student tutor.\n" +
    "Use simple English and explain step by step.\n" +
    "Give examples when useful.\n" +
    "Do not leave the answer blank.\n\n" +
    "Question: " + question + "\n\n" +
    "Answer:\n"
  );
}

async function generate(model, question, retry = false) {
  const result = await model(makePrompt(question, retry), {
    max_new_tokens: retry ? 120 : 160,
    do_sample: false,
    return_full_text: false
  });

  return extractAnswer(result);
}

self.onmessage = async (event) => {
  const { id, question } = event.data || {};

  if (!id || !question || !String(question).trim()) {
    self.postMessage({
      id,
      type: "error",
      message: "Please enter a valid question."
    });
    return;
  }

  try {
    self.postMessage({
      id,
      type: "loading"
    });

    const model = await loadModel(id);

    self.postMessage({
      id,
      type: "generating"
    });

    let answer = await generate(model, String(question).trim());

    if (!answer) {
      self.postMessage({
        id,
        type: "generating",
        message: "Retrying answer generation..."
      });

      answer = await generate(
        model,
        String(question).trim(),
        true
      );
    }

    if (!answer) {
      throw new Error(
        "The model returned an empty answer after retry. Please try a shorter question."
      );
    }

    self.postMessage({
      id,
      type: "result",
      answer
    });

  } catch (error) {
    console.error("Eranna AI worker error:", error);

    self.postMessage({
      id,
      type: "error",
      message: error?.message || "AI generation failed."
    });
  }
};
