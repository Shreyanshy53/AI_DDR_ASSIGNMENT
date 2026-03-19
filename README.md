# 🏗️ AI DDR Builder

> **Automated Detailed Diagnostic Report generation from property inspection and thermal imaging PDFs — powered by Google Gemini AI.**

---

## 🎯 What It Does

Property inspectors collect two documents on every site visit:

- **Inspection Report PDF** — visual observations, damage photos, checklist answers
- **Thermal Imaging Report PDF** — infrared camera scans with hotspot/coldspot temperature readings

Writing a structured client-ready **Detailed Diagnostic Report (DDR)** from these two documents normally takes hours of manual work.

**AI DDR Builder does it in under 60 seconds.**

Upload both PDFs → Gemini AI reads and cross-references everything → Get a complete structured report with images placed inline under the correct observations → Download as a self-contained HTML file → Print to PDF and send to client.

---

## ✨ Features

- 📄 **Reads both PDFs entirely in the browser** — no file uploads to any server
- 🖼️ **Extracts and embeds images** — inspection photos and thermal scans placed inline under each area observation
- 🌡️ **Reads thermal temperature values** — hotspot °C, coldspot °C, and ΔT per area
- 📊 **7-section DDR output** — all required sections generated automatically
- 🎨 **4-tab report interface** — Overview, Observations, Analysis, Actions
- ⬇️ **Download as HTML** — fully self-contained, images embedded, printable to PDF
- 📦 **Download as JSON** — raw structured data for further processing
- 🔴 **Severity assessment** — Critical / High / Moderate / Low with reasoning per area
- ✅ **Missing info handling** — explicitly marks unavailable data as "Not Available"
- 🔄 **Retry logic** — automatic retries on API failures

---

## 📋 DDR Report Structure

The generated report contains all 7 required sections:

| # | Section | Description |
|---|---------|-------------|
| 1 | **Property Issue Summary** | 5–8 sentence overview of all problems |
| 2 | **Area-wise Observations** | Visual photo + thermal scan per area with temperatures |
| 3 | **Probable Root Cause** | Cross-referenced causes from both documents |
| 4 | **Severity Assessment** | Color-coded table with reasoning |
| 5 | **Recommended Actions** | Grouped by urgency: Immediate / Short-term / Preventive |
| 6 | **Additional Notes** | External facade, RCC, plumbing, paint observations |
| 7 | **Missing or Unclear Information** | Explicitly flags unavailable data |

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|------------|
| Framework | React 18 + Vite |
| PDF Reading | pdfjs-dist v5 |
| AI Model | Google Gemini 2.5 Flash |
| Styling | Inline CSS with CSS Variables |
| Build Tool | Vite + vite-plugin-static-copy |
| Output Format | Self-contained HTML (base64 images) |

---

## 🚀 Getting Started

### Prerequisites

- Node.js 18+
- A Google Gemini API key → [Get one here](https://aistudio.google.com/app/apikey)

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/your-username/ai-ddr-builder.git
cd ai-ddr-builder

# 2. Install dependencies
npm install

# 3. Install the PDF worker copy plugin
npm install -D vite-plugin-static-copy

# 4. Start the dev server
npm run dev
```

### Build for Production

```bash
npm run build
npm run preview
```

---

## ⚙️ Configuration

### Option A — Hardcoded API Key (Quick Demo)

Open `src/App.jsx` and set your key at the top:

```js
const GEMINI_API_KEY = "your-gemini-api-key-here";
```

### Option B — Environment Variable (Recommended)

Create a `.env` file in the project root:

```env
VITE_GEMINI_API_KEY=your-gemini-api-key-here
```

Then in `src/App.jsx`:

```js
const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
```

> ⚠️ **Never commit your API key to a public repository.** Add `.env` to your `.gitignore`.

---

## 📁 Project Structure

```
ai-ddr-builder/
├── public/
│   └── pdf.worker.min.mjs          # Copied here automatically by vite-plugin-static-copy
├── src/
│   └── App.jsx                     # Single-file React app — all logic and UI
├── index.html                      # Add Google Fonts link here
├── vite.config.js                  # Vite config with pdfjs worker setup
├── package.json
└── README.md
```

---

## 🔧 vite.config.js

This is required for pdfjs to work with Vite. Replace your `vite.config.js` with:

```js
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteStaticCopy } from 'vite-plugin-static-copy'

export default defineConfig({
  plugins: [
    react(),
    viteStaticCopy({
      targets: [
        {
          src: 'node_modules/pdfjs-dist/build/pdf.worker.min.mjs',
          dest: '',
        },
      ],
    }),
  ],
  optimizeDeps: {
    include: ['pdfjs-dist'],
  },
})
```

---

## 🌐 index.html

Add this inside `<head>` for the fonts:

```html
<link
  href="https://fonts.googleapis.com/css2?family=DM+Serif+Display&family=DM+Sans:wght@300;400;500;600&display=swap"
  rel="stylesheet"
/>
```

---

## 🧠 How It Works

```
┌─────────────────┐     ┌─────────────────┐
│  Inspection PDF │     │   Thermal PDF   │
└────────┬────────┘     └────────┬────────┘
         │                       │
         ▼                       ▼
┌─────────────────────────────────────────┐
│           pdfjs-dist (browser)          │
│   • Extract text from every page        │
│   • Render every page as JPEG image     │
└─────────────────────┬───────────────────┘
                      │
                      ▼
┌─────────────────────────────────────────┐
│         Google Gemini 2.5 Flash         │
│   • Read text from both documents       │
│   • Cross-reference observations        │
│   • Match areas to page numbers         │
│   • Return structured JSON (7 sections) │
└─────────────────────┬───────────────────┘
                      │
                      ▼
┌─────────────────────────────────────────┐
│            React Report UI              │
│   • 4-tab interface                     │
│   • Images matched to observations      │
│   • Severity badges                     │
│   • Download HTML / JSON                │
└─────────────────────────────────────────┘
```

---

## 📊 Report Tabs

### Tab 1 — Overview
- Property meta details (date, inspector, type, age)
- Full property issue summary paragraph
- Severity assessment table with color-coded badges
- Missing or unclear information list

### Tab 2 — Observations
Each impacted area (Hall, Bedroom, Kitchen, etc.) shows:
- **Visual Photo** — actual inspection photo from the PDF
- **Thermal Scan** — thermal camera image from the PDF
- Hotspot °C, Coldspot °C, temperature differential
- Observed issues (red) vs Root causes (green)
- Current issue description
- Future impact if left untreated
- Recommended fix (highlighted)

### Tab 3 — Analysis
- Numbered probable root causes
- WC and External Wall checklists with question/answer pairs
- Additional notes (facade, RCC, plumbing, paint)

### Tab 4 — Actions
- 🔴 Immediate Actions (1–2 weeks)
- 🟠 Short-Term Actions (1–3 months)
- 🟢 Long-Term / Preventive Actions

---

## ⬇️ Download Options

| Format | Description |
|--------|-------------|
| **HTML** | Self-contained file with all images embedded as base64. Open in any browser. Print → Save as PDF for client delivery. |
| **JSON** | Raw structured data from Gemini. Use for database storage or further processing. |

---

## ⚠️ Known Limitations

| Limitation | Details |
|------------|---------|
| **Image placement** | Gemini assigns page numbers to observations. Occasionally the wrong page image is shown for an area. |
| **Thermal text extraction** | Thermal PDFs are image-based. Temperature values come from the text layer — if a page has no text, readings may be missed. |
| **Token limit** | Both documents are truncated to 28,000 characters each. Very large reports may have later sections cut off. |
| **No persistence** | Reports exist only in browser memory. Closing the tab loses the report (download before closing). |
| **Client-side API key** | Hardcoded key is visible in page source. Not suitable for public deployment without a backend proxy. |
| **Single format** | Currently tuned for UrbanRoof inspection report format. Other formats may need prompt adjustments. |

---

## 🔮 Future Improvements

- [ ] **Python backend** — use PyMuPDF for more accurate PDF parsing and image extraction
- [ ] **Two-call Gemini strategy** — separate text DDR generation from image placement to eliminate truncation
- [ ] **Gemini Vision for thermal data** — read temperature values directly from thermal images using vision API
- [ ] **PDF export** — use Puppeteer/WeasyPrint for proper PDF generation instead of browser print
- [ ] **Report history** — save and retrieve past reports from a database
- [ ] **Multi-format support** — auto-detect inspection report format and adapt extraction schema
- [ ] **Secure API key** — move Gemini call to a backend route, never expose key client-side
- [ ] **Progress tracking** — show which area is being processed during generation

---

## 📦 Dependencies

```json
{
  "dependencies": {
    "pdfjs-dist": "^5.x",
    "react": "^18.x",
    "react-dom": "^18.x"
  },
  "devDependencies": {
    "@vitejs/plugin-react": "^4.x",
    "vite": "^5.x",
    "vite-plugin-static-copy": "^1.x"
  }
}
```

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch — `git checkout -b feature/your-feature`
3. Commit your changes — `git commit -m 'Add your feature'`
4. Push to the branch — `git push origin feature/your-feature`
5. Open a Pull Request

---

## 📄 License

MIT License — see [LICENSE](LICENSE) for details.

---

## 👤 Author

Built for the **AI Generalist — Applied AI Builder** assignment.

---

## 🙏 Acknowledgements

- [Google Gemini API](https://ai.google.dev/) — AI backbone
- [pdfjs-dist](https://github.com/mozilla/pdf.js) — PDF rendering in browser
- [Vite](https://vitejs.dev/) — Build tooling
- [UrbanRoof](https://urbanroof.in/) — Inspection report format reference

---

<p align="center">
  <strong>AI DDR Builder</strong> · Built with React + Gemini AI · 
  <a href="#-getting-started">Get Started</a> ·
  <a href="#-known-limitations">Limitations</a> ·
  <a href="#-future-improvements">Roadmap</a>
</p>
