# RoleProof

[Open the workspace](https://roleproof-raj.vercel.app/) · [View the portfolio](https://ishitark.github.io/portfolio/)

RoleProof helps job applicants check which requirements they can support with evidence, then rehearse answers using their own work. Open **Explore a sample review** for a recorded run on fictional documents. Anyone can review their own documents locally without an account.

![Sample evidence review with résumé excerpts and editable findings](docs/report.png)

## Try a complete review

1. Paste a job description and import a text-based PDF, Markdown or plain-text résumé. Check the imported text for reading-order errors.
2. Inspect the requirement and supporting quote side by side. Change the excerpt or label if the evidence is incomplete.
3. Draft an interview answer. Use the local writing checklist or request a separate AI critique with the private deployment code.
4. Check off preparation tasks and export your notes as plain text. Save only on a trusted device.

## How it works

The public path is a JavaScript matcher. It compares normalized terms in up to 12 job excerpts with résumé passages. The direct label requires two shared terms and at least 65% overlap. This is a lexical heuristic. Negation, seniority and related skills can fool it.

The optional AI path runs FastAPI on Vercel with three bounded Deep Agents. The application controls stage order and validates the handoff. Model calls use the OpenAI-compatible endpoints of Google Gemini and Mistral.

| Stage | Inputs | Outputs and checks |
| --- | --- | --- |
| Evidence analyst | Numbered job and résumé text | Up to eight requirements. The server resolves numeric source IDs to literal excerpts. Invalid résumé IDs become missing. A small skill dictionary downgrades some incomplete matches. |
| Interview coach | Validated evidence rows | Practice questions and exercises linked to existing rows. Local templates take over if no usable response arrives. |
| Answer reviewer | A separately approved question, answer and excerpt | One strength, one improvement and a follow-up. The reviewer cannot edit the résumé or submit anything. |

In automatic mode the analyst starts with Gemini 3.1 Flash Lite and the coach starts with Gemini 3 Flash Preview. Mistral Small serves as an alternate provider. Pinning a provider disables cross-provider retries. Each attempt allows up to two model calls. Run details show successful models and unavailable attempts. The recorded example used two Gemini models.

## Privacy and limitations

- The browser parses PDFs with bundled PDF.js 5.4.624. Scanned images require separate OCR. Local mode never uploads document contents.
- AI requests require an access code and user confirmation. Review the preview before sending. Masking covers common email addresses, links and phone numbers but can miss sensitive information. Providers may process and retain submitted text under their own policies.
- No general web browsing, host filesystem or shell tool is offered to the model. A scoped search tool reads the supplied text. Input patterns, output validation and tool restrictions reduce risk but cannot guarantee resistance to every prompt injection.
- Saved records use unencrypted local storage. The server has no application database. Its five-request-per-minute guard is per warm process, not a distributed quota. Keep the deployment code private and set provider-side spending limits.
- A valid quote can still be misinterpreted. This is a preparation aid for applicants. It does not predict interview odds or make hiring decisions.

## Development

Serve the offline workspace with Python 3.12.

~~~sh
python -m http.server 8000 --directory public
~~~

For the full app, create a virtual environment, install dependencies, and use Vercel CLI for static and API routing. Configure environment variables through the hosting provider or your local shell. Do not commit credentials.

~~~sh
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m unittest discover -s tests
node --test tests/local.mjs
vercel dev
~~~

| Variable | Purpose |
| --- | --- |
| ROLEPROOF_ACCESS | Random private access code, at least 24 characters. AI requests fail closed when absent. |
| GEMINI_API_KEY | Google model access |
| MISTRAL_API_KEY | Mistral model access |

Use Node 24 for the JavaScript tests. The offline suite covers masking, invalid citations, compound claims, provider fallback, input limits, access control, feedback and the sample fixture. It needs no live keys.

PDF.js is distributed under the [Apache 2.0 license](public/vendor/pdfjs-LICENSE.txt).
