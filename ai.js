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

  const generated = output?.generated_text;

  if (typeof generated === "string") {
    return generated.trim();
  }

  if (Array.isArray(generated)) {
    const last = generated[generated.length - 1];

    if (last) {
      return String(
        last.content || last.text || ""
      ).trim();
    }
  }

  if (generated && typeof generated === "object") {
    return String(
      generated.content || generated.text || ""
    ).trim();
  }

  return String(
    output?.text || output?.content || ""
  ).trim();
}

self.onmessage = async (event) => {
  const { id, question } = event.data || {};

  if (!id || !question) {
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

    const messages = [
      {
        role: "system",
        content:
          "You are Eranna AI, an engineering student tutor. " +
          "Answer in simple English. Explain step by step. " +
          "Give examples and formulas when useful."
      },
      {
        role: "user",
        content: String(question).trim()
      }
    ];

    const result = await model(messages, {
      max_new_tokens: 160,
      do_sample: false,
      return_full_text: false
    });

    const answer = extractAnswer(result);

    if (!answer) {
      throw new Error(
        "The model returned no text. Try a shorter question."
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
      message:
        error?.message || "AI generation failed."
    });
  }
};
