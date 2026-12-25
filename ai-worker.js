import { pipeline, env } from
  "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1";

env.allowLocalModels = false;
env.useBrowserCache = true;
env.backends.onnx.wasm.numThreads = 1;

const MODEL =
  "onnx-community/Falcon-H1-Tiny-Multilingual-100M-Instruct-ONNX";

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
        device: "wasm",
        progress_callback: progress => {
          self.postMessage({
            id,
            type: "progress",
            message: progress.status || "Loading Falcon AI"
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
        role: "user",
        content:
          "You are Eranna AI, an engineering tutor. " +
          "Answer in simple English. For programming questions, " +
          "provide a simple complete example.\n\n" +
          String(question).trim()
      }
    ];

    const result = await model(messages, {
      max_new_tokens: 160,
      do_sample: false,
      return_full_text: false
    });

    const output = Array.isArray(result)
      ? result[0]
      : result;

    const generated = output?.generated_text;

    let answer = "";

    if (typeof generated === "string") {
      answer = generated.trim();
    } else if (Array.isArray(generated)) {
      const last = generated[generated.length - 1];
      answer = String(
        last?.content || last?.text || ""
      ).trim();
    } else if (generated) {
      answer = String(
        generated.content || generated.text || ""
      ).trim();
    }

    if (!answer) {
      throw new Error(
        "Falcon AI returned an empty answer. Try again."
      );
    }

    self.postMessage({
      id,
      type: "result",
      answer
    });

  } catch (error) {
    console.error("Eranna Falcon AI error:", error);

    self.postMessage({
      id,
      type: "error",
      message: error?.message || "Falcon AI failed."
    });
  }
};
