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
    for (let attempt = 1; attempt <= 6; attempt++) {
      const model = models[(attempt - 1) % models.length];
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
      if (!busy || attempt === 6) break;
      await new Promise((r) => setTimeout(r, attempt * 4000));
    }

    if (!response.ok) {
      return res.status(502).json({
        error:
          "We could not check your letter just now. Please wait a minute and press Check my claim again. Your letter is still in the box.",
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
      [/Star\s+Health\s+Assure/i, "https://d28c6jni2fmamz.cloudfront.net/Policy_Star_Health_Assure_Insurance_Policy_V_9_c53663e68a.pdf"],
      [/Diabetes\s+Safe/i, "https://d28c6jni2fmamz.cloudfront.net/Policy_Diabetes_Safe_Insurance_Policy_V_19_6347629ec3.pdf"],
      [/Energy/i, "https://cdn.oasr.in/oa-site/cms-uploads/media/energy_combined_pw_cis_48a90a0dbc.pdf"],
      [/Health\s+Premia/i, "https://s3.ap-south-1.amazonaws.com/ditto-partners/Health_Premia_Silver_Policy_Wording_4eeceda84a.pdf"],
      [/Care\s+Freedom/i, "https://cms.careinsurance.com/upload_master/landingpages/upload/care-freedom-t-c-effective-from-3-september-2025-.pdf"],
      [/Care\s+Heart/i, "https://cms.careinsurance.com/cms/public/uploads/download_center/care-heart---policy-terms-and-conditions-(effective-from-03-september-2025).pdf"],
      [/Elevate/i, "https://www.phonepe.com/apollo/pdf/icici-elevate-policy-wordings.pdf"],
      [/Activ\s+Care/i, "https://ditto-partners.s3.ap-south-1.amazonaws.com/Aditya+Birla/Activ+Care-Policy+wording.pdf"],
      [/MediCare\s+Plus/i, "https://www.tataaig.com/s3/Tata_AIG_Medi_Care_Plus_e8a0cf5358.pdf"],
      [/My\s+Health\s+Care\s+Plan/i, "https://www.bajajgeneralinsurance.com/download-documents/health-insurance/my-health-care-plan-(plan-6)/MY-HEALTH-CARE-PLAN-(PLAN-6)_PF_POLICY-WORDINGS.pdf"],
      [/Arogya\s+Sanjeevani/i, "https://content.sbigeneral.in/uploads/Arogya_Sanjeevani_SBI_General_Insurance_Company_Limited_Policy_Wordings_76454d98e3.pdf"],
      [/Super\s+Health\s+Insurance/i, "https://s3.ap-south-1.amazonaws.com/ditto-partners/SBI_Super_Health_Platinum_Policy_Wording_d30ec53a27.pdf"],
      [/New\s+India\s+Floater\s+Mediclaim/i, "https://wwwtr.newindia.co.in/assets/docs/know-more/health/floater-mediclaim-policy/Policy%20Clause%20New%20India%20Floater%20Mediclaim%20Policy%20(1)%20(1).pdf"],
      [/Individual\s+Health/i, "https://ditto-partners.s3.ap-south-1.amazonaws.com/United+India/Individual+_+Senior+Citizen+Policy-Policy+wording.pdf"],
      [/National\s+Mediclaim\s+Plus/i, "https://s3.ap-south-1.amazonaws.com/ditto-partners/National_Mediclaim_Plus_Policy_Wording_c298d5db1b.pdf"],
      [/HealthWise/i, "https://irdai.gov.in/documents/37343/931203/REL_HealthWisePolicy%281%29_2017-2018.pdf/6769dbfc-e412-06ca-f466-2beee2b12086?version=1.1&t=1668426192329&download=true"],
      [/Health\s+Absolute/i, "https://assets.generalicentralinsurance.com/strapi/health_absolute_policy_wording_c92d2d0c63.pdf"],
      [/Health\s+Prime\s+Connect/i, "https://c-11156-20220105-www-libertyinsurance-in.i.icims.com/Docx/Health%20Prime%20Connect%20-%20Policy%20Wordings%20(UIN%20-%20LIBHLIP25037V032425)%20(Effective%20from%2030.09.2024)_06_04_26.pdf"],
      [/optima secure/i, "https://www.hdfcergo.com/docs/default-source/downloads/policy-wordings/health/my-optima-secure_old_pws.pdf"],
      [/care supreme/i, "https://algatesinsurance.in/resources/policy-documents/care-health/supreme-policy-wordings.pdf"],
      [/reassure/i, "https://indiainsurances.com/policy/niva-bupa-health-insurance/reassure-2-0-nbhhlip27054v032627"],
      [/star comprehensive/i, "https://s3.ap-south-1.amazonaws.com/ditto-partners/Comprehensive_Policy_Wording_2282f6da9f.pdf"],
      [/complete health insurance|ihealth/i, "https://www.icicilombard.com/docs/default-source/policy-wordings-product-brochure/complete-health-insurance-(ihealth)-new.pdf"],
      [/activ one/i, "https://www.adityabirlacapital.com/healthinsurance/assets/pdf/active-one/SAVR/product-information/policy-document.PDF"],
      [/prohealth/i, "https://www.manipalcigna.com/documents/20124/350424/ProHealth-V8-TnC-Withdrawn.pdf/30889a45-9b6a-aaea-47f3-e2a902150e31?t=1754062974288"],
      [/Family\s+Health\s+Optima/i, "https://s3.ap-south-1.amazonaws.com/ditto-partners/Family_Health_Optima_Policy_Wording_b9753cb4f0.pdf"],
      [/Young\s+Star/i, "https://d28c6jni2fmamz.cloudfront.net/Policy_Young_Star_Insurance_Policy_V_15_2acca6f090.pdf"],
      [/Medi\s+Classic/i, "https://d28c6jni2fmamz.cloudfront.net/Policy_Medi_Classic_Insurance_Policy_Individual_V_24_efeec2343d.pdf"],
      [/Senior\s+Citizens\s+Red\s+Carpet/i, "https://s3.ap-south-1.amazonaws.com/ditto-partners/Red_Carpet_Senior_Citizen_Policy_Wording_caa26d8b9c.pdf"],
      [/Optima\s+Restore/i, "https://customer-portal-assets.hdfcergo.com/documents/PolicyWordings_OptimaRestore-811520192624.pdf"],
      [/my[:\s]?health\s+Suraksha/i, "https://customer-portal-assets.hdfcergo.com/documents/myhealth-suraksha---pww-533762769949.pdf"],
      [/Health\s+Companion/i, "https://transactions.nivabupa.com/pages/doc/policy_wording/Health-Companion_Variant-1-2-3-EFF_Policy-Wording.pdf?v=1.4"],
      [/Senior\s+First/i, "https://www.nivabupa.com/content/dam/nivabupa/PDF/senior-first/Senior_First_Policy_Wordings.pdf"],
      [/Care\s+Advantage/i, "https://cms.careinsurance.com/cms/public/uploads/download_center/care-advantage---policy-terms-&-condition-(effective-from-02-jun-2026).pdf"],
      [/Care\s+Plus/i, "https://irdai.gov.in/documents/37343/931203/CHIHLIP22047V012122_HEALTH2082.pdf/68d457ef-a927-0d1a-df73-4d9f0999822f?version=1.1&t=1668769091888&download=true"],
      [/Health\s+AdvantEdge/i, "https://ditto-partners.s3.ap-south-1.amazonaws.com/ICICI+Lombard/Health+AdvantEdge-Policy+Wording.pdf"],
      [/Health\s+Booster/i, "https://www.icicilombard.com/docs/default-source/default-document-library/health-booster_pw.pdf"],
      [/Activ\s+Health\s+Platinum/i, "https://www.adityabirlacapital.com/healthinsurance/buy-insurance-online/assets/policy-wording/platinum.pdf"],
      [/MediCare\s+Premier/i, "https://tataaig.com/s3/Tata_AIG_Medi_Care_Premier_2f02f3813c.pdf"],
      [/MediCare/i, "https://www.tataaig.com/s3/Tata_AIG_Medi_Care_PW_b34c9c6817.pdf"],
      [/Health\s+Guard/i, "https://s3.ap-south-1.amazonaws.com/ditto-partners/Health_Guard_Platinum_Policy_Wording_397732c66a.pdf"],
      [/Health\s+Infinity/i, "https://www.bajajgeneralinsurance.com/download-documents/health-insurance/Health-PW/Health-Infinity_PW.pdf"],
      [/Lifetime\s+Health/i, "https://www.manipalcigna.com/documents/10140644/0/ManipalCigna%20Lifetime%20Health%20-%20India%20Plan%20TnC/12455af9-0bc3-4696-69c1-868718d673ed?t=30"],
      [/New\s+India\s+Mediclaim/i, "https://www.newindia.co.in/assets/docs/know-more/health/new-india-mediclaim-policy/Policy%20Clause%20New%20India%20mediclaim.pdf"],
      [/Family\s+Medicare/i, "https://policyholder.gov.in/documents/37343/931203/UIIHLIP22070V042122_HEALTH2068.pdf/ade80179-0e46-3c62-a889-652663255c71?version=1.1&t=1668769400360&download=true"],
      [/Happy\s+Family\s+Floater/i, "https://policyholder.gov.in/documents/37343/931203/OICHLIP22010V042223.pdf/b8f4f473-3670-8936-c219-d87881338353?version=1.0&t=1669353756992&download=true"],
      [/National\s+Parivar\s+Mediclaim/i, "https://nationalinsurance.nic.co.in/sites/default/files/National%20Parivar%20Mediclaim%20policy%20%28Floater%20policy%29_01.10.2021_0.pdf"],
      [/Arogya\s+Supreme/i, "https://content.sbigeneral.in/uploads/Arogya_Supreme_Policy_Wordings_w_e_f_10th_July_2026_9729ea596a.pdf"],
      [/Arogya\s+Plus/i, "https://content.sbigeneral.in/uploads/02ffac2e645e4e7894bb1fdd8ba60594.pdf"],
      [/Digit\s+Health\s+Insurance/i, "https://s3.ap-south-1.amazonaws.com/ditto-partners/Digit_Double_Wallet_Policy_Wording_8251276260.pdf"],
      [/ACKO\s+Health/i, "https://acko-cms.ackoassets.com/Policy_Wordings_ACKO_Health_III_Platinum_43d3abfe1b.pdf"],
      [/Health\s+Gain/i, "https://ditto-partners.s3.ap-south-1.amazonaws.com/Reliance/Health+Gain+Plus-Policy+wording.pdf"],
      [/Health\s+Total/i, "https://assets.generalicentralinsurance.com/strapi/health_total_prospectus_715553943f.pdf"],
      [/Navi\s+Health/i, "https://policyholder.gov.in/documents/37343/931203/NAVHLIP22133V012122_HEALTH2130.pdf/159064ee-8a78-190f-c16f-b1475dda7c8b?version=1.1&t=1668766291039&download=true"],
      [/Health\s+Connect/i, "https://c-11156-20220105-www-libertyinsurance-in.i.icims.com/Docx/Liberty%20Health%20Connect%20Revision%20-%20Policy%20Wordings%20(UIN%20-%20LIBHLIP26039V062526)%20(Effective%20from%2001.07.2025)_06_04_26.pdf"],
      [/Lifeline/i, "https://royalsundaram.in/assets/forms-central/LIFELINE/Policy_Document_Lifeline.pdf"],
      [/Healthline/i, "https://cdn.oasr.in/oa-site/cms-uploads/media/Chola_Policy_Wording_d8a91d6e82.pdf"],
      [/OneHealth/i, "https://www.magmainsurance.com/documents/5553002/5571063/Policy+Wordings+%E2%80%93+OneHealth+%28w.e.f.+19th+Mar%2C+2025%29.pdf/f9999f28-560f-859d-0ce7-bc59af9a5f5f?t=1779702620429"],
      [/Health\s+QuBE/i, "https://insurance4life.s3.ap-south-1.amazonaws.com/policy-wordings/health/raheja/Raheja-health-QuBE-super-saver-plan-policy-wordings.pdf"],
      [/Complete\s+Healthcare/i, "https://www.universalsompo.com/assets/file/withdrawn-products/pos-complete-healthcare-insurance/policy-wordings.pdf"],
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
    // Tareekh ka hisaab code karega, AI nahi
    const d1 = Date.parse(result.policy_start_date || "");
    const d2 = Date.parse(result.hospitalisation_date || "");
    if (!isNaN(d1) && !isNaN(d2)) {
      if (d2 < d1) {
        result.verdict = "Cannot confirm yet";
        result.follow_up_question = result.follow_up_question || "The hospitalisation date in this letter is before the policy start date. Please check both dates in the letter.";
      } else {
        result.months_elapsed = Math.floor((d2 - d1) / (1000 * 60 * 60 * 24 * 30.44));
        if (result.waiting_months > 0) {
          if (result.months_elapsed > result.waiting_months && /fair/i.test(result.verdict) && !/unfair/i.test(result.verdict)) result.verdict = "Rejection looks unfair";
          if (result.months_elapsed < result.waiting_months && /unfair/i.test(result.verdict)) result.verdict = "Rejection looks fair";
        }
      }
    }
    // Plan naam ajeeb likha ho to bhi pehchano: space/nishan hata kar milao
    const norm = (x) => String(x || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const haystack = norm((result.plan_found || "") + " " + (letterText || ""));
    for (const [pattern, link] of POLICY_LINKS) {
      const name = norm(pattern.source.replace(/\\s\+/g, " ").replace(/\\/g, ""));
      if (name && haystack.includes(name)) { result.proof_link = link; break; }
    }
    const haystackRaw = (result.plan_found || "") + " " + (letterText || "");
    for (const [pattern, link] of POLICY_LINKS) {
      if (!result.proof_link && pattern.test(haystackRaw)) { result.proof_link = link; break; }
    }

    return res.status(200).json(result);
  } catch (err) {
    return res.status(500).json({ error: "Something went wrong: " + err.message });
  }
};
