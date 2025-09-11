(function () {
  let popover = null;
  let messages = [];

  document.addEventListener("keydown", (e) => {
    if (e.metaKey && e.shiftKey && e.key.toLowerCase() === "k") {
      e.preventDefault();
      trigger();
    }
  }, true);

  function trigger() {
    const sel = window.getSelection();
    const text = sel?.toString().trim();
    if (!text) {
      const rect = { left: innerWidth - 460, top: 20, width: 0, height: 0 };
      showUI(rect, "");
      return;
    }
    const range = sel.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    showUI(rect, text);
  }

  function showUI(rect, selectedText) {
    if (!popover) {
      popover = document.createElement("div");
      popover.id = "ai-reader-popover";
      popover.innerHTML = `
        <div class="hdr">
          <div class="title">AI Reader — Cmd+Shift+K</div>
          <button class="close" aria-label="Close">✕</button>
        </div>
        <div class="sel"></div>
        <div class="msgs"></div>
        <div class="row">
          <textarea placeholder="Ask a question…"></textarea>
          <button class="primary">Ask</button>
        </div>
      `;
      document.documentElement.appendChild(popover);
      popover.querySelector(".close").onclick = () => popover.remove();
      popover.querySelector("button.primary").onclick = sendQuestion;
      popover.addEventListener("keydown", (e) => {
        if (e.key === "Escape") popover.remove();
      });
    }
    const x = Math.min(rect.left + window.scrollX, window.scrollX + innerWidth - 440);
    const y = rect.bottom + window.scrollY + 8;
    popover.style.left = `${x}px`;
    popover.style.top = `${y}px`;

    popover.querySelector(".sel").textContent = selectedText ? `“${selectedText}”` : "";
    popover.querySelector(".sel").style.display = selectedText ? "block" : "none";
    popover.style.display = "block";
    messages = [];
    renderMessages();
    const ta = popover.querySelector("textarea");
    ta.value = "";
    ta.focus();

    popover.dataset.selection = selectedText || "";
  }

  function renderMessages() {
    const box = popover.querySelector(".msgs");
    box.innerHTML = "";
    for (const m of messages) {
      const div = document.createElement("div");
      div.className = `bubble ${m.role}`;
      div.textContent = m.content;
      box.appendChild(div);
    }
    box.scrollTop = box.scrollHeight;
  }

  async function sendQuestion() {
    const ta = popover.querySelector("textarea");
    const question = ta.value.trim();
    if (!question) return;

    const selection = popover.dataset.selection || "";
    messages.push({ role: "user", content: question });
    renderMessages();
    ta.value = "";

    const thinking = { role: "assistant", content: "Thinking…" };
    messages.push(thinking);
    renderMessages();

    try {
      const res = await fetch("http://127.0.0.1:8000/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          selection: { text: selection, page: null },
          messages: [{ role: "user", content: question }]
        })
      });
      const data = await res.json();
      thinking.content = data.reply || "(no reply)";
    } catch (e) {
      thinking.content = "Failed to reach local server at http://127.0.0.1:8000/chat";
    }
    renderMessages();
  }
})();