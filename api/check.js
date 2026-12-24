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
    // Gemini kabhi kabhi "high demand" bol kar mana kar deta hai.
    // Isliye 3 baar koshish karo, beech me thoda ruk kar.
    let response, data;
    const models = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];
    for (let attempt = 1; attempt <= 4; attempt++) {
      const model = models[Math.min(attempt - 1, models.length - 1)];
      response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: { temperature: 0.2 },
          }),
        }
      );
      data = await response.json();
      if (response.ok) break;
      const msg = data.error?.message || "";
      const busy = response.status === 503 || /high demand|overloaded/i.test(msg);
      if (!busy || attempt === 4) break;
      await new Promise((r) => setTimeout(r, attempt * 4000));
    }

    if (!response.ok) {
      return res.status(502).json({
        error:
          "The AI is busy right now. Please wait a minute and press Check my claim again.",
      });
    }

    const text =
      data.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";

    // Gemini kabhi kabhi JSON ke aas paas ``` laga deta hai, use saaf karo
    const cleaned = text.replace(/```json|```/g, "").trim();
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    const result = JSON.parse(cleaned.slice(start, end + 1));

    // Proof link Gemini ke bharose nahi: plan pehchano, link code se jodo.
    const POLICY_LINKS = [
      [/optima secure|hdfc ergo/i, "https://www.hdfcergo.com/docs/default-source/downloads/policy-wordings/health/my-optima-secure_old_pws.pdf"],
      [/care supreme|care health/i, "https://algatesinsurance.in/resources/policy-documents/care-health/supreme-policy-wordings.pdf"],
      [/reassure|niva bupa/i, "https://indiainsurances.com/policy/niva-bupa-health-insurance/reassure-2-0-nbhhlip27054v032627"],
      [/star comprehensive|star health/i, "https://s3.ap-south-1.amazonaws.com/ditto-partners/Comprehensive_Policy_Wording_2282f6da9f.pdf"],
      [/icici lombard|ihealth/i, "https://www.icicilombard.com/docs/default-source/policy-wordings-product-brochure/complete-health-insurance-(ihealth)-new.pdf"],
      [/activ one|aditya birla/i, "https://www.adityabirlacapital.com/healthinsurance/assets/pdf/active-one/SAVR/product-information/policy-document.PDF"],
      [/prohealth|manipalcigna/i, "https://www.manipalcigna.com/documents/20124/350424/ProHealth-V8-TnC-Withdrawn.pdf/30889a45-9b6a-aaea-47f3-e2a902150e31?t=1754062974288"],
    ];
    // Hisaab aur verdict takraye to hisaab jeetega
    if (result.months_elapsed > 0 && result.waiting_months > 0) {
      if (result.months_elapsed > result.waiting_months && /fair/i.test(result.verdict) && !/unfair/i.test(result.verdict)) {
        result.verdict = "Rejection looks unfair";
      }
      if (result.months_elapsed < result.waiting_months && /unfair/i.test(result.verdict)) {
        result.verdict = "Rejection looks fair";
      }
    }
    const haystack = (result.plan_found || "") + " " + (letterText || "");
    for (const [pattern, link] of POLICY_LINKS) {
      if (pattern.test(haystack)) { result.proof_link = link; break; }
    }

    return res.status(200).json(result);
  } catch (err) {
    return res.status(500).json({ error: "Something went wrong: " + err.message });
  }
};
