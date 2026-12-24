import { pipeline, env } from
  "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1";

env.allowLocalModels = false;
env.useBrowserCache = true;
env.backends.onnx.wasm.numThreads = 1;

let generator = null;

async function loadModel() {
  if (generator) return generator;

  generator = await pipeline(
    "text-generation",
    "onnx-community/SmolLM2-135M-Instruct-ONNX-MHA",
    {
      dtype: "q4",
      device: "wasm"
    }
  );

  return generator;
}

self.onmessage = async (event) => {
  const { question } = event.data;

  try {
    self.postMessage({ type: "loading" });

    const model = await loadModel();

    self.postMessage({ type: "generating" });

    const result = await model(question, {
      max_new_tokens: 80,
      temperature: 0.5,
      do_sample: true
    });

    self.postMessage({
      type: "result",
      answer: result[0].generated_text
    });

  } catch (error) {
    self.postMessage({
      type: "error",
      message: error.message
    });
  }
};
