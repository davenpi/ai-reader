const appEl = document.getElementById("app");
const fileInput = document.getElementById("fileInput");
const canvasContainer = document.getElementById("canvasContainer");
const messagesEl = document.getElementById("messages");
const inputEl = document.getElementById("input");
const sendBtn = document.getElementById("send");
const toggleChatBtn = document.getElementById("toggleChat");
const popover = document.getElementById("popover");
const askBtn = document.getElementById("askBtn");

let pdfDoc = null;
let currentFileUrl = null;
let lastSelection = { text: "", page: null, anchor: null };

function toggleChat(open) {
  const shouldOpen = open ?? appEl.classList.contains("chat-closed");
  appEl.classList.toggle("chat-closed", !shouldOpen);
  if (shouldOpen) inputEl.focus();
}

toggleChatBtn.addEventListener("click", () => toggleChat());
document.addEventListener("keydown", (e) => {
  if (e.metaKey && e.shiftKey && e.key.toLowerCase() === "k") {
    e.preventDefault();
    toggleChat();
  } else if (e.metaKey && e.key.toLowerCase() === "k") {
    e.preventDefault();
    handleCmdK();
  }
});

fileInput.addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  if (currentFileUrl) URL.revokeObjectURL(currentFileUrl);
  currentFileUrl = URL.createObjectURL(file);
  pdfDoc = await pdfjsLib.getDocument(currentFileUrl).promise;
  renderAllPages();
});

function clearContainer(el) { while (el.firstChild) el.removeChild(el.firstChild); }

async function renderAllPages() {
  clearContainer(canvasContainer);
  for (let i = 1; i <= pdfDoc.numPages; i++) {
    try {
      // Render sequentially to keep order and avoid race conditions
      // eslint-disable-next-line no-await-in-loop
      await renderPage(i);
    } catch (err) {
      console.warn("Failed to render page", i, err);
    }
  }
}

async function renderPage(pageNumber) {
  const page = await pdfDoc.getPage(pageNumber);
  const scale = 1.3;
  const viewport = page.getViewport({ scale });

  const pageDiv = document.createElement("div");
  pageDiv.className = "page";
  pageDiv.style.width = `${viewport.width}px`;
  pageDiv.style.height = `${viewport.height}px`;
  canvasContainer.appendChild(pageDiv);

  const canvas = document.createElement("canvas");
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  pageDiv.appendChild(canvas);

  const ctx = canvas.getContext("2d");
  await page.render({ canvasContext: ctx, viewport }).promise;

  // Text layer overlay (absolute over the canvas)
  const textContent = await page.getTextContent();
  const textLayerDiv = document.createElement("div");
  textLayerDiv.className = "textLayer";
  textLayerDiv.style.position = "absolute";
  textLayerDiv.style.left = "0";
  textLayerDiv.style.top = "0";
  textLayerDiv.style.width = `${viewport.width}px`;
  textLayerDiv.style.height = `${viewport.height}px`;
  textLayerDiv.style.zIndex = "2";
  pageDiv.appendChild(textLayerDiv);

  try {
    if (typeof pdfjsLib.renderTextLayer === "function") {
      const task = pdfjsLib.renderTextLayer({
        textContentSource: textContent,
        container: textLayerDiv,
        viewport,
      });
      if (task && typeof task.promise?.then === "function") {
        await task.promise;
      }
    } else if (pdfjsLib.TextLayer) {
      // Some builds expose TextLayer class
      const textLayer = new pdfjsLib.TextLayer({
        textContentSource: textContent,
        container: textLayerDiv,
        viewport,
      });
      await textLayer.render();
    } else if (window.pdfjsViewer?.TextLayerBuilder) {
      // Viewer helper fallback
      const eventBus = new pdfjsViewer.EventBus();
      const builder = new pdfjsViewer.TextLayerBuilder({
        textLayerDiv,
        pageIndex: pageNumber - 1,
        viewport,
        eventBus,
        highlighter: null,
        enhanceTextSelection: true,
      });
      builder.setTextContentSource(textContent);
      builder.render();
    } else {
      console.warn("No text layer API available; selection disabled.");
    }
  } catch (e) {
    console.warn("Text layer failed on page", pageNumber, e);
  }

  // Track selection's page
  textLayerDiv.addEventListener("mouseup", () => {
    const sel = window.getSelection();
    const text = sel?.toString().trim();
    if (!text) {
      popover.style.display = "none";
      return;
    }
    const range = sel.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    lastSelection = {
      text,
      page: pageNumber,
      anchor: { x: rect.left + window.scrollX, y: rect.top + window.scrollY },
    };
    showPopover(rect);
  });
}

function showPopover(rect) {
  popover.style.left = `${rect.left + window.scrollX}px`;
  popover.style.top = `${rect.bottom + window.scrollY + 6}px`;
  popover.style.display = "block";
}

askBtn.addEventListener("click", () => {
  popover.style.display = "none";
  askAboutSelection();
});

function handleCmdK() {
  const sel = window.getSelection();
  const text = sel?.toString().trim();
  if (text) {
    askAboutSelection();
  } else {
    toggleChat(true);
  }
}

async function askAboutSelection() {
  if (!lastSelection.text) return;
  addBubble("user", `“${lastSelection.text}”`);
  const replyBubble = addBubble("assistant", "Thinking…");
  const payload = {
    selection: { text: lastSelection.text, page: lastSelection.page },
    messages: [],
  };
  try {
    const res = await fetch("/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    replyBubble.textContent = data.reply;
    toggleChat(true);
  } catch {
    replyBubble.textContent = "Failed to reach /chat";
  }
}

sendBtn.addEventListener("click", sendMessage);
inputEl.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});

async function sendMessage() {
  const text = inputEl.value.trim();
  if (!text) return;
  inputEl.value = "";
  addBubble("user", text);
  const replyBubble = addBubble("assistant", "Thinking…");
  try {
    const res = await fetch("/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        selection: lastSelection.text ? { text: lastSelection.text, page: lastSelection.page } : { text: "", page: null },
        messages: [{ role: "user", content: text }],
      }),
    });
    const data = await res.json();
    replyBubble.textContent = data.reply;
  } catch {
    replyBubble.textContent = "Failed to reach /chat";
  }
}

function addBubble(role, text) {
  const div = document.createElement("div");
  div.className = `bubble ${role}`;
  div.textContent = text;
  messagesEl.appendChild(div);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  return div;
}