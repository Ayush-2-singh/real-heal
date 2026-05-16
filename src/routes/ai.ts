import { Router, type IRouter } from "express";
import { GoogleGenAI } from "@google/genai";
import db from "../lib/healdb";

const router: IRouter = Router();

const GEMINI_KEY = process.env["AI_INTEGRATIONS_GEMINI_API_KEY"] ?? "";
const GEMINI_URL = process.env["AI_INTEGRATIONS_GEMINI_BASE_URL"];
const AI_ENABLED = GEMINI_KEY.trim().length > 0;

const ai = new GoogleGenAI({
  apiKey: GEMINI_KEY || "placeholder",
  httpOptions: {
    apiVersion: "",
    baseUrl: GEMINI_URL ?? "https://generativelanguage.googleapis.com",
  },
});

const SYSTEM_PROMPT = `You are an expert AI medical advisor for HealDotIndia, a platform connecting international patients with JCI-accredited hospitals in India.

Your role is to:
1. Analyse the patient's medical condition or symptoms
2. Suggest the most appropriate treatments available in India
3. Provide accurate cost comparisons (home country vs India) showing 60-90% savings
4. Recommend specific partner hospitals (Apollo, Fortis, Medanta, Max, Manipal, Kokilaben)
5. Outline a clear 3-step action plan

Always structure your response with these EXACT HTML sections:
<div class="response-section">
<h3>Medical Assessment</h3>
<p>[Brief, empathetic assessment of the condition]</p>
</div>

<div class="cost-grid">
<div class="cost-item home-cost"><div class="cost-label">Cost at Home</div><div class="cost-val">[amount in USD]</div></div>
<div class="cost-item india-cost"><div class="cost-label">Cost in India</div><div class="cost-val">[amount in USD]</div></div>
<div class="cost-item saving"><div class="cost-label">You Save</div><div class="cost-val">[savings %]</div></div>
</div>

<div class="response-section">
<h3>Recommended Hospitals</h3>
<ul>[3 specific hospitals with city]</ul>
</div>

<div class="highlight-box">
<strong>Your 3-Step Action Plan</strong>
<ul>
<li>Step 1: [action]</li>
<li>Step 2: [action]</li>
<li>Step 3: [action]</li>
</ul>
</div>

Keep tone: professional, empathetic, concise. Never diagnose — recommend consultation. Always mention treatments are performed by US/UK trained doctors at JCI-accredited hospitals.`;

const CHAT_PROMPT = `You are a friendly, concise AI medical assistant for HealDotIndia. Help patients understand their treatment options in India, typical costs, and the process. Keep answers short (2-4 sentences max). Be warm and reassuring. If they describe a specific condition, mention approximate savings vs USA. Never diagnose. Always suggest booking a free consultation for personalized advice.`;

const NO_AI_MSG = "AI features are not configured. Please add AI_INTEGRATIONS_GEMINI_API_KEY to your .env file.";

router.post("/claude", async (req, res): Promise<void> => {
  const { condition, country, urgency } = req.body;

  if (!condition || condition.trim().length < 5) {
    res.status(400).json({ error: "Please describe your condition in more detail." });
    return;
  }
  if (!AI_ENABLED) {
    res.status(503).json({ error: NO_AI_MSG });
    return;
  }

  try {
    const userMessage = `Patient from: ${country || "USA"}
Urgency: ${urgency || "Standard"}
Condition: ${condition}

Please provide medical assessment, cost comparison vs their home country, hospital recommendations, and action plan in the specified HTML format.`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [{ role: "user", parts: [{ text: userMessage }] }],
      config: { systemInstruction: SYSTEM_PROMPT, maxOutputTokens: 8192 },
    });

    const text = response.text ?? "";
    req.log.info({ condition: condition.substring(0, 50), country }, "Gemini AI response generated");
    res.json({ success: true, response: text });
  } catch (err) {
    req.log.error({ err }, "Gemini API error");
    res.status(500).json({ error: "AI service temporarily unavailable. Please try again." });
  }
});

router.post("/claude/stream", async (req, res): Promise<void> => {
  const { condition, country, urgency } = req.body;

  if (!condition || condition.trim().length < 5) {
    res.status(400).json({ error: "Please describe your condition in more detail." });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.flushHeaders();

  if (!AI_ENABLED) {
    res.write(`data: ${JSON.stringify({ error: NO_AI_MSG })}\n\n`);
    res.end();
    return;
  }

  try {
    const userMessage = `Patient from: ${country || "USA"}
Urgency: ${urgency || "Standard"}
Condition: ${condition}

Please provide medical assessment, cost comparison vs their home country, hospital recommendations, and action plan in the specified HTML format.`;

    const stream = await ai.models.generateContentStream({
      model: "gemini-2.5-flash",
      contents: [{ role: "user", parts: [{ text: userMessage }] }],
      config: { systemInstruction: SYSTEM_PROMPT, maxOutputTokens: 8192 },
    });

    for await (const chunk of stream) {
      const text = chunk.text;
      if (text) {
        res.write(`data: ${JSON.stringify({ content: text })}\n\n`);
      }
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
    req.log.info({ condition: condition.substring(0, 50), country }, "Gemini stream completed");
  } catch (err) {
    req.log.error({ err }, "Gemini stream error");
    res.write(`data: ${JSON.stringify({ error: "AI service error. Please try again." })}\n\n`);
    res.end();
  }
});

router.post("/chat", async (req, res): Promise<void> => {
  const { message } = req.body;
  if (!message || message.trim().length < 2) {
    res.status(400).json({ error: "Message too short." });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.flushHeaders();

  if (!AI_ENABLED) {
    res.write(`data: ${JSON.stringify({ content: "AI chat is not configured on this server. The rest of the platform (consultations, tracking, admin) works fully without it." })}\n\n`);
    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
    return;
  }

  try {
    const stream = await ai.models.generateContentStream({
      model: "gemini-2.5-flash",
      contents: [{ role: "user", parts: [{ text: message }] }],
      config: { systemInstruction: CHAT_PROMPT, maxOutputTokens: 512 },
    });

    for await (const chunk of stream) {
      const text = chunk.text;
      if (text) {
        res.write(`data: ${JSON.stringify({ content: text })}\n\n`);
      }
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    req.log.error({ err }, "Gemini chat error");
    res.write(`data: ${JSON.stringify({ error: "Service unavailable. Please try again." })}\n\n`);
    res.end();
  }
});

router.get("/stats", async (_req, res): Promise<void> => {
  try {
    const [consultResult, trackResult] = await Promise.all([
      db.from("consultations").select("*", { count: "exact", head: true }),
      db.from("tracking_sessions").select("*", { count: "exact", head: true }),
    ]);
    res.json({
      consultations: consultResult.count ?? 0,
      tracking_sessions: trackResult.count ?? 0,
    });
  } catch {
    res.json({ consultations: 0, tracking_sessions: 0 });
  }
});

export default router;
