import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// GDELT Proxy Route
app.get("/api/gdelt", async (req, res) => {
  try {
    const { query, maxrecords = "25", sort = "DateDesc", mode = "ArtList" } = req.query;
    
    if (!query) {
      return res.status(400).json({ error: "Missing 'query' parameter" });
    }

    // Build the GDELT API URL
    const gdeltUrl = `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(query as string)}&mode=${mode}&format=json&maxrecords=${maxrecords}&sort=${sort}`;
    
    console.log(`Fetching from GDELT: ${gdeltUrl}`);
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    let response;
    try {
      response = await fetch(gdeltUrl, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
          "Accept": "application/json, text/plain, */*",
          "Accept-Language": "en-US,en;q=0.9",
          "Connection": "keep-alive"
        },
        signal: controller.signal
      });
    } catch (fetchErr: any) {
      clearTimeout(timeoutId);
      console.warn("GDELT fetch network failure:", fetchErr.message);
      return res.status(502).json({
        error: `Сбой сети при запросе к GDELT API (${fetchErr.message})`
      });
    }
    clearTimeout(timeoutId);

    if (!response.ok) {
      console.warn(`GDELT responded with status ${response.status}.`);
      const errMsg = response.status === 429 
        ? "Превышен лимит запросов к GDELT API (429 Too Many Requests)"
        : `Сервер GDELT вернул ошибку со статусом ${response.status}`;
      return res.status(response.status).json({
        error: errMsg
      });
    }
    
    const responseText = await response.text();
    if (!responseText || responseText.trim() === "") {
      console.warn("GDELT returned empty response.");
      return res.status(502).json({
        error: "Получен пустой ответ от серверов GDELT API"
      });
    }

    // Safely parse JSON to prevent "Unexpected token 'O'" and related parse errors.
    let data;
    try {
      data = JSON.parse(responseText);
    } catch (parseError) {
      console.warn("GDELT response was not valid JSON. Response start:", responseText.slice(0, 150));
      const cleanText = responseText.trim();
      let alertMsg = "Невалидный формат JSON от GDELT API";
      if (cleanText.startsWith("One or more")) {
        alertMsg = "Ошибка параметров поискового запроса: GDELT не смог обработать синтаксис запроса (ID/Param error)";
      }
      return res.status(400).json({
        error: alertMsg,
        rawResponse: responseText.slice(0, 500)
      });
    }

    return res.json(data);
  } catch (error: any) {
    console.error("Critical error in GDELT proxy handler:", error);
    return res.status(500).json({
      error: `Критическая ошибка проксирования: ${error.message}`
    });
  }
});

// Translation Route
app.post("/api/translate", async (req, res) => {
  try {
    const { texts, targetLanguage = "Russian" } = req.body;
    
    if (!texts || !Array.isArray(texts) || texts.length === 0) {
      return res.status(400).json({ error: "Invalid or empty 'texts' array" });
    }

    // Get the Gemini Client (fails gracefully if GEMINI_API_KEY is not defined)
    let ai;
    try {
      ai = getGeminiClient();
    } catch (e: any) {
      return res.status(400).json({ 
        error: "Gemini API key is not configured on the server", 
        details: e.message 
      });
    }

    // Call Gemini to translate in batch
    console.log(`Translating ${texts.length} items to ${targetLanguage}`);
    const prompt = `Translate the following news text elements into ${targetLanguage}. Maintain the exact order. Output as a JSON array of strings matching the length of the inputs.\n\nInput array:\n${JSON.stringify(texts, null, 2)}`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction: "You are a professional news translator. Translate titles, descriptions, and phrases accurately to Russian while maintaining a natural, objective, journalistic tone. Ensure you return ONLY a clean JSON array of strings with the exact same length and ordering as the input.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.STRING,
          },
          description: "An array of translated string items, parallel to the input list.",
        },
      },
    });

    const textResult = response.text;
    if (!textResult) {
      throw new Error("Empty response from Gemini translation model");
    }

    const translatedArr = JSON.parse(textResult);
    return res.json({ translations: translatedArr });
  } catch (error: any) {
    console.error("Error during translation:", error);
    return res.status(500).json({ 
      error: "Translation failed", 
      details: error.message 
    });
  }
});

// Lazy-initialized Gemini Client
let aiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not set in environment variables");
    }
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

// Vite Server Setup for active development and production serving
async function startServer() {
  const distPath = path.join(process.cwd(), "dist");
  const distIndexExists = fs.existsSync(path.join(distPath, "index.html"));
  
  console.log(`[Server] NODE_ENV is: ${process.env.NODE_ENV}`);
  console.log(`[Server] Checking if dist/index.html exists: ${distIndexExists}`);

  const isProduction = process.env.NODE_ENV === "production" && distIndexExists;

  if (!isProduction) {
    console.log("[Server] Starting in DEVELOPMENT mode with Vite dev middleware...");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    
    // Mount Vite dev server middleware
    app.use(vite.middlewares);
    
    // Explicit transformIndexHtml fallback for single page application index resolution
    app.use("*", async (req, res, next) => {
      if (req.originalUrl.startsWith("/api/")) {
        return next();
      }
      try {
        const indexPath = path.join(process.cwd(), "index.html");
        let html = fs.readFileSync(indexPath, "utf-8");
        html = await vite.transformIndexHtml(req.originalUrl, html);
        res.status(200).set({ "Content-Type": "text/html" }).send(html);
      } catch (err: any) {
        console.error("Vite html transform failed:", err);
        next(err);
      }
    });
  } else {
    console.log("[Server] Starting in PRODUCTION mode serving built dist assets...");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
