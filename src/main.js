
const app = document.querySelector("#app");

app.innerHTML = `
<style>
* { box-sizing: border-box; }

body {
  margin: 0;
  background: #08090d;
  color: #f5c76a;
  font-family: Arial, sans-serif;
}

#edith {
  height: 100dvh;
  max-width: 700px;
  margin: auto;
  display: flex;
  flex-direction: column;
  background: radial-gradient(circle at top, #25160e, #08090d 65%);
}

header {
  text-align: center;
  padding: 22px 12px;
  border-bottom: 1px solid #a66b28;
  background: #100d0b;
}

header h1 {
  margin: 0;
  color: #ffca62;
  letter-spacing: 5px;
  text-shadow: 0 0 12px #d58b28;
}

header p {
  color: #d69b54;
  font-size: 11px;
  letter-spacing: 2px;
}

#messages {
  flex: 1;
  overflow-y: auto;
  padding: 15px;
}

.message {
  padding: 13px;
  margin: 12px 0;
  border-radius: 12px;
  line-height: 1.5;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.edith {
  color: #ffd98a;
  background: #21160e;
  border: 1px solid #a66b28;
}

.user {
  color: white;
  background: #4a1717;
  border: 1px solid #a83232;
  margin-left: 15%;
}

#controls {
  padding: 12px;
  border-top: 1px solid #a66b28;
  background: #100d0b;
}

#inputrow {
  display: flex;
  gap: 8px;
}

#messageInput {
  flex: 1;
  min-width: 0;
  padding: 14px;
  border-radius: 25px;
  border: 1px solid #bd8439;
  background: #17110c;
  color: white;
  outline: none;
}

button {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  border: 1px solid #d99c43;
  background: #6c211b;
  color: #ffd477;
  font-size: 19px;
}

button:active {
  transform: scale(.94);
}

#status {
  text-align: center;
  padding: 9px;
  font-size: 11px;
  color: #d69b54;
  letter-spacing: 2px;
}
</style>

<div id="edith">
  <header>
    <h1>EDITH AI</h1>
    <p>YOUR PERSONAL AI ASSISTANT</p>
  </header>

  <div id="messages">
    <div class="message edith">
      EDITH: Hello, Creator! 👋
      I am online. How can I help you?
    </div>
  </div>

  <div id="controls">
    <div id="inputrow">
      <input id="messageInput"
        placeholder="Talk to EDITH..."
        autocomplete="off">

      <button id="webBtn" title="Search the web">🌐</button>
      <button id="sendBtn" title="Send">➤</button>
    </div>
    <div id="status">SYSTEM ONLINE</div>
  </div>
</div>
`;

const messages = document.querySelector("#messages");
const input = document.querySelector("#messageInput");
const sendBtn = document.querySelector("#sendBtn");
const webBtn = document.querySelector("#webBtn");
const statusText = document.querySelector("#status");

function addMessage(text, sender) {
  const message = document.createElement("div");
  message.className = "message " + sender;
  message.textContent =
    (sender === "edith" ? "EDITH: " : "YOU: ") + text;

  messages.appendChild(message);
  messages.scrollTop = messages.scrollHeight;
  return message;
}

async function sendMessage(text, webSearch = false) {
  if (!text.trim()) return;

  addMessage(text, "user");
  input.value = "";
  statusText.textContent = "EDITH IS THINKING...";

  const loading = addMessage("Thinking...", "edith");

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: text,
        webSearch: webSearch
      })
    });

    if (!response.ok) {
      throw new Error("Server error: " + response.status);
    }

    const data = await response.json();

    const reply =
      data.reply ||
      data.response ||
      data.answer ||
      data.content ||
      data.message ||
      data.choices?.[0]?.message?.content;

    if (!reply) throw new Error("Empty response");

    loading.textContent = "EDITH: " + reply;
    statusText.textContent = "SYSTEM ONLINE";
    messages.scrollTop = messages.scrollHeight;

  } catch (error) {
    loading.textContent =
      "EDITH: I cannot connect to my AI server. Check that the server is running.";

    statusText.textContent = "CONNECTION ERROR";
    console.error(error);
  }
}

sendBtn.addEventListener("click", () => {
  sendMessage(input.value);
});

webBtn.addEventListener("click", () => {
  sendMessage(input.value, true);
});

input.addEventListener("keydown", event => {
  if (event.key === "Enter") {
    sendMessage(input.value);
  }
});

console.log("EDITH AI online.");

