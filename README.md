# ClaimSamjho

Health insurance claim rejected? Check where you stand.

Paste a claim rejection letter and get:
- A clear verdict: rejection looks unfair, looks fair, or cannot confirm yet
- The exact policy clause behind it, with a link to the policy document
- A timeline of the important dates
- Next steps and a documents checklist
- A ready-to-send message for the insurer's grievance team

## How it works

- `index.html` — the page (HTML, CSS, JavaScript)
- `api/prompt.js` — the instruction given to the AI: how to read the letter,
  find the policy wording, check waiting periods and the 60-month moratorium,
  and format the answer
- `api/check.js` — connects the page to the Gemini API

The Gemini API key is never in the code. It is stored as the
`GEMINI_API_KEY` environment variable on the hosting platform.

## Privacy

Letters are not stored. They are processed by a third-party AI.
Remove your name and policy number before pasting.

Automated guidance, not legal advice.
