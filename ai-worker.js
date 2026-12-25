import { pipeline, env } from
  "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1";

env.allowLocalModels = false;
env.useBrowserCache = true;
env.backends.onnx.wasm.numThreads = 1;

const MODEL =
  "onnx-community/SmolLM2-135M-Instruct-ONNX-MHA";

let generator = null;
let loadingPromise = null;

async function loadModel(id) {
  if (generator) return generator;

  if (!loadingPromise) {
    loadingPromise = pipeline(
      "text-generation",
      MODEL,
      {
        dtype: "q4",
        device: "webgpu",
        progress_callback: progress => {
          self.postMessage({
            id,
            type: "progress",
            message: progress.status || "Loading SmolLM2..."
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

self.onmessage = async event => {
  const { id, question } = event.data || {};

  if (!id || !question || !String(question).trim()) {
    self.postMessage({
      id,
      type: "error",
      message: "Please enter a question."
    });
    return;
  }

  try {
    self.postMessage({ id, type: "loading" });

    const model = await loadModel(id);

    self.postMessage({ id, type: "generating" });

    const messages = [
      {
        role: "system",
        content:
          "You are Eranna AI, a helpful engineering student tutor. " +
          "Use simple English. Explain step by step. " +
          "Give accurate answers and beginner-friendly examples."
      },
      {
        role: "user",
        content: String(question).trim()
      }
    ];

    const result = await model(messages, {
      max_new_tokens: 96,
      do_sample: false
    });

    const generated = result?.[0]?.generated_text;

    let answer = "";

    if (Array.isArray(generated)) {
      answer = String(
        generated.at(-1)?.content || ""
      ).trim();
    } else if (typeof generated === "string") {
      answer = generated.trim();
    }

    if (!answer) {
      throw new Error(
        "SmolLM2 returned an empty answer."
      );
    }

    self.postMessage({
      id,
      type: "result",
      answer
    });

  } catch (error) {
    console.error("Eranna AI error:", error);

    self.postMessage({
      id,
      type: "error",
      message: error?.message || "AI generation failed."
    });
  }
};
