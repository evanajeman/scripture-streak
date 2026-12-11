import { createClient } from "@supabase/supabase-js";

const OPENAI_URL = "https://api.openai.com/v1/chat/completions";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });
  if (!process.env.OPENAI_API_KEY) return res.status(503).json({ error: "Quiz service is not configured yet." });
  const authorization = req.headers.authorization || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (!token || !supabaseUrl || !supabaseAnonKey) return res.status(401).json({ error: "Sign in to take a meaning quiz." });
  const authClient = createClient(supabaseUrl, supabaseAnonKey);
  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !authData?.user) return res.status(401).json({ error: "Your session expired. Sign in again." });
  const body = req.body || {};
  const verses = Array.isArray(body.verses) ? body.verses : [];
  if (!body.reference || verses.length < 1 || verses.length > 4) return res.status(400).json({ error: "Choose between one and four verses." });
  if (verses.some(v => typeof v.text !== "string" || v.text.length > 5000 || !Number.isInteger(v.verse))) return res.status(400).json({ error: "Invalid verse data." });

  const verseInput = verses.map(v => ({ reference: `${body.reference}:${v.verse}`, text: v.text }));
  const prompt = `Create one age-appropriate, meaning-based multiple-choice comprehension question for EACH scripture verse below. Ask what the verse teaches, means, or describes; do not ask the reader to finish or quote the verse. Ground every correct answer strictly in that verse. Use simple, respectful language. Each question must have exactly four concise options, exactly one correct answer, and a one-sentence explanation. Distractors must be plausible but clearly incorrect based only on the verse. Do not introduce doctrine or details not present in the verse. Return JSON only in this shape: {"questions":[{"verseReference":"...","question":"...","options":["...","...","...","..."],"correctIndex":0,"explanation":"..."}]}. Preserve the input order.\n\nSCRIPTURE VERSES:\n${JSON.stringify(verseInput)}`;
  try {
    const response = await fetch(OPENAI_URL, {
      method: "POST",
      headers: { "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: process.env.OPENAI_MODEL || "gpt-4o-mini", temperature: 0.2, response_format: { type: "json_object" }, messages: [
        { role: "system", content: "You create careful scripture comprehension quizzes. Return valid JSON only." },
        { role: "user", content: prompt }
      ] })
    });
    const data = await response.json();
    if (!response.ok) return res.status(502).json({ error: "Quiz provider could not generate questions." });
    const parsed = JSON.parse(data.choices?.[0]?.message?.content || "{}");
    const questions = parsed.questions;
    if (!Array.isArray(questions) || questions.length !== verses.length || questions.some(q =>
      typeof q.question !== "string" || !Array.isArray(q.options) || q.options.length !== 4 || q.options.some(option => typeof option !== "string") ||
      !Number.isInteger(q.correctIndex) || q.correctIndex < 0 || q.correctIndex > 3 || typeof q.explanation !== "string" || typeof q.verseReference !== "string"
    )) return res.status(502).json({ error: "Quiz provider returned an invalid question set." });
    return res.status(200).json({ questions });
  } catch { return res.status(500).json({ error: "Unable to create the quiz right now." }); }
}
