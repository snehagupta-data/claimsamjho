// ============================================================
//  YE FILE PAGE AUR GEMINI KE BEECH KA PUL HAI.
//  Page letter yahan bhejta hai, ye file Gemini ko deti hai,
//  Gemini ka jawab page ko wapas bhejti hai.
//  Gemini ki API key yahan nahi likhi hai. Wo Vercel ke
//  "Environment Variables" me GEMINI_API_KEY naam se rakhi hai,
//  taaki koi key chura na sake.
// ============================================================

const { SYSTEM_PROMPT } = require("./prompt.js");

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Only POST allowed" });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "GEMINI_API_KEY is not set on the server." });
  }

  const { letterText, fileBase64, fileType } = req.body || {};
  if (!letterText && !fileBase64) {
    return res.status(400).json({ error: "Paste the rejection letter or upload a file first." });
  }

  // Gemini ko bhejne wala hissa: instruction + letter
  const parts = [{ text: SYSTEM_PROMPT }];
  if (letterText) {
    parts.push({ text: "REJECTION LETTER:\n" + letterText });
  }
  if (fileBase64 && fileType) {
    parts.push({ inline_data: { mime_type: fileType, data: fileBase64 } });
  }

  try {
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [{ parts }],
          tools: [{ google_search: {} }],
          generationConfig: { temperature: 0.2 },
        }),
      }
    );

    const data = await response.json();
    if (!response.ok) {
      return res.status(502).json({
        error: "Gemini error: " + (data.error?.message || response.status),
      });
    }

    const text =
      data.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";

    // Gemini kabhi kabhi JSON ke aas paas ``` laga deta hai, use saaf karo
    const cleaned = text.replace(/```json|```/g, "").trim();
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    const result = JSON.parse(cleaned.slice(start, end + 1));

    return res.status(200).json(result);
  } catch (err) {
    return res.status(500).json({ error: "Something went wrong: " + err.message });
  }
};
