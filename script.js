/* ============================================================
   Lira's Assistant — script
   ------------------------------------------------------------
   Sends visitor questions to the local backend (app.py), which
   forwards them to OpenRouter. The API key lives server-side in
   .env and is NEVER exposed to the browser.
   ============================================================ */

(function () {
  "use strict";

  var form = document.getElementById("composerForm");
  var input = document.getElementById("messageInput");
  var chat = document.getElementById("chat");
  var sendButton = document.getElementById("sendButton");

  // When the page is opened directly from disk (file://), call the local
  // server explicitly. When served by app.py, a relative URL works.
  var API_URL =
    location.protocol === "file:"
      ? "http://127.0.0.1:8080/api/chat"
      : "/api/chat";

  var ERROR_MESSAGE = "Something went wrong. Please try again.";

  var AVATAR_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z" />' +
    '<path d="M19 10v2a7 7 0 0 1-14 0v-2" />' +
    '<line x1="12" y1="19" x2="12" y2="22" />' +
    "</svg>";

  if (!form || !input || !chat || !sendButton) {
    return;
  }

  function scrollToBottom() {
    chat.scrollTop = chat.scrollHeight;
  }

  function createUserMessage(text) {
    var msg = document.createElement("div");
    msg.className = "message message--user";
    var bubble = document.createElement("div");
    bubble.className = "message__bubble";
    bubble.textContent = text;
    msg.appendChild(bubble);
    return msg;
  }

  function createAssistantMessage(text) {
    var msg = document.createElement("div");
    msg.className = "message message--assistant";

    var avatar = document.createElement("div");
    avatar.className = "message__avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.innerHTML = AVATAR_SVG;

    var body = document.createElement("div");
    body.className = "message__body";

    var bubble = document.createElement("div");
    bubble.className = "message__bubble";
    bubble.textContent = text;

    body.appendChild(bubble);
    msg.appendChild(avatar);
    msg.appendChild(body);
    return msg;
  }

  function createThinkingMessage() {
    var msg = document.createElement("div");
    msg.className = "message message--assistant";

    var avatar = document.createElement("div");
    avatar.className = "message__avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.innerHTML = AVATAR_SVG;

    var body = document.createElement("div");
    body.className = "message__body";

    var bubble = document.createElement("div");
    bubble.className = "message__bubble thinking";
    bubble.innerHTML =
      '<span class="thinking-dots"><span></span><span></span><span></span></span>' +
      '<span class="thinking-text">Thinking</span>';

    body.appendChild(bubble);
    msg.appendChild(avatar);
    msg.appendChild(body);
    return msg;
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();

    var question = input.value.trim();
    if (!question) {
      return;
    }

    // 1. Show the visitor's question.
    chat.appendChild(createUserMessage(question));
    input.value = "";
    scrollToBottom();

    // 2. Show the "Thinking" indicator while we wait.
    var thinkingMessage = createThinkingMessage();
    chat.appendChild(thinkingMessage);
    scrollToBottom();

    sendButton.disabled = true;

    // 3. Ask the backend (which talks to OpenRouter for us).
    fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ message: question }),
    })
      .then(function (response) {
        if (!response.ok) {
          throw new Error("HTTP " + response.status);
        }
        return response.json();
      })
      .then(function (data) {
        var answer = data && data.answer;
        thinkingMessage.remove();
        chat.appendChild(createAssistantMessage(answer || ERROR_MESSAGE));
        scrollToBottom();
      })
      .catch(function () {
        thinkingMessage.remove();
        chat.appendChild(createAssistantMessage(ERROR_MESSAGE));
        scrollToBottom();
      })
      .finally(function () {
        sendButton.disabled = false;
      });
  });
})();
