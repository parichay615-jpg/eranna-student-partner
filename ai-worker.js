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
            message: progress.status || "Loading model"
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
  let output = Array.isArray(result) ? result[0] : result;

  if (typeof output === "string") return output.trim();

  let answer = output?.generated_text;

  if (typeof answer === "string") return answer.trim();

  if (Array.isArray(answer)) {
    const last = answer[answer.length - 1];
    return String(last?.content || last?.text || "").trim();
  }

  if (answer && typeof answer === "object") {
    return String(answer.content || answer.text || "").trim();
  }

  return "";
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
    self.postMessage({ id, type: "loading" });

    const model = await loadModel(id);

    self.postMessage({ id, type: "generating" });

    const prompt =
      "You are Eranna AI, a helpful engineering student tutor.\n" +
      "Answer the following question clearly in simple English.\n" +
      "Give useful explanations and examples.\n\n" +
      "Question: " + question + "\n\n" +
      "Answer:";

    const result = await model(prompt, {
      max_new_tokens: 160,
      do_sample: true,
      temperature: 0.7,
      top_p: 0.9,
      repetition_penalty: 1.1,
      return_full_text: false
    });

    const answer = extractAnswer(result);

    if (!answer) {
      throw new Error(
        "The model generated no text. Please try again."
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
