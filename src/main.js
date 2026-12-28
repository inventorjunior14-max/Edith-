
import { createClient } from "@supabase/supabase-
const SUPABASE_URL = "https://qeecgkzeqxywhtlqulkb.supabase.co";
const SUPABASE_URL = "https://qeecgkzeqxywhtlqulkb.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_Yv57RqzYgsp1wYvoFEXaJg_vlKRBvtQ";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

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
  min-height: 100dvh;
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

#authBox {
  padding: 24px;
  margin: auto;
  width: 100%;
  max-width: 430px;
}

#authBox h2 {
  text-align: center;
  color: #ffca62;
}

.authInput {
  display: block;
  width: 100%;
  padding: 14px;
  margin: 12px 0;
  border-radius: 12px;
  border: 1px solid #bd8439;
  background: #17110c;
  color: white;
  outline: none;
}

.authButton {
  width: 100%;
  border-radius: 12px;
  height: 48px;
  margin-top: 10px;
  background: #6c211b;
  color: #ffd477;
  border: 1px solid #d99c43;
  font-size: 16px;
}

#switchAuth {
  display: block;
  width: 100%;
  background: transparent;
  border: none;
  color: #f5c76a;
  margin-top: 15px;
  font-size: 14px;
}

#authStatus {
  text-align: center;
  color: #d69b54;
  font-size: 13px;
  margin-top: 15px;
  overflow-wrap: anywhere;
}

#messages {
  flex: 1;
  overflow-y: auto;
  padding: 15px;
  min-height: 200px;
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

.imageGrid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px;
  margin: 12px 0;
}

.imageCard {
  background: #100d0b;
  border: 1px solid #a66b28;
  border-radius: 10px;
  overflow: hidden;
}

.imageCard img {
  width: 100%;
  aspect-ratio: 1 / 1;
  object-fit: cover;
  display: block;
  background: #17110c;
}

.imageFallback {
  aspect-ratio: 1 / 1;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 10px;
  color: #d69b54;
  font-size: 12px;
  background: #17110c;
}

.imageTitle {
  font-size: 11px;
  padding: 8px;
  color: #ffd98a;
  overflow-wrap: anywhere;
}

.imageSource {
  font-size: 10px;
  padding: 0 8px 8px;
  color: #d69b54;
}

.imageSource a {
  color: #ffd477;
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
  cursor: pointer;
}

#sendBtn, #webBtn, #imageBtn, #logoutBtn {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  border: 1px solid #d99c43;
  background: #6c211b;
  color: #ffd477;
  font-size: 19px;
  flex-shrink: 0;
}

#logoutBtn {
  width: auto;
  height: auto;
  padding: 8px 14px;
  border-radius: 20px;
  font-size: 12px;
}

button:active { transform: scale(.94); }
button:disabled { opacity: .5; }

#status {
  text-align: center;
  padding: 9px;
  font-size: 11px;
  color: #d69b54;
  letter-spacing: 2px;
}

#accountBar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  border-bottom: 1px solid #a66b28;
  color: #d69b54;
  font-size: 12px;
  overflow-wrap: anywhere;
}
</style>

<div id="edith">
  <header>
    <h1>EDITH AI</h1>
    <p>YOUR PERSONAL AI ASSISTANT</p>
  </header>

  <section id="authBox">
    <h2 id="authTitle">CREATOR LOGIN 🔐</h2>
    <input id="authEmail" class="authInput" type="email" placeholder="Your email address">
    <input id="authPassword" class="authInput" type="password" placeholder="Password (at least 6 characters)">
    <button id="authSubmit" class="authButton">SIGN IN</button>
    <button id="switchAuth">Create a new account</button>
    <div id="authStatus"></div>
  </section>

  <section id="chatBox" style="display:none; flex:1; flex-direction:column;">
    <div id="accountBar">
      <span id="accountEmail"></span>
      <button id="logoutBtn">LOG OUT</button>
    </div>

    <div id="messages">
      <div class="message edith">
        EDITH: Hello, Creator! 👋
        I am online. How can I help you?
      </div>
    </div>

    <div id="controls">
      <div id="inputrow">
        <input id="messageInput" placeholder="Talk to EDITH..." autocomplete="off">
        <button id="imageBtn" title="Search images">🖼️</button>
        <button id="webBtn" title="Search the web">🌐</button>
        <button id="sendBtn" title="Send">➤</button>
      </div>
      <div id="status">SYSTEM ONLINE</div>
    </div>
  </section>
</div>
`;

const $ = selector => document.querySelector(selector);

const authBox = $("#authBox");
const chatBox = $("#chatBox");
const authTitle = $("#authTitle");
const authEmail = $("#authEmail");
const authPassword = $("#authPassword");
const authSubmit = $("#authSubmit");
const switchAuth = $("#switchAuth");
const authStatus = $("#authStatus");
const accountEmail = $("#accountEmail");
const logoutBtn = $("#logoutBtn");

const messages = $("#messages");
const input = $("#messageInput");
const sendBtn = $("#sendBtn");
const webBtn = $("#webBtn");
const imageBtn = $("#imageBtn");
const statusText = $("#status");

let isSignUp = false;
let currentSession = null;

function showChat(session) {
  currentSession = session;
  authBox.style.display = "none";
  chatBox.style.display = "flex";
  accountEmail.textContent = session.user.email || "Signed in";
  statusText.textContent = "SYSTEM ONLINE";
}

function showLogin() {
  currentSession = null;
  chatBox.style.display = "none";
  authBox.style.display = "block";
  authStatus.textContent = "";
}

switchAuth.addEventListener("click", () => {
  isSignUp = !isSignUp;

  authTitle.textContent = isSignUp
    ? "CREATE YOUR EDITH ACCOUNT"
    : "CREATOR LOGIN 🔐";

  authSubmit.textContent = isSignUp ? "CREATE ACCOUNT" : "SIGN IN";

  switchAuth.textContent = isSignUp
    ? "Already have an account? Sign in"
    : "Create a new account";

  authPassword.autocomplete = isSignUp ? "new-password" : "current-password";
  authStatus.textContent = "";
});

authSubmit.addEventListener("click", async () => {
  const email = authEmail.value.trim();
  const password = authPassword.value;

  if (!email || !password) {
    authStatus.textContent = "Enter your email and password.";
    return;
  }

  if (password.length < 6) {
    authStatus.textContent = "Password must be at least 6 characters.";
    return;
  }

  authSubmit.disabled = true;
  authStatus.textContent = "PLEASE WAIT...";

  try {
    if (isSignUp) {
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) throw error;

      if (data.session) showChat(data.session);
      else authStatus.textContent = "Account created! Check your email to confirm, then sign in.";
    } else {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      showChat(data.session);
    }
  } catch (error) {
    authStatus.textContent = error.message;
  } finally {
    authSubmit.disabled = false;
  }
});

logoutBtn.addEventListener("click", async () => {
  const { error } = await supabase.auth.signOut();

  if (error) {
    statusText.textContent = "LOGOUT FAILED";
    return;
  }

  showLogin();
});

supabase.auth.onAuthStateChange((event, session) => {
  if (session) showChat(session);
  else showLogin();
});

function addMessage(text, sender) {
  const message = document.createElement("div");
  message.className = "message " + sender;
  message.textContent = (sender === "edith" ? "EDITH: " : "YOU: ") + text;
  messages.appendChild(message);
  messages.scrollTop = messages.scrollHeight;
  return message;
}

// ========================================
// IMAGE QUERY CLEANER
// ========================================

function getImageQuery(text) {
  let query = String(text || "").trim();

  for (let i = 0; i < 3; i++) {
    query = query.replace(
      /^(?:please\s+)?(?:show|find|get|search)\s+(?:me\s+)?(?:a\s+)?(?:pictures?|photos?|images?)\s+(?:of|for)\s+/i,
      ""
    ).trim();
  }

  query = query.replace(/[?.!]+$/, "").trim();

  return query || null;
}

function looksLikeImageRequest(text) {
  return /\b(show|find|get|search)\b.*\b(picture|pictures|photo|photos|image|images)\b/i.test(text);
}

// ========================================
// IMAGE SEARCH V10
// ========================================

async function searchImages(query) {
  if (!currentSession) {
    showLogin();
    return;
  }

  query = getImageQuery(query);

  if (!query) {
    addMessage("Please tell me what pictures you want.", "edith");
    return;
  }

  addMessage("Show me pictures of " + query, "user");
  input.value = "";
  statusText.textContent = "SEARCHING FOR IMAGES...";

  const loading = addMessage("Searching for pictures...", "edith");

  try {
    const response = await fetch(
      "/api/images?q=" + encodeURIComponent(query),
      {
        headers: {
          Authorization: `Bearer ${currentSession.access_token}`
        }
      }
    );

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.error || "Image search failed.");
    }

    loading.remove();

    const images = Array.isArray(data.images) ? data.images : [];

    if (!images.length) {
      addMessage("I couldn't find pictures for " + query + ".", "edith");
      statusText.textContent = "SYSTEM ONLINE";
      return;
    }

    const introduction = document.createElement("div");
    introduction.className = "message edith";
    introduction.textContent =
      "I found " + images.length + " pictures of " + query + ".";

    messages.appendChild(introduction);

    const grid = document.createElement("div");
    grid.className = "imageGrid";

    images.forEach(item => {
      if (!item.url) return;

      const card = document.createElement("div");
      card.className = "imageCard";

      const img = document.createElement("img");
      img.alt = item.title || query;
      img.loading = "lazy";

      img.onerror = () => {
        img.remove();

        const fallback = document.createElement("div");
        fallback.className = "imageFallback";
        fallback.textContent = "Image unavailable. Open source below.";
        card.insertBefore(fallback, card.firstChild);
      };

      img.src = item.thumbnail || item.url;

      const title = document.createElement("div");
      title.className = "imageTitle";
      title.textContent = item.title || "Image";

      const source = document.createElement("div");
      source.className = "imageSource";

      if (item.source && /^https?:\/\//i.test(item.source)) {
        const link = document.createElement("a");
        link.href = item.source;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "View source";
        source.appendChild(link);
      } else {
        source.textContent = item.provider || "Image result";
      }

      card.appendChild(img);
      card.appendChild(title);
      card.appendChild(source);
      grid.appendChild(card);
    });

    messages.appendChild(grid);
    messages.scrollTop = messages.scrollHeight;

    statusText.textContent = "IMAGE SEARCH COMPLETE";

  } catch (error) {
    console.error("EDITH image search:", error);

    loading.textContent =
      "EDITH: I couldn't load the pictures. " + error.message;

    statusText.textContent = "IMAGE SEARCH ERROR";
  }
}

// ========================================
// NORMAL CHAT
// ========================================

async function sendMessage(text, webSearch = false) {
  text = String(text || "").trim();

  if (!text) return;

  if (!currentSession) {
    showLogin();
    return;
  }

  if (looksLikeImageRequest(text)) {
    await searchImages(text);
    return;
  }

  addMessage(text, "user");
  input.value = "";
  statusText.textContent = "EDITH IS THINKING...";

  const loading = addMessage("Thinking...", "edith");

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${currentSession.access_token}`
      },
      body: JSON.stringify({
        message: text,
        webSearch,
        sessionId: currentSession.user.id
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Server error: " + response.status);
    }

    const reply =
      data.reply || data.response || data.answer || data.content || data.message;

    if (!reply) throw new Error("Empty response");

    loading.textContent = "EDITH: " + reply;
    statusText.textContent = "SYSTEM ONLINE";
    messages.scrollTop = messages.scrollHeight;

  } catch (error) {
    console.error(error);
    loading.textContent = "EDITH: I cannot connect to my AI server. Please try again.";
    statusText.textContent = "CONNECTION ERROR";
  }
}

// ========================================
// BUTTONS
// ========================================

sendBtn.addEventListener("click", () => sendMessage(input.value));

webBtn.addEventListener("click", () => sendMessage(input.value, true));

imageBtn.addEventListener("click", () => {
  if (!input.value.trim()) {
    statusText.textContent = "ENTER WHAT PICTURE TO FIND";
    return;
  }

  searchImages(input.value);
});

input.addEventListener("keydown", event => {
  if (event.key === "Enter") sendMessage(input.value);
});

// ========================================
// RESTORE LOGIN
// ========================================

supabase.auth.getSession().then(({ data, error }) => {
  if (error) {
    console.error("Session error:", error.message);
    showLogin();
    return;
  }

  if (data.session) showChat(data.session);
  else showLogin();
});

console.log("EDITH V10 image interface online.");
