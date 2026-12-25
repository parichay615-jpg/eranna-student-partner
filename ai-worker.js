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
          const status =
            progress.status || "Downloading model";

          const percent =
            typeof progress.progress === "number"
              ? Math.round(progress.progress)
              : null;

          self.postMessage({
            id,
            type: "progress",
            message: percent !== null
              ? `${status}: ${percent}%`
              : status
          });
        }
      }
    ).then((model) => {
      generator = model;
      return model;
    }).catch((error) => {
      loadingPromise = null;
      throw error;
    });
  }

  return loadingPromise;
}

self.onmessage = async (event) => {
  const { id, question } = event.data || {};

  if (!id || !question) {
    self.postMessage({
      id,
      type: "error",
      message: "Invalid AI request."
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

    const result = await model(question, {
      max_new_tokens: 100,
      do_sample: false,
      return_full_text: false
    });

    const answer = result?.[0]?.generated_text;

    if (!answer || !String(answer).trim()) {
      throw new Error("The model returned an empty answer.");
    }

    self.postMessage({
      id,
      type: "result",
      answer: String(answer).trim()
    });

  } catch (error) {
    console.error("Eranna AI worker error:", error);

    self.postMessage({
      id,
      type: "error",
      message: error?.message || "Unknown AI worker error."
    });
  }
};
