
require("dotenv").config();

const express = require("express");
const path = require("path");

const app = express();
app.use(express.json({ limit: "20mb" }));

const PORT = process.env.PORT || 3000;
const GROQ_API_KEY = process.env.GROQ_API_KEY;
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY;
const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY;

const CREATOR_EMAIL = "inventorjunior14@gmail.com";
const MEMORY_TABLE = "edith_memory";

async function getUser(req) {
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");

  if (!token) throw new Error("Please sign in first.");

  const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${token}`
    }
  });

  if (!response.ok) throw new Error("Login verification failed.");

  const user = await response.json();

  return {
    id: user.id,
    email: (user.email || "").toLowerCase(),
    creator: (user.email || "").toLowerCase() === CREATOR_EMAIL
  };
}

async function database(endpoint, options = {}) {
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

  const body = await response.text();

  if (!response.ok) {
    console.error("Database error:", body);
    throw new Error("EDITH memory database error.");
  }

  return body ? JSON.parse(body) : [];
}

async function getMemory(userId) {
  const ids = [userId, "edith-user"];
  const filter = ids.map(id => `"${id}"`).join(",");

  return database(
    `${MEMORY_TABLE}?select=memory_key,memory_value` +
    `&user_id=in.(${encodeURIComponent(filter)})` +
    "&order=created_at.desc&limit=25"
  );
}

async function saveMemory(userId, userText, reply) {
  await database(MEMORY_TABLE, {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({
      user_id: userId,
      memory_key: `conversation_${Date.now()}`,
      memory_value: JSON.stringify({
        user: userText,
        assistant: reply
      })
    })
  });
}

app.get("/api/health", (req, res) => {
  res.json({ online: true, assistant: "EDITH" });
});

// Search for real pictures using Wikimedia Commons.
app.get("/api/images", async (req, res) => {
  try {
    const query = String(req.query.q || "").trim();

    if (!query) {
      return res.status(400).json({ error: "Enter an image search." });
    }

    const url = new URL("https://commons.wikimedia.org/w/api.php");
    url.searchParams.set("action", "query");
    url.searchParams.set("generator", "search");
    url.searchParams.set("gsrsearch", query);
    url.searchParams.set("gsrnamespace", "6");
    url.searchParams.set("gsrlimit", "12");
    url.searchParams.set("prop", "imageinfo");
    url.searchParams.set("iiprop", "url");
    url.searchParams.set("iiurlwidth", "700");
    url.searchParams.set("format", "json");

    const response = await fetch(url, {
      headers: { "User-Agent": "EDITH-AI/1.0 (personal assistant)" }
    });

    if (!response.ok) throw new Error("Image search failed.");

    const data = await response.json();
    const pages = Object.values(data.query?.pages || {});

    const images = pages
      .filter(page => page.imageinfo?.[0]?.thumburl)
      .map(page => ({
        title: page.title.replace(/^File:/, ""),
        image: page.imageinfo[0].thumburl,
        original: page.imageinfo[0].url
      }));

    res.json({ images });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not search for pictures." });
  }
});

app.post("/api/chat", async (req, res) => {
  try {
    if (!GROQ_API_KEY) {
      return res.status(500).json({ error: "Groq API key is missing." });
    }

    const user = await getUser(req);
    const message = String(req.body.message || "").trim();

    if (!message) {
      return res.status(400).json({ error: "Please enter a message." });
    }

    const memory = await getMemory(user.id);

    const identity = user.creator
      ? "The verified user is Lumonko Daniel, your creator. Address him as Creator."
      : "This user is not your verified creator. Do not call them Creator.";

    const memoryText = memory.map(item =>
      `${item.memory_key}: ${item.memory_value}`
    ).join("\n");

    const systemPrompt = `
You are EDITH, a friendly, intelligent personal AI assistant.

${identity}

Your creator is Lumonko Daniel.
Creator email: ${CREATOR_EMAIL}

Rules:
- Use simple English and short answers.
- Remember the conversation context below.
- Never invent facts, image links, or sources.
- Do not claim you have displayed pictures unless pictures were actually returned.
- Be helpful, respectful and safe.

Previous memory:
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
          max_tokens: 800
        })
      }
    );

    const result = await response.json();

    if (!response.ok) {
      console.error("Groq error:", result);
      return res.status(502).json({ error: "AI service error." });
    }

    const reply = result.choices?.[0]?.message?.content ||
      "I could not prepare an answer.";

    try {
      await saveMemory(user.id, message, reply);
    } catch (error) {
      console.error("Memory save error:", error.message);
    }

    res.json({
      reply,
      creator: user.creator,
      creatorName: user.creator ? "Lumonko Daniel" : null
    });

  } catch (error) {
    console.error("Chat error:", error);
    res.status(500).json({ error: error.message });
  }
});

app.use(express.static(path.join(__dirname, "dist")));

app.use((req, res, next) => {
  if (req.method !== "GET") return next();
  res.sendFile(path.join(__dirname, "dist", "index.html"));
});

app.listen(PORT, () => {
  console.log(`EDITH online on port ${PORT}`);
});
  
