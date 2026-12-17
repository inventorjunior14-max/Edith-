
require("dotenv").config();

const express = require("express");
const path = require("path");

const app = express();
app.use(express.json({ limit: "20mb" }));

const PORT = process.env.PORT || 3000;
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY;
const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY;
const GROQ_API_KEY = process.env.GROQ_API_KEY;

const CREATOR_EMAIL = "inventorjunior14@gmail.com";
const TABLE = "edith_memory";

async function identifyUser(req) {
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");

  if (!token || !SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
    throw new Error("Please sign in to EDITH again.");
  }

  const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${token}`
    }
  });

  if (!response.ok) {
    throw new Error("Your login could not be verified. Please sign in again.");
  }

  const user = await response.json();
  const email = (user.email || "").toLowerCase();

  return {
    id: user.id,
    email,
    isCreator: email === CREATOR_EMAIL
  };
}

async function databaseRequest(endpoint, options = {}) {
  if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
    throw new Error("Supabase server settings are missing.");
  }

  const response = await fetch(
    `${SUPABASE_URL}/rest/v1/${endpoint}`,
    {
      ...options,
      headers: {
        apikey: SUPABASE_SECRET_KEY,
        Authorization: `Bearer ${SUPABASE_SECRET_KEY}`,
        "Content-Type": "application/json",
        ...(options.headers || {})
      }
    }
  );

  const text = await response.text();

  if (!response.ok) {
    console.error("Supabase error:", text);
    throw new Error("EDITH could not access her memory database.");
  }

  return text ? JSON.parse(text) : [];
}

async function loadMemory(userId) {
  const ids = [userId];

  // Preserve access to the earlier shared EDITH memories.
  if (userId !== "edith-user") ids.push("edith-user");

  const filter = ids.map(id => `"${id}"`).join(",");
  const endpoint =
    `${TABLE}?select=memory_key,memory_value,created_at` +
    `&user_id=in.(${encodeURIComponent(filter)})` +
    `&order=created_at.desc&limit=20`;

  return databaseRequest(endpoint);
}

async function saveConversation(userId, userMessage, assistantReply) {
  const record = {
    user_id: userId,
    memory_key: `chat_${Date.now()}`,
    memory_value: JSON.stringify({
      user: userMessage,
      edith: assistantReply
    })
  };

  await databaseRequest(TABLE, {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify(record)
  });
}

app.get("/api/health", (req, res) => {
  res.json({ online: true, assistant: "EDITH" });
});

app.post("/api/chat", async (req, res) => {
  try {
    if (!GROQ_API_KEY) {
      return res.status(500).json({ error: "Groq API key is missing." });
    }

    const identity = await identifyUser(req);
    const message = String(req.body.message || "").trim();

    if (!message) {
      return res.status(400).json({ error: "Please enter a message." });
    }

    const memory = await loadMemory(identity.id);

    const identityPrompt = identity.isCreator
      ? "The verified user is Lumonko Daniel, your creator and inventor. Address him as Creator when natural. His verified email is inventorjunior14@gmail.com."
      : "The user is signed in, but is not your verified creator. Never call this user your creator.";

    const memoryText = memory.map(item =>
      `${item.memory_key}: ${item.memory_value}`
    ).join("\n");

    const systemPrompt = `
You are EDITH, a friendly and intelligent personal AI assistant created by Lumonko Daniel.

${identityPrompt}

Rules:
- Use simple English and short answers.
- Remember useful conversation context provided below.
- Never invent facts, links, images, or sources.
- If you do not know something, say so.
- Help the user learn and build projects safely.
- Do not claim to display an image unless an actual image is supplied.

Saved conversation memory:
${memoryText}
`;

    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${GROQ_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: message }
          ],
          temperature: 0.6,
          max_tokens: 700
        })
      }
    );

    const result = await response.json();

    if (!response.ok) {
      console.error("Groq error:", result);
      return res.status(502).json({
        error: "EDITH could not get an AI response."
      });
    }

    const reply =
      result.choices?.[0]?.message?.content ||
      "I could not create a response. Please try again.";

    try {
      await saveConversation(identity.id, message, reply);
    } catch (memoryError) {
      console.error("Memory save failed:", memoryError.message);
    }

    res.json({
      reply,
      creator: identity.isCreator,
      name: identity.isCreator ? "Lumonko Daniel" : null
    });

  } catch (error) {
    console.error("EDITH error:", error.message);
    res.status(500).json({ error: error.message });
  }
});

app.use(express.static(path.join(__dirname, "dist")));

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "dist", "index.html"));
});

app.listen(PORT, () => {
  console.log(`EDITH is online on port ${PORT}`);
});
      
