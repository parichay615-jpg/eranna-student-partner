import { pipeline, env } from
  "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1";

env.allowLocalModels = false;
env.useBrowserCache = true;
env.backends.onnx.wasm.numThreads = 1;

const MODEL =
  "onnx-community/Qwen2.5-0.5B-Instruct-ONNX-MHA";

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
            message: progress.status || "Downloading Qwen AI model"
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
    const messages = generated.filter(
      item => item?.role === "assistant"
    );

    const last = messages.length
      ? messages[messages.length - 1]
      : generated[generated.length - 1];

    return String(last?.content || last?.text || "").trim();
  }

  return String(
    generated?.content ||
    generated?.text ||
    output?.text ||
    output?.content ||
    ""
  ).trim();
}

async function generateAnswer(model, question) {
  const messages = [
    {
      role: "system",
      content:
        "You are Eranna AI, an engineering student tutor. " +
        "Use simple English. Explain step by step. " +
        "For programming questions, provide complete beginner-friendly code. " +
        "For numerical problems, show formulas and calculations."
    },
    {
      role: "user",
      content: question
    }
  ];

  const result = await model(messages, {
    max_new_tokens: 200,
    do_sample: false,
    return_full_text: false
  });

  return extractAnswer(result);
}

self.onmessage = async event => {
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

    let answer = await generateAnswer(
      model,
      String(question).trim()
    );

    if (!answer) {
      answer = await generateAnswer(
        model,
        "Please answer clearly: " + question
      );
    }

    if (!answer) {
      throw new Error(
        "Qwen AI returned an empty answer. Please try again."
      );
    }

    self.postMessage({
      id,
      type: "result",
      answer
    });

  } catch (error) {
    console.error("Eranna Qwen AI error:", error);

    self.postMessage({
      id,
      type: "error",
      message: error?.message || "Qwen AI failed."
    });
  }
};
