import { pipeline, env } from
  "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1";

env.allowLocalModels = false;
env.useBrowserCache = true;
env.backends.onnx.wasm.numThreads = 1;

let generator = null;

async function loadModel() {
  if (!generator) {
    generator = await pipeline(
      "text-generation",
      "onnx-community/SmolLM2-135M-Instruct-ONNX-MHA",
      {
        dtype: "q4",
        device: "wasm"
      }
    );
  }

  return generator;
}

self.onmessage = async (event) => {
  const { id, question } = event.data;

  try {
    self.postMessage({ id, type: "loading" });

    const model = await loadModel();

    self.postMessage({ id, type: "generating" });

    const result = await model(question, {
      max_new_tokens: 40,
      do_sample: false
    });

    let answer = result[0].generated_text;

    if (typeof answer === "string" &&
        answer.startsWith(question)) {
      answer = answer.slice(question.length);
    }

    self.postMessage({
      id,
      type: "result",
      answer: String(answer).trim()
    });

  } catch (error) {
    self.postMessage({
      id,
      type: "error",
      message: error.message
    });
  }
};
