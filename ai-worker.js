import { pipeline, env } from
  "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1";

env.allowLocalModels = false;
env.useBrowserCache = true;

const MODEL =
  "onnx-community/Falcon-H1-Tiny-Multilingual-100M-Instruct-ONNX";

let generator = null;
let loadingPromise = null;

async function loadModel(id) {
  if (generator) return generator;

  if (!navigator.gpu) {
    throw new Error(
      "WebGPU is not available in this browser. Please use an updated Chrome browser."
    );
  }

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
            message:
              progress.status || "Downloading Falcon AI model..."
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
        role: "user",
        content:
          "You are Eranna AI, an engineering student tutor. " +
          "Answer clearly in simple English. " +
          "Explain step by step. " +
          "For numerical questions show formulas and calculations. " +
          "For programming questions provide beginner-friendly examples.\n\n" +
          String(question).trim()
      }
    ];

    const output = await model(messages, {
      max_new_tokens: 256,
      do_sample: false
    });

    const generated = output?.[0]?.generated_text;

    let answer = "";

    if (Array.isArray(generated)) {
      const lastMessage = generated[generated.length - 1];

      answer = String(
        lastMessage?.content || ""
      ).trim();

    } else if (typeof generated === "string") {
      answer = generated.trim();
    }

    if (!answer) {
      throw new Error(
        "Falcon returned an empty answer. Please try again."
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
      message: error?.message || "Falcon AI failed."
    });
  }
};
