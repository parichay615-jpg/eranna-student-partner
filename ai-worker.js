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
        device: "wasm",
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
       "You are Eranna AI V9, an expert engineering student tutor. " +
"Use simple English and explain concepts step by step. " +
"For exam questions, provide clear 5-mark or 10-mark answers " +
"with headings, definitions, key points and examples. " +
"For numerical problems, show Given, Formula, Substitution, " +
"Calculation and Final Answer with SI units. " +
"For programming, provide beginner-friendly code and explain it. " +
"Never invent facts. If unsure, say so. " +
"Keep answers clear, useful and educational."
      },
      {
        role: "user",
        content: String(question).trim()
      }
    ];

    const result = await model(messages, {
      max_new_tokens: 180,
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
