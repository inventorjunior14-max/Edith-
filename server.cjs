
require("dotenv").config();

const express = require("express");
const path = require("path");

const app = express();
app.use(express.json({ limit: "18mb" }));

// ========================================
// EDITH SETTINGS
// ========================================

const PORT = process.env.PORT || 3000;
const GROQ_API_KEY = process.env.GROQ_API_KEY;
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY;
const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY;

const CREATOR_EMAIL = "inventorjunior14@gmail.com";
const CHAT_MODEL = "qwen/qwen3.8-27b";
const MEMORY_TABLE = "edith_memory";

const conversations = new Map();
const MAX_HISTORY = 12;

// ========================================
// CHECK CONFIGURATION
// ========================================

function checkConfiguration() {
  const missing = [];

  if (!GROQ_API_KEY) missing.push("GROQ_API_KEY");
  if (!SUPABASE_URL) missing.push("SUPABASE_URL");
  if (!SUPABASE_PUBLISHABLE_KEY) missing.push("SUPABASE_PUBLISHABLE_KEY");
  if (!SUPABASE_SECRET_KEY) missing.push("SUPABASE_SECRET_KEY");

  return missing;
}

// ========================================
// VERIFY SIGNED-IN USER
// ========================================

async function getUser(req) {
  const token = (req.headers.authorization || "")
    .replace(/^Bearer\s+/i, "");

  if (!token) {
    throw new Error("Please sign in first.");
  }

  const response = await fetch(
    `${SUPABASE_URL}/auth/v1/user`,
    {
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${token}`
      }
    }
  );

  if (!response.ok) {
    throw new Error("Your login could not be verified. Please sign in again.");
  }

  const user = await response.json();

  return {
    id: user.id,
    email: (user.email || "").toLowerCase(),
    creator:
      (user.email || "").toLowerCase() === CREATOR_EMAIL
  };
}

// ========================================
// SUPABASE DATABASE
// ========================================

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
    throw new Error("EDITH could not access its memory database.");
  }

  return body ? JSON.parse(body) : [];
}

// ========================================
// LOAD USER MEMORY
// ========================================

async function loadMemory(userId) {
  const rows = await database(
    `${MEMORY_TABLE}?user_id=eq.${encodeURIComponent(userId)}&select=memory_key,memory_value`
  );

  return rows;
}

// ========================================
// SAVE USER MEMORY
// ========================================

async function saveMemory(userId, key, value) {
  if (
    typeof key !== "string" ||
    typeof value !== "string" ||
    !key.trim() ||
    !value.trim()
  ) {
    throw new Error("Memory key and value are required.");
  }

  await database(
    `${MEMORY_TABLE}?on_conflict=user_id,memory_key`,
    {
      method: "POST",
      headers: {
        Prefer: "resolution=merge-duplicates,return=minimal"
      },
      body: JSON.stringify({
        user_id: userId,
        memory_key: key.trim().slice(0, 100),
        memory_value: value.trim().slice(0, 2000)
      })
    }
  );
}

// ========================================
// HEALTH CHECK
// ========================================

app.get("/api/health", (req, res) => {
  res.json({
    online: true,
    assistant: "EDITH",
    version: "2.0",
    configured: checkConfiguration().length === 0
  });
});

// ========================================
// USER INFORMATION
// ========================================

app.get("/api/me", async (req, res) => {
  try {
    const user = await getUser(req);

    res.json({
      success: true,
      email: user.email,
      creator: user.creator,
      greeting: user.creator
        ? "Hello, Creator!"
        : "Hello!"
    });
  } catch (error) {
    res.status(401).json({
      success: false,
      error: error.message
    });
  }
});

// ========================================
// MEMORY: READ
// ========================================

app.get("/api/memory", async (req, res) => {
  try {
    const user = await getUser(req);
    const memory = await loadMemory(user.id);

    res.json({
      success: true,
      memory
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      error: error.message
    });
  }
});

// ========================================
// MEMORY: SAVE
// ========================================

app.post("/api/memory", async (req, res) => {
  try {
    const user = await getUser(req);
    const { key, value } = req.body;

    await saveMemory(user.id, key, value);

    res.json({
      success: true,
      message: "Memory saved."
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      error: error.message
    });
  }
});



// ========================================
// EDITH IMAGE SEARCH - VERSION 3
// ========================================

app.get("/api/images", async (req, res) => {
  try {
    const query = String(req.query.q || "").trim();

    if (!query) {
      return res.status(400).json({
        success: false,
        version: "3",
        error: "Enter an image search."
      });
    }

    const params = new URLSearchParams({
      action: "query",
      list: "search",
      srsearch: query,
      srnamespace: "6",
      srlimit: "12",
      srprop: "title",
      format: "json"
    });

    const response = await fetch(
      "https://commons.wikimedia.org/w/api.php?" + params,
      {
        headers: {
          "User-Agent": "EDITH-AI/3.0 (image search)"
        },
        signal: AbortSignal.timeout(15000)
      }
    );

    if (!response.ok) {
      throw new Error("Image provider returned HTTP " + response.status);
    }

    const data = await response.json();

    if (data.error) {
      throw new Error(data.error.info || "Image provider error.");
    }

    const pages = data.query?.search || [];

    const images = await Promise.all(
      pages.slice(0, 12).map(async page => {
        const infoParams = new URLSearchParams({
          action: "query",
          titles: page.title,
          prop: "imageinfo",
          iiprop: "url",
          iiurlwidth: "700",
          format: "json"
        });

        const infoResponse = await fetch(
          "https://commons.wikimedia.org/w/api.php?" + infoParams,
          {
            headers: {
              "User-Agent": "EDITH-AI/3.0 (image search)"
            },
            signal: AbortSignal.timeout(15000)
          }
        );

        if (!infoResponse.ok) return null;

        const infoData = await infoResponse.json();
        const imagePage = Object.values(
          infoData.query?.pages || {}
        )[0];

        const imageInfo = imagePage?.imageinfo?.[0];

        if (!imageInfo) return null;

        return {
          title: page.title,
          url: imageInfo.thumburl || imageInfo.url
        };
      })
    );

    const results = images.filter(Boolean);

    return res.json({
      success: true,
      version: "3",
      query,
      totalResults: results.length,
      images: results
    });

  } catch (error) {
    console.error("EDITH image search V3:", error);

    return res.status(503).json({
      success: false,
      version: "3",
      error: error.message
    });
  }
});


// ========================================
// CHAT WITH EDITH
// ========================================

app.post("/api/chat", async (req, res) => {
  try {
    const missing = checkConfiguration();

    if (missing.length) {
      return res.status(503).json({
        success: false,
        error: "Server setup is incomplete: " + missing.join(", ")
      });
    }

    const user = await getUser(req);

    const message = String(
      req.body.message || req.body.text || ""
    ).trim();

    const image = req.body.image || req.body.imageData || null;

    if (!message && !image) {
      return res.status(400).json({
        success: false,
        error: "Write a message or attach an image."
      });
    }

    if (image) {
      if (
        typeof image !== "string" ||
        !/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(image)
      ) {
        return res.status(400).json({
          success: false,
          error: "Please send a supported image."
        });
      }

      if (image.length > 14 * 1024 * 1024) {
        return res.status(413).json({
          success: false,
          error: "That image is too large. Please choose a smaller one."
        });
      }
    }

    let history = conversations.get(user.id) || [];

    const memory = await loadMemory(user.id);

    const memoryText = memory.length
      ? memory.map(item =>
          `${item.memory_key}: ${item.memory_value}`
        ).join("\n")
      : "No saved memories yet.";

    const systemPrompt = `
You are EDITH, a friendly and intelligent personal AI assistant.

Your creator is Lumonko Daniel.
The creator's verified email is ${CREATOR_EMAIL}.

The current signed-in user's verified email is ${user.email}.
Is this the creator? ${user.creator ? "YES" : "NO"}.

If the creator is signed in, greet him as Creator when appropriate.
Never claim another user is the creator.
Use simple English and short answers.
Be helpful, respectful and honest.
Never invent facts.
You can understand images sent by the user.
Describe only what you can reasonably see.
Do not claim you can identify a person's real-world identity from a photo.

Saved user memories:
${memoryText}
`;

    const content = [];

    if (message) {
      content.push({
        type: "text",
        text: message
      });
    } else {
      content.push({
        type: "text",
        text: "Please describe this image."
      });
    }

    if (image) {
      content.push({
        type: "image_url",
        image_url: {
          url: image
        }
      });
    }

    const messages = [
      {
        role: "system",
        content: systemPrompt
      },
      ...history,
      {
        role: "user",
        content
      }
    ];

    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${GROQ_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: CHAT_MODEL,
          messages,
          temperature: 0.6,
          max_completion_tokens: 1200
        })
      }
    );

    const result = await response.json();

    if (!response.ok) {
      console.error("Groq error:", result);

      throw new Error(
        result.error?.message || "EDITH's AI service is unavailable."
      );
    }

    const reply =
      result.choices?.[0]?.message?.content;

    if (!reply) {
      throw new Error("EDITH received an empty AI response.");
    }

    history.push({
      role: "user",
      content: message || "Please describe this image."
    });

    history.push({
      role: "assistant",
      content: reply
    });

    conversations.set(
      user.id,
      history.slice(-MAX_HISTORY)
    );

    res.json({
      success: true,
      reply,
      email: user.email,
      creator: user.creator
    });

  } catch (error) {
    console.error("EDITH chat error:", error);

    res.status(500).json({
      success: false,
      error: error.message || "Something went wrong."
    });
  }
});

// ========================================
// EDITH AI IMAGE GENERATOR
// ========================================

app.post("/api/generate-image", async (req, res) => {
  try {
    const user = await getUser(req);

    const prompt = String(req.body.prompt || "").trim();

    if (!prompt) {
      return res.status(400).json({
        success: false,
        error: "Please describe the image."
      });
    }

    if (prompt.length > 1000) {
      return res.status(400).json({
        success: false,
        error: "Image description is too long."
      });
    }

    const imageUrl =
      "https://image.pollinations.ai/prompt/" +
      encodeURIComponent(prompt) +
      "?width=768&height=768&safe=true";

    res.json({
      success: true,
      assistant: "EDITH",
      creator: user.creator,
      imageUrl,
      message: "Your image is ready to generate!"
    });

  } catch (error) {
    res.status(401).json({
      success: false,
      error: "Please log in before generating images."
    });
  }
});

// ========================================
// WEBSITE FILES
// ========================================

app.use(express.static(path.join(__dirname, "dist")));

app.use((req, res, next) => {
  if (req.method !== "GET") {
    return next();
  }

  res.sendFile(
    path.join(__dirname, "dist", "index.html"),
    error => {
      if (error) next(error);
    }
  );
});

// ========================================
// ERROR HANDLER
// ========================================

app.use((error, req, res, next) => {
  console.error(error);

  if (res.headersSent) {
    return next(error);
  }

  res.status(500).json({
    success: false,
    error: "EDITH server error."
  });
});

// ========================================
// START EDITH
// ========================================

app.listen(PORT, () => {
  console.log(`EDITH online on port ${PORT}`);

  const missing = checkConfiguration();

  if (missing.length) {
    console.log("Missing environment variables:", missing);
  } else {
    console.log("EDITH configuration loaded.");
  }
});
