"use strict";

/* ERANNA AI V17 - ENGINEERING STUDENT PARTNER */

const ERANNA_VERSION = "V17";
const MODEL_NAME = "gpt-5.4-mini";
const HISTORY_KEY = "eranna_chat_history";

const $ = (id) => document.getElementById(id);

const SYSTEM_PROMPT = `
You are Eranna AI V17, an advanced engineering student partner.

Give accurate, helpful answers in simple English.

GENERAL RULES:
- Explain concepts clearly and step by step.
- Use headings and bullet points when useful.
- Avoid unnecessary complicated language.
- Never invent facts, formulas or results.
- If information is uncertain, say so.

ENGINEERING THEORY:
- Start with a clear definition.
- Explain the working principle step by step.
- Include practical engineering examples.
- Explain advantages and applications when relevant.

5-MARK ANSWERS:
- Give a short introduction.
- Include 4 to 5 important explained points.
- Add an example when useful.
- End with a brief conclusion.

10-MARK ANSWERS:
- Give an introduction.
- Use clear headings and detailed explanations.
- Include 8 to 10 important points when appropriate.
- Include a labelled text diagram when relevant.
- Explain the diagram.
- Include applications, advantages and a conclusion.

NUMERICAL PROBLEMS:
- Identify Given data and Required quantity.
- Select the correct formula.
- Explain why the formula applies.
- Substitute values carefully.
- Show every calculation step.
- Include units and check the result.
- Clearly state the final answer.

PROGRAMMING:
- Give complete beginner-friendly working code.
- Explain the logic step by step.
- Include sample input and output.
- Mention important lines and common errors.

DIAGRAMS:
- Automatically include a diagram whenever an engineering topic benefits from one.
- Generate actual SVG diagrams, not ASCII or text drawings.
- Put the complete SVG directly in the answer using <svg>...</svg>.
- Do not put SVG inside Markdown code fences.
- Use valid SVG elements: rect, circle, line, path, polygon, text and g.
- Use a white background, black outlines and black labels.
- Use medium-level university examination difficulty.
- Include component names, arrows, connections and leader lines.
- Keep labels readable on mobile screens.
- Use correct engineering symbols and component arrangements.
- Explain every important component below the diagram.
- For 10-mark answers, include a detailed labelled diagram whenever relevant.
- Never invent technical connections or components.
- Do not force diagrams into topics that do not need them.
- Never use <style> elements or CSS classes in SVG.
- Never use class attributes.
- Set stroke, fill, stroke-width and font-size directly on each SVG element.
- Give every line, shape and text element its own visible styling.
- Use black strokes and readable black labels on a white background.
- Generate valid SVG that works with the website's safe SVG renderer.
function cleanAnswer(message) {
  return String(message ?? "")
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, "$1")
    .replace(/`{1,3}/g, "")
    .replace(/\\+\[|\]+|\\+\(|\)+/g, "")
    .replace(/^\s*[-+]\s+/gm, "• ")
    .trim();
}

function addMessage(message, sender) {
  const box = $("chatMessages");
  if (!box) return null;

  const element = document.createElement("div");
  element.className = "message " + sender;

  const content = String(message ?? "");

  if (sender !== "bot") {
    element.textContent = content;
  } else {
    const parts = content.split(/(<svg\b[\s\S]*?<\/svg>)/gi);

    parts.forEach(part => {
      if (!/^<svg\b/i.test(part)) {
        const text = document.createElement("div");
        text.textContent = cleanAnswer(part);
        text.style.whiteSpace = "pre-wrap";
        element.appendChild(text);
        return;
      }

      try {
        const parsed = new DOMParser().parseFromString(
          part, "image/svg+xml"
        );

        const source = parsed.documentElement;

        if (source.tagName.toLowerCase() !== "svg" ||
            parsed.querySelector("parsererror")) {
          throw new Error("Invalid SVG");
        }

        const allowedTags = new Set([
          "svg", "g", "rect", "circle", "ellipse",
          "line", "polyline", "polygon", "path",
          "text", "tspan", "defs", "marker"
        ]);

        const allowedAttrs = new Set([
          "xmlns", "viewBox", "width", "height",
          "x", "y", "x1", "y1", "x2", "y2",
          "cx", "cy", "r", "rx", "ry",
          "d", "points", "fill", "stroke",
          "stroke-width", "stroke-linecap",
          "stroke-linejoin", "transform",
          "font-size", "font-family", "font-weight",
          "text-anchor", "dominant-baseline",
          "opacity", "id", "refX", "refY",
          "markerWidth", "markerHeight", "orient",
          "marker-end", "marker-start"
        ]);

        function safeCopy(node) {
          const tag = node.localName.toLowerCase();

          if (!allowedTags.has(tag)) return null;

          const copy = document.createElementNS(
            "http://www.w3.org/2000/svg", tag
          );

          Array.from(node.attributes).forEach(attr => {
            if (allowedAttrs.has(attr.name)) {
              copy.setAttribute(attr.name, attr.value);
            }
          });

          node.childNodes.forEach(child => {
            if (child.nodeType === 3) {
              copy.appendChild(
                document.createTextNode(child.textContent)
              );
            } else if (child.nodeType === 1) {
              const safeChild = safeCopy(child);
              if (safeChild) copy.appendChild(safeChild);
            }
          });

          return copy;
        }

        const safeSvg = safeCopy(source);

        if (!safeSvg) throw new Error("Unsafe SVG");

        safeSvg.style.display = "block";
        safeSvg.style.width = "100%";
        safeSvg.style.height = "auto";
        safeSvg.style.maxHeight = "520px";

        element.appendChild(safeSvg);

      } catch (error) {
        const fallback = document.createElement("pre");
        fallback.textContent = part;
        element.appendChild(fallback);
      }
    });
  }

  element.style.whiteSpace = "pre-wrap";
  element.style.overflowX = "auto";

  box.appendChild(element);
  box.scrollTop = box.scrollHeight;

  return element;
}

  // Move the question into chat immediately.
  input.value = "";
  addMessage(question, "user");
  saveHistory();

  isGenerating = true;
  button.disabled = true;
  button.textContent = "Thinking...";

  const loadingMessage = addMessage("Eranna AI is thinking...", "bot");

  try {
    const answer = await askModel(question);

   if (loadingMessage) {
  const newMessage = addMessage(answer, "bot");
  loadingMessage.remove();
}
    saveHistory();
  } catch (error) {
    if (loadingMessage) {
      loadingMessage.textContent =
        "Sorry, I could not generate an answer.\n" +
        (error.message || "Please try again.");
    }

    saveHistory();
    console.error("Eranna AI error:", error);
  } finally {
    isGenerating = false;
    button.disabled = false;
    button.textContent = "✦ Ask AI";
    input.focus();
  }
}
function clearChat() {
  const box = $("chatMessages");
  if (!box) return;

  box.innerHTML = "";
  localStorage.removeItem(HISTORY_KEY);
}

function startVoiceInput() {
  const input = $("question");
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    alert("Voice input is not supported in this browser.");
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = "en-IN";
  recognition.interimResults = false;

  recognition.onresult = (event) => {
    input.value = event.results[0][0].transcript;
    input.focus();
  };

  recognition.onerror = () => {
    alert("Voice input failed. Please try again.");
  };

  recognition.start();
}

function speakAnswer() {
  const box = $("chatMessages");
  if (!box || !window.speechSynthesis) return;

  const messages = box.querySelectorAll(".bot");
  if (!messages.length) return;

  const lastAnswer = messages[messages.length - 1].textContent;

  speechSynthesis.cancel();

  const speech = new SpeechSynthesisUtterance(lastAnswer);
  speech.lang = "en-IN";
  speech.rate = 0.95;

  speechSynthesis.speak(speech);
}

function connectEvents() {
  const askBtn = $("askBtn");
  const voiceBtn = $("voiceBtn");
  const clearBtn = $("clearBtn");
  const input = $("question");

  if (askBtn) {
    askBtn.addEventListener("click", handleAsk);
  }

  if (voiceBtn) {
    voiceBtn.addEventListener("click", startVoiceInput);
  }

  if (clearBtn) {
    clearBtn.addEventListener("click", clearChat);
  }

  if (input) {
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        handleAsk();
      }
    });
  }
}

function initializeErannaAI() {
  loadHistory();
  connectEvents();
  console.log("Eranna AI " + ERANNA_VERSION + " initialized.");
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initializeErannaAI);
} else {
  initializeErannaAI();
}
