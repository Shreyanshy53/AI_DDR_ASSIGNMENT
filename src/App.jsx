import { useState, useRef, useCallback, useEffect } from "react";
import * as pdfjsLib from "pdfjs-dist";

pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

// ─── Hardcoded API Key ────────────────────────────────────────────────────────
const GEMINI_API_KEY = "AIzaSyCjhDVVm4cdRP9AEhj8AmvpU8bKOfSRf90";

const injectGlobalStyles = () => {
  if (document.getElementById("ddr-global")) return;
  const s = document.createElement("style");
  s.id = "ddr-global";
  s.textContent = `
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    :root {
      --gold: #c9a84c; --gold-light: #e8cc80;
      --bg: #0f0f13; --bg2: #17171f; --bg3: #1e1e28;
      --border: #2a2a38; --text: #e8e6e1; --muted: #6b6a75;
    }
    html, body, #root { min-height: 100vh; background: var(--bg); color: var(--text); font-family: 'DM Sans', system-ui, sans-serif; }
    @keyframes fadeUp { from { opacity:0; transform:translateY(20px); } to { opacity:1; transform:translateY(0); } }
    @keyframes spin   { to { transform: rotate(360deg); } }
    @keyframes pulse  { 0%,100%{opacity:1} 50%{opacity:.4} }
    .fade-up { animation: fadeUp .5s ease both; }
    input, button { font-family: inherit; }
    button:disabled { cursor: not-allowed; }
    ::-webkit-scrollbar { width: 5px; }
    ::-webkit-scrollbar-track { background: var(--bg2); }
    ::-webkit-scrollbar-thumb { background: var(--border); border-radius: 3px; }
  `;
  document.head.appendChild(s);
};

// ─── SVG Icon ─────────────────────────────────────────────────────────────────
const PATHS = {
  building: "M3 21h18M3 7l9-4 9 4M4 21V7M20 21V7M8 21v-4h8v4M8 11h2v2H8zm6 0h2v2h-2zM8 7h2v2H8zm6 0h2v2h-2z",
  thermo:   "M14 14.76V3.5a2.5 2.5 0 00-5 0v11.26a4.5 4.5 0 105 0z",
  wand:     "M15 4V2m0 14v-2M8 9H2m14 0h-2M4.22 4.22l1.42 1.42M16.36 16.36l1.42 1.42M1 12l1.5-1.5m16 0L20 12M4.22 19.78l1.42-1.42M16.36 7.64l1.42-1.42",
  check:    "M20 6L9 17l-5-5",
  pdf:      "M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8zM14 2v6h6M9 15h6M9 11h6M9 7h2",
  eye:      "M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8zM12 9a3 3 0 100 6 3 3 0 000-6z",
  alert:    "M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0zM12 9v4M12 17h.01",
  refresh:  "M23 4v6h-6M1 20v-6h6M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15",
  download: "M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3",
  json:     "M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8zM14 2v6h6",
};
const Icon = ({ name, size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
    style={{ flexShrink: 0 }}>
    <path d={PATHS[name]} />
  </svg>
);

// ─── Severity Badge ────────────────────────────────────────────────────────────
const SEV = {
  Critical: ["#ff4444", "#2a0a0a"],
  High:     ["#ff8800", "#1f1200"],
  Moderate: ["#f0c040", "#1a1600"],
  Low:      ["#44cc88", "#0a1f14"],
};
const SevBadge = ({ severity }) => {
  const [fg, bg] = SEV[severity] || ["#aaa", "#222"];
  return (
    <span style={{
      background: bg, color: fg, border: `1px solid ${fg}55`,
      padding: "3px 12px", borderRadius: 20, fontSize: 11,
      fontWeight: 700, letterSpacing: "0.07em", whiteSpace: "nowrap",
    }}>
      {severity}
    </span>
  );
};

// ─── Step Indicator ────────────────────────────────────────────────────────────
const STEP_LABELS = ["Extract", "Analyse", "Generate", "Render"];
const StepIndicator = ({ step }) => (
  <div style={{ display: "flex", alignItems: "center", width: "100%", maxWidth: 460 }}>
    {STEP_LABELS.map((label, i) => (
      <div key={i} style={{ display: "flex", alignItems: "center", flex: 1 }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
          <div style={{
            width: 36, height: 36, borderRadius: "50%",
            display: "flex", alignItems: "center", justifyContent: "center",
            background: i < step ? "var(--gold)" : i === step ? "var(--bg3)" : "var(--bg2)",
            border: `1.5px solid ${i <= step ? "var(--gold)" : "var(--border)"}`,
            color: i < step ? "#0f0f13" : i === step ? "var(--gold)" : "var(--muted)",
            fontWeight: 700, fontSize: 13, transition: "all .4s",
          }}>
            {i < step ? <Icon name="check" size={15} /> : <span>{i + 1}</span>}
          </div>
          <span style={{ fontSize: 11, color: i <= step ? "var(--gold)" : "var(--muted)", fontWeight: i === step ? 600 : 400 }}>
            {label}
          </span>
        </div>
        {i < STEP_LABELS.length - 1 && (
          <div style={{
            flex: 1, height: 1.5, margin: "0 6px 22px",
            background: i < step ? "var(--gold)" : "var(--border)",
            transition: "background .4s",
          }} />
        )}
      </div>
    ))}
  </div>
);

// ─── Drop Zone ─────────────────────────────────────────────────────────────────
const DropZone = ({ label, iconName, file, onFile, accent }) => {
  const ref = useRef();
  const [drag, setDrag] = useState(false);
  const handle = (f) => { if (f?.type === "application/pdf") onFile(f); };
  return (
    <div style={{ flex: 1 }}>
      <p style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--muted)", marginBottom: 10 }}>
        {label}
      </p>
      <div
        onClick={() => ref.current.click()}
        onDragOver={e => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={e => { e.preventDefault(); setDrag(false); handle(e.dataTransfer.files[0]); }}
        style={{
          border: `1.5px dashed ${drag ? accent : "var(--border)"}`,
          borderRadius: 14, background: drag ? `${accent}14` : "var(--bg3)",
          padding: "32px 20px", cursor: "pointer", textAlign: "center",
          transition: "all .25s", minHeight: 160,
          display: "flex", flexDirection: "column", alignItems: "center",
          justifyContent: "center", gap: 12,
          boxShadow: drag ? `0 0 0 3px ${accent}28` : undefined,
        }}
      >
        <div style={{ color: file ? accent : "var(--muted)", transition: "color .25s" }}>
          <Icon name={iconName} size={32} />
        </div>
        {file ? (
          <>
            <p style={{ fontWeight: 600, color: accent, fontSize: 14, wordBreak: "break-all" }}>{file.name}</p>
            <p style={{ fontSize: 12, color: "var(--muted)" }}>✓ Ready</p>
          </>
        ) : (
          <>
            <p style={{ fontWeight: 500, color: "var(--muted)", fontSize: 14 }}>Click or drag & drop</p>
            <p style={{ fontSize: 12, color: "var(--muted)", opacity: 0.6 }}>PDF files only</p>
          </>
        )}
        <input ref={ref} type="file" accept="application/pdf"
          style={{ display: "none" }} onChange={e => handle(e.target.files[0])} />
      </div>
    </div>
  );
};

// ─── Reusable Card + SectionTitle ─────────────────────────────────────────────
const Card = ({ children, style = {} }) => (
  <div style={{ background: "var(--bg3)", borderRadius: 14, border: "1px solid var(--border)", padding: 24, ...style }}>
    {children}
  </div>
);
const SectionTitle = ({ children }) => (
  <p style={{ fontSize: 11, color: "var(--gold)", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 14 }}>
    {children}
  </p>
);

// ─── Image Pair ────────────────────────────────────────────────────────────────
const ImagePair = ({ obs, inspImgs, thermImgs }) => {
  const vi = obs.visual_page  && inspImgs[obs.visual_page];
  const ti = obs.thermal_page && thermImgs[obs.thermal_page];
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, margin: "16px 0" }}>
      {[{ img: vi, label: "Visual Photo", color: "#3b82f6" }, { img: ti, label: "Thermal Scan", color: "#ef4444" }].map(({ img, label, color }, i) => (
        <div key={i} style={{ borderRadius: 10, overflow: "hidden", border: `1.5px solid ${color}33`, background: "var(--bg2)" }}>
          {img ? (
            <div style={{ position: "relative" }}>
              <span style={{ position: "absolute", top: 8, left: 8, background: color, color: "#fff", fontSize: 10, fontWeight: 700, padding: "3px 8px", borderRadius: 6, zIndex: 1 }}>
                {label}
              </span>
              <img src={img} alt={label} style={{ width: "100%", height: 200, objectFit: "cover", display: "block" }} />
            </div>
          ) : (
            <div style={{ height: 200, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "var(--muted)", gap: 8 }}>
              <Icon name="eye" size={24} />
              <span style={{ fontSize: 12 }}>Image Not Available</span>
            </div>
          )}
          {obs.thermal_hotspot && i === 1 && (
            <div style={{ padding: "8px 12px", display: "flex", gap: 12, fontSize: 11, color: "var(--muted)", flexWrap: "wrap" }}>
              <span>🔴 {obs.thermal_hotspot}</span>
              <span>🔵 {obs.thermal_coldspot}</span>
              {obs.thermal_delta && <span>ΔT {obs.thermal_delta}</span>}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

// ─── HTML Report Generator ────────────────────────────────────────────────────
function buildHTMLReport(report, inspImgs, thermImgs) {
  const meta = report.meta || {};
  const sevColor = (s) => ({ Critical: "#ff4444", High: "#ff8800", Moderate: "#f0c040", Low: "#44cc88" }[s] || "#aaa");
  const sevBg    = (s) => ({ Critical: "#2a0a0a", High: "#1f1200", Moderate: "#1a1600", Low: "#0a1f14" }[s] || "#222");
  const imgTag = (src, label, color) => src
    ? `<div class="img-wrap"><span class="img-label" style="background:${color}">${label}</span><img src="${src}" /></div>`
    : `<div class="img-missing"><span>📷 Image Not Available</span></div>`;
  const observationsHTML = (report.detailed_observations || []).map((obs, i) => {
    const vi = obs.visual_page  && inspImgs[obs.visual_page];
    const ti = obs.thermal_page && thermImgs[obs.thermal_page];
    const sc = sevColor(obs.severity);
    const sb = sevBg(obs.severity);
    return `
    <div class="obs-card">
      <div class="obs-header">
        <div style="display:flex;align-items:center;gap:12px;">
          <div class="gold-bar"></div>
          <div>
            <p class="area-num">Area ${i + 1}</p>
            <h3 class="area-name">${obs.area_name || ""}</h3>
          </div>
        </div>
        <span class="sev-badge" style="color:${sc};background:${sb};border:1px solid ${sc}55">${obs.severity || "Moderate"}</span>
      </div>
      <div class="obs-body">
        <div class="img-pair">
          ${imgTag(vi, "Visual Photo", "#3b82f6")}
          ${imgTag(ti, "Thermal Scan", "#ef4444")}
        </div>
        ${obs.thermal_hotspot ? `<div class="thermal-readings">🔴 Hotspot: ${obs.thermal_hotspot} &nbsp; 🔵 Coldspot: ${obs.thermal_coldspot}${obs.thermal_delta ? ` &nbsp; ΔT: ${obs.thermal_delta}` : ""}</div>` : ""}
        <div class="two-col">
          <div class="neg-box"><p class="box-title" style="color:#ef4444">Observed Issues</p><ul>${(obs.negative_side_inputs || []).map(x => `<li>${x}</li>`).join("")}</ul></div>
          <div class="pos-box"><p class="box-title" style="color:#44cc88">Root Causes</p><ul>${(obs.positive_side_inputs || []).map(x => `<li>${x}</li>`).join("")}</ul></div>
        </div>
        ${obs.current_issue  ? `<p class="detail-label" style="color:#aaa">Current Issue</p><p class="detail-text">${obs.current_issue}</p>` : ""}
        ${obs.future_impact  ? `<p class="detail-label" style="color:#c8902a">Future Impact if Ignored</p><p class="detail-text">${obs.future_impact}</p>` : ""}
        ${obs.how_to_fix     ? `<div class="fix-box"><p class="detail-label" style="color:#44cc88">Recommended Fix</p><p class="detail-text">${obs.how_to_fix}</p></div>` : ""}
      </div>
    </div>`;
  }).join("");
  const severityRows = (report.severity_summary || []).map((r, i) => `
    <tr style="background:${i % 2 === 0 ? "#1e1e28" : "#17171f"}">
      <td>${r.area}</td>
      <td><span class="sev-badge" style="color:${sevColor(r.severity)};background:${sevBg(r.severity)};border:1px solid ${sevColor(r.severity)}55">${r.severity}</span></td>
      <td>${r.reasoning}</td>
    </tr>`).join("");
  const rootCauses = (report.probable_root_causes || []).map((c, i) =>
    `<div class="root-cause"><span class="rc-num">${i + 1}</span><p>${c}</p></div>`).join("");
  const actions = (k, label, sub, color, bg, border) => {
    const items = report.recommended_actions?.[k];
    if (!items?.length) return "";
    return `<div class="action-card" style="background:${bg};border:1px solid ${border}">
      <p style="color:${color};font-weight:700;font-size:15px;margin-bottom:4px">${label}</p>
      <p style="color:#6b6a75;font-size:12px;margin-bottom:14px">${sub}</p>
      <ul>${items.map(a => `<li>${a}</li>`).join("")}</ul>
    </div>`;
  };
  const checklistHTML = (cl) => {
    if (!cl) return "";
    return ["negative", "positive"].map(side => {
      if (!cl[side]?.length) return "";
      const color = side === "negative" ? "#ef4444" : "#44cc88";
      const rows = cl[side].map((r, j) =>
        `<tr style="background:${j % 2 === 0 ? "#1e1e28" : "#17171f"}">
          <td style="width:70%">${r.question}</td><td style="font-weight:600">${r.answer}</td>
        </tr>`).join("");
      return `<p style="color:${color};font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.07em;margin:16px 0 8px">${side} side inputs</p>
        <table><tbody>${rows}</tbody></table>`;
    }).join("");
  };
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>DDR Report — ${meta.inspection_date || "UrbanRoof"}</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:'Segoe UI',Arial,sans-serif;background:#0f0f13;color:#e8e6e1;line-height:1.7}
  .container{max-width:1000px;margin:0 auto;padding:48px 28px 80px}
  h1{font-size:2.2em;font-weight:800;color:#e8e6e1;border-bottom:4px solid #c0392b;padding-bottom:12px;margin-bottom:8px}
  h2{font-size:1.35em;font-weight:700;color:#e8e6e1;border-bottom:2px solid #2a2a38;padding-bottom:6px;margin:40px 0 18px}
  table{width:100%;border-collapse:collapse;font-size:13px;margin:12px 0}
  th{background:#2c3e50;color:#fff;padding:10px 14px;text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.07em}
  td{padding:10px 14px;border-bottom:1px solid #2a2a38;vertical-align:top;font-size:13px;color:#c8c6c0}
  hr{border:none;border-top:1px solid #2a2a38;margin:36px 0}
  ul{padding-left:18px} li{margin:5px 0;font-size:13px;color:#c8c6c0;line-height:1.7}
  .meta-table td:first-child{color:#6b6a75;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.08em;width:200px}
  .meta-table td:last-child{font-weight:500;color:#e8e6e1}
  .sec-title{font-size:11px;color:#c9a84c;font-weight:700;letter-spacing:.1em;text-transform:uppercase;margin-bottom:14px}
  .sev-badge{padding:3px 12px;border-radius:20px;font-size:11px;font-weight:700;letter-spacing:.07em;white-space:nowrap}
  .obs-card{background:#1e1e28;border:1px solid #2a2a38;border-radius:14px;overflow:hidden;margin-bottom:24px}
  .obs-header{padding:16px 24px;background:#17171f;border-bottom:1px solid #2a2a38;display:flex;justify-content:space-between;align-items:center}
  .gold-bar{width:5px;height:32px;border-radius:3px;background:#c9a84c;flex-shrink:0}
  .area-num{font-size:11px;color:#6b6a75;font-weight:600;text-transform:uppercase;letter-spacing:.08em}
  .area-name{font-size:20px;font-weight:700;color:#e8e6e1}
  .obs-body{padding:24px}
  .img-pair{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:16px 0}
  .img-wrap{position:relative;border-radius:10px;overflow:hidden;border:1.5px solid #2a2a38}
  .img-wrap img{width:100%;height:200px;object-fit:cover;display:block}
  .img-label{position:absolute;top:8px;left:8px;color:#fff;font-size:10px;font-weight:700;padding:3px 8px;border-radius:6px;z-index:1}
  .img-missing{height:200px;display:flex;align-items:center;justify-content:center;background:#17171f;border:1.5px solid #2a2a38;border-radius:10px;color:#6b6a75;font-size:12px}
  .thermal-readings{font-size:12px;color:#6b6a75;margin:-6px 0 12px;padding:6px 0}
  .two-col{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px}
  .neg-box{background:#1a0f0f;border:1px solid #3a1515;border-radius:10px;padding:14px}
  .pos-box{background:#0f1a12;border:1px solid #153a1a;border-radius:10px;padding:14px}
  .box-title{font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;margin-bottom:8px}
  .neg-box li{color:#c8a0a0} .pos-box li{color:#90c8a0}
  .detail-label{font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;margin:12px 0 4px}
  .detail-text{font-size:13px;color:#c8c6c0;line-height:1.75}
  .fix-box{background:#081a0e;border:1px solid #153a1a;border-radius:10px;padding:14px;margin-top:10px}
  .root-cause{display:flex;gap:14px;padding:12px 16px;background:#1e1e28;border-radius:10px;border:1px solid #2a2a38;margin-bottom:8px}
  .rc-num{color:#c9a84c;font-weight:700;font-size:15px;width:24px;flex-shrink:0}
  .action-card{border-radius:14px;padding:24px;margin-bottom:14px}
  .missing-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
  .missing-item{display:flex;justify-content:space-between;padding:8px 14px;background:#1e1e28;border-radius:8px;border:1px solid #2a2a38;font-size:13px}
  .summary-box{background:#1e1e28;border-radius:14px;border:1px solid #2a2a38;padding:24px;margin-bottom:20px}
  @media print{
    body{background:#fff;color:#222}
    .obs-card,.summary-box{border:1px solid #ddd}
    .obs-header{background:#f5f5f5}
    .img-wrap img{height:160px}
    h2{color:#1a1a2e}
  }
</style>
</head>
<body>
<div class="container">
  <h1>Detailed Diagnostic Report (DDR)</h1>
  <p style="color:#6b6a75;font-size:13px;margin-bottom:28px">Generated by AI DDR Builder</p>
  <div class="summary-box">
    <p class="sec-title">Property Details</p>
    <table class="meta-table"><tbody>
      <tr><td>Inspection Date</td><td>${meta.inspection_date || "Not Available"}</td></tr>
      <tr><td>Inspected By</td><td>${meta.inspected_by || "Not Available"}</td></tr>
      <tr><td>Property Type</td><td>${meta.type_of_structure || "Not Available"}</td></tr>
      <tr><td>Client</td><td>${meta.prepared_for || "Not Available"}</td></tr>
      <tr><td>Building Age</td><td>${meta.age_of_building || "Not Available"}</td></tr>
      <tr><td>Report ID</td><td>${meta.report_id || "Not Available"}</td></tr>
    </tbody></table>
  </div>
  ${report.property_summary ? `<div class="summary-box"><p class="sec-title">Property Issue Summary</p><p style="font-size:14px;color:#c8c6c0;line-height:1.8">${report.property_summary}</p></div>` : ""}
  <hr/>
  <h2>Area-wise Observations</h2>
  ${observationsHTML || "<p style='color:#6b6a75'>No observations extracted.</p>"}
  <hr/>
  <h2>Severity Assessment</h2>
  ${severityRows ? `<table><thead><tr><th>Area</th><th>Severity</th><th>Reasoning</th></tr></thead><tbody>${severityRows}</tbody></table>` : "<p style='color:#6b6a75'>Not Available</p>"}
  <hr/>
  <h2>Probable Root Causes</h2>
  ${rootCauses || "<p style='color:#6b6a75'>Not Available</p>"}
  <hr/>
  <h2>Recommended Actions</h2>
  ${actions("immediate",  "🔴 Immediate Actions",      "Within 1–2 weeks",   "#ff6666", "#1a0808", "#3a1010")}
  ${actions("short_term", "🟠 Short-Term Actions",     "Within 1–3 months",  "#ff9944", "#1a1008", "#3a2410")}
  ${actions("preventive", "🟢 Long-Term / Preventive", "Ongoing maintenance", "#44cc88", "#081a0e", "#103a1c")}
  <hr/>
  <h2>Checklists</h2>
  ${Object.entries(report.checklists || {}).map(([area, cl]) => `<div class="summary-box" style="margin-bottom:16px"><p class="sec-title">${area.replace(/_/g, " ")}</p>${checklistHTML(cl)}</div>`).join("") || "<p style='color:#6b6a75'>Not Available</p>"}
  <hr/>
  <h2>Additional Notes</h2>
  ${report.additional_notes?.length ? `<ul>${report.additional_notes.map(n => `<li>${n}</li>`).join("")}</ul>` : "<p style='color:#6b6a75'>Not Available</p>"}
  <hr/>
  <h2>Missing or Unclear Information</h2>
  ${(report.missing_information || []).length
    ? `<div class="missing-grid">${(report.missing_information || []).map(m => `<div class="missing-item"><span>${m.field}</span><span style="color:#6b6a75;font-style:italic">${m.status}</span></div>`).join("")}</div>`
    : "<p style='color:#6b6a75'>Not Available</p>"}
  <hr/>
  <p style="font-size:12px;color:#6b6a75;text-align:center;margin-top:32px">
    This report is based solely on the documents provided on the date of inspection.<br/>
    It does not constitute a structural safety certificate.
  </p>
</div>
</body>
</html>`;
}

// ─── Download Helper ──────────────────────────────────────────────────────────
function downloadFile(content, filename, mime) {
  const blob = new Blob([content], { type: mime });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click();
  document.body.removeChild(a); URL.revokeObjectURL(url);
}

// ─── Download Bar ─────────────────────────────────────────────────────────────
const DownloadBar = ({ report, inspImgs, thermImgs }) => {
  const [downloading, setDownloading] = useState(null);
  const handleHTML = () => {
    setDownloading("html");
    try {
      const html = buildHTMLReport(report, inspImgs, thermImgs);
      const date = report.meta?.inspection_date?.replace(/\./g, "-") || "report";
      downloadFile(html, `DDR_Report_${date}.html`, "text/html");
    } finally { setTimeout(() => setDownloading(null), 1000); }
  };
  const handleJSON = () => {
    setDownloading("json");
    try {
      const date = report.meta?.inspection_date?.replace(/\./g, "-") || "report";
      downloadFile(JSON.stringify(report, null, 2), `DDR_Data_${date}.json`, "application/json");
    } finally { setTimeout(() => setDownloading(null), 500); }
  };
  return (
    <div style={{ background: "var(--bg2)", border: "1px solid var(--border)", borderRadius: 16, padding: "20px 24px", marginBottom: 28, display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 14 }}>
      <div>
        <p style={{ fontWeight: 700, fontSize: 15, marginBottom: 3 }}>Download Report</p>
        <p style={{ color: "var(--muted)", fontSize: 13 }}>HTML includes all images embedded — open in browser and print → Save as PDF</p>
      </div>
      <div style={{ display: "flex", gap: 10 }}>
        <button onClick={handleHTML} disabled={downloading === "html"} style={{ display: "flex", alignItems: "center", gap: 8, background: downloading === "html" ? "#7a6330" : "var(--gold)", color: "#0f0f13", border: "none", borderRadius: 10, padding: "10px 20px", fontWeight: 700, fontSize: 14, cursor: "pointer", boxShadow: "0 0 20px rgba(201,168,76,.25)" }}>
          <Icon name="download" size={16} />{downloading === "html" ? "Preparing…" : "Download HTML"}
        </button>
        <button onClick={handleJSON} disabled={downloading === "json"} style={{ display: "flex", alignItems: "center", gap: 8, background: "transparent", color: "var(--muted)", border: "1px solid var(--border)", borderRadius: 10, padding: "10px 16px", fontWeight: 600, fontSize: 14, cursor: "pointer" }}>
          <Icon name="json" size={16} />{downloading === "json" ? "Saving…" : "JSON Data"}
        </button>
      </div>
    </div>
  );
};

// ─── TAB: Overview ─────────────────────────────────────────────────────────────
const TabOverview = ({ report }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
    <Card>
      <SectionTitle>Property Details</SectionTitle>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
        {[["Inspection Date", report.meta?.inspection_date], ["Inspected By", report.meta?.inspected_by], ["Property Type", report.meta?.type_of_structure], ["Client", report.meta?.prepared_for], ["Building Age", report.meta?.age_of_building], ["Report ID", report.meta?.report_id]].map(([k, v]) => (
          <div key={k}>
            <p style={{ fontSize: 11, color: "var(--muted)", fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 3 }}>{k}</p>
            <p style={{ fontWeight: 500, fontSize: 14 }}>{v || "Not Available"}</p>
          </div>
        ))}
      </div>
    </Card>
    {report.property_summary && (<Card><SectionTitle>Property Issue Summary</SectionTitle><p style={{ color: "#c8c6c0", lineHeight: 1.8, fontSize: 14 }}>{report.property_summary}</p></Card>)}
    {report.severity_summary?.length > 0 && (
      <Card>
        <SectionTitle>Severity Assessment</SectionTitle>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {report.severity_summary.map((r, i) => (
            <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 16, padding: "12px 16px", background: "var(--bg2)", borderRadius: 10, border: "1px solid var(--border)" }}>
              <div style={{ flex: "0 0 150px" }}><p style={{ fontWeight: 600, fontSize: 13 }}>{r.area}</p></div>
              <div style={{ flex: "0 0 110px" }}><SevBadge severity={r.severity} /></div>
              <p style={{ fontSize: 13, color: "var(--muted)", lineHeight: 1.6, flex: 1 }}>{r.reasoning}</p>
            </div>
          ))}
        </div>
      </Card>
    )}
    {report.missing_information?.length > 0 && (
      <Card>
        <SectionTitle>Missing or Unclear Information</SectionTitle>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          {report.missing_information.map((m, i) => (
            <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "8px 14px", background: "var(--bg2)", borderRadius: 8, border: "1px solid var(--border)", fontSize: 13 }}>
              <span>{m.field}</span><span style={{ color: "var(--muted)", fontStyle: "italic" }}>{m.status}</span>
            </div>
          ))}
        </div>
      </Card>
    )}
  </div>
);

// ─── TAB: Observations ─────────────────────────────────────────────────────────
const TabObservations = ({ report, inspImgs, thermImgs }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
    {report.detailed_observations?.map((obs, i) => (
      <div key={i} style={{ background: "var(--bg3)", borderRadius: 14, border: "1px solid var(--border)", overflow: "hidden" }}>
        <div style={{ padding: "16px 24px", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center", background: "var(--bg2)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 5, height: 32, borderRadius: 3, background: "var(--gold)", flexShrink: 0 }} />
            <div>
              <p style={{ fontSize: 11, color: "var(--muted)", fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase" }}>Area {i + 1}</p>
              <h3 style={{ fontFamily: "DM Serif Display, serif", fontSize: 20 }}>{obs.area_name}</h3>
            </div>
          </div>
          <SevBadge severity={obs.severity || "Moderate"} />
        </div>
        <div style={{ padding: 24 }}>
          <ImagePair obs={obs} inspImgs={inspImgs} thermImgs={thermImgs} />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 18 }}>
            {[{ title: "Observed Issues", items: obs.negative_side_inputs, bg: "#1a0f0f", border: "#3a1515", color: "#ef4444", tc: "#c8a0a0" }, { title: "Root Causes", items: obs.positive_side_inputs, bg: "#0f1a12", border: "#153a1a", color: "#44cc88", tc: "#90c8a0" }].map(({ title, items, bg, border, color, tc }) => (
              <div key={title} style={{ background: bg, border: `1px solid ${border}`, borderRadius: 10, padding: 16 }}>
                <p style={{ fontSize: 11, color, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 8 }}>{title}</p>
                <ul style={{ paddingLeft: 16, display: "flex", flexDirection: "column", gap: 4 }}>
                  {items?.map((it, j) => <li key={j} style={{ fontSize: 13, color: tc, lineHeight: 1.65 }}>{it}</li>)}
                </ul>
              </div>
            ))}
          </div>
          {[{ label: "Current Issue", text: obs.current_issue, color: "var(--muted)", hl: false }, { label: "Future Impact if Ignored", text: obs.future_impact, color: "#c8902a", hl: false }, { label: "Recommended Fix", text: obs.how_to_fix, color: "#44cc88", hl: true }].filter(x => x.text).map(({ label, text, color, hl }) => (
            <div key={label} style={{ marginBottom: 12, ...(hl ? { background: "#081a0e", border: "1px solid #153a1a", borderRadius: 10, padding: 14 } : {}) }}>
              <p style={{ fontSize: 11, color, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 4 }}>{label}</p>
              <p style={{ fontSize: 13, color: "#c8c6c0", lineHeight: 1.75 }}>{text}</p>
            </div>
          ))}
        </div>
      </div>
    ))}
  </div>
);

// ─── TAB: Analysis ─────────────────────────────────────────────────────────────
const TabAnalysis = ({ report }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
    {report.probable_root_causes?.length > 0 && (
      <Card>
        <SectionTitle>Probable Root Causes</SectionTitle>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {report.probable_root_causes.map((c, i) => (
            <div key={i} style={{ display: "flex", gap: 14, padding: "12px 16px", background: "var(--bg2)", borderRadius: 10, border: "1px solid var(--border)" }}>
              <span style={{ color: "var(--gold)", fontWeight: 700, fontSize: 15, flexShrink: 0, width: 24 }}>{i + 1}</span>
              <p style={{ fontSize: 13, color: "#c8c6c0", lineHeight: 1.75 }}>{c}</p>
            </div>
          ))}
        </div>
      </Card>
    )}
    {report.checklists && Object.entries(report.checklists).map(([area, cl]) => (
      <Card key={area}>
        <SectionTitle>{area.replace(/_/g, " ")} Checklist</SectionTitle>
        {["negative", "positive"].map(side => cl[side]?.length > 0 && (
          <div key={side} style={{ marginBottom: 16 }}>
            <p style={{ fontSize: 11, color: side === "negative" ? "#ef4444" : "#44cc88", fontWeight: 600, marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.07em" }}>{side} side inputs</p>
            <table style={{ width: "100%", borderCollapse: "collapse" }}><tbody>
              {cl[side].map((row, j) => (
                <tr key={j} style={{ borderBottom: "1px solid var(--border)" }}>
                  <td style={{ padding: "9px 12px", fontSize: 13, color: "var(--muted)", width: "70%" }}>{row.question}</td>
                  <td style={{ padding: "9px 12px", fontSize: 13, fontWeight: 600 }}>{row.answer}</td>
                </tr>
              ))}
            </tbody></table>
          </div>
        ))}
      </Card>
    ))}
    {report.additional_notes?.length > 0 && (
      <Card>
        <SectionTitle>Additional Notes</SectionTitle>
        <ul style={{ paddingLeft: 16, display: "flex", flexDirection: "column", gap: 8 }}>
          {report.additional_notes.map((n, i) => <li key={i} style={{ fontSize: 13, color: "#c8c6c0", lineHeight: 1.75 }}>{n}</li>)}
        </ul>
      </Card>
    )}
  </div>
);

// ─── TAB: Actions ──────────────────────────────────────────────────────────────
const TabActions = ({ report }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
    {[
      { key: "immediate",  label: "🔴 Immediate Actions",      sub: "Within 1–2 weeks",   bg: "#1a0808", border: "#3a1010", color: "#ff6666" },
      { key: "short_term", label: "🟠 Short-Term Actions",     sub: "Within 1–3 months",  bg: "#1a1008", border: "#3a2410", color: "#ff9944" },
      { key: "preventive", label: "🟢 Long-Term / Preventive", sub: "Ongoing maintenance", bg: "#081a0e", border: "#103a1c", color: "#44cc88" },
    ].map(({ key, label, sub, bg, border, color }) =>
      report.recommended_actions?.[key]?.length > 0 && (
        <div key={key} style={{ background: bg, borderRadius: 14, border: `1px solid ${border}`, padding: 24 }}>
          <p style={{ fontWeight: 700, fontSize: 15, color, marginBottom: 4 }}>{label}</p>
          <p style={{ fontSize: 12, color: "var(--muted)", marginBottom: 14 }}>{sub}</p>
          <ul style={{ paddingLeft: 16, display: "flex", flexDirection: "column", gap: 8 }}>
            {report.recommended_actions[key].map((a, i) => <li key={i} style={{ fontSize: 13, color: "#c8c6c0", lineHeight: 1.75 }}>{a}</li>)}
          </ul>
        </div>
      )
    )}
  </div>
);

// ─── PDF Extractor ─────────────────────────────────────────────────────────────
async function extractPdfData(file) {
  const buf = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
  let text = "";
  const images = {};
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const tc   = await page.getTextContent();
    text += `\n--- PAGE ${i} ---\n${tc.items.map(x => x.str).join(" ")}\n`;
    const vp = page.getViewport({ scale: 1.4 });
    const canvas = document.createElement("canvas");
    canvas.width = vp.width; canvas.height = vp.height;
    await page.render({ canvasContext: canvas.getContext("2d"), viewport: vp }).promise;
    images[i] = canvas.toDataURL("image/jpeg", 0.78);
  }
  return { text, images };
}

// ─── Gemini API ────────────────────────────────────────────────────────────────
async function callGemini(inspText, thermText) {
  const schema = `You are an expert Structural Auditor and Waterproofing Consultant.
Analyse the inspection and thermal PDF texts. Output ONLY valid JSON — no markdown, no extra text.
Schema:
{
  "meta":{"report_id":"string","inspection_date":"string","inspected_by":"string","prepared_for":"string","type_of_structure":"string","age_of_building":"string"},
  "property_summary":"string (5-8 sentences)",
  "checklists":{
    "wc":{"negative":[{"question":"string","answer":"string"}],"positive":[{"question":"string","answer":"string"}]},
    "external_wall":{"negative":[{"question":"string","answer":"string"}],"positive":[{"question":"string","answer":"string"}]}
  },
  "detailed_observations":[{
    "area_name":"string","negative_side_inputs":["string"],"positive_side_inputs":["string"],
    "current_issue":"string","future_impact":"string","how_to_fix":"string",
    "visual_page":1,"thermal_page":1,
    "thermal_hotspot":"string","thermal_coldspot":"string","thermal_delta":"string",
    "severity":"Critical|High|Moderate|Low"
  }],
  "severity_summary":[{"area":"string","severity":"string","reasoning":"string"}],
  "probable_root_causes":["string"],
  "recommended_actions":{"immediate":["string"],"short_term":["string"],"preventive":["string"]},
  "additional_notes":["string"],
  "missing_information":[{"field":"string","status":"Not Available"}]
}`;
  const payload = {
    contents: [{ role: "user", parts: [{ text: `INSPECTION REPORT:\n${inspText.substring(0, 28000)}\n\nTHERMAL REPORT:\n${thermText.substring(0, 28000)}` }] }],
    systemInstruction: { role: "system", parts: [{ text: schema }] },
    generationConfig: { responseMimeType: "application/json", temperature: 0.15 },
  };
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`;
  const delays = [1000, 2000, 4000];
  for (let attempt = 0; attempt < 4; attempt++) {
    const resp = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    if (resp.ok) {
      const d = await resp.json();
      return JSON.parse(d.candidates[0].content.parts[0].text);
    }
    const err = await resp.json().catch(() => ({}));
    if (attempt < 3) await new Promise(r => setTimeout(r, delays[attempt]));
    else throw new Error(err.error?.message || `API Error ${resp.status}`);
  }
}

// ─── Root App ──────────────────────────────────────────────────────────────────
export default function App() {
  useEffect(() => { injectGlobalStyles(); }, []);

  const [file1,     setFile1]     = useState(null);
  const [file2,     setFile2]     = useState(null);
  const [phase,     setPhase]     = useState("idle");
  const [step,      setStep]      = useState(0);
  const [loadMsg,   setLoadMsg]   = useState("");
  const [report,    setReport]    = useState(null);
  const [inspImgs,  setInspImgs]  = useState({});
  const [thermImgs, setThermImgs] = useState({});
  const [errMsg,    setErrMsg]    = useState("");
  const [activeTab, setActiveTab] = useState(0);

  const canGenerate = file1 && file2;
  const TABS = ["Overview", "Observations", "Analysis", "Actions"];

  const generate = useCallback(async () => {
    setPhase("loading"); setStep(0); setErrMsg("");
    try {
      setLoadMsg("Extracting text & images from Inspection Report…"); setStep(0);
      const iData = await extractPdfData(file1);
      setLoadMsg("Extracting text & images from Thermal Report…"); setStep(1);
      const tData = await extractPdfData(file2);
      setLoadMsg("Gemini AI is reading & cross-referencing both documents…"); setStep(2);
      const rep = await callGemini(iData.text, tData.text);
      setLoadMsg("Rendering your report…"); setStep(3);
      setReport(rep); setInspImgs(iData.images); setThermImgs(tData.images);
      setActiveTab(0); setPhase("done");
    } catch (e) {
      setErrMsg(e.message || "Something went wrong. Check your file format.");
      setPhase("error");
    }
  }, [file1, file2]);

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", display: "flex", flexDirection: "column" }}>

      {/* NAV */}
      <nav style={{ background: "var(--bg2)", borderBottom: "1px solid var(--border)", padding: "0 32px", height: 60, display: "flex", alignItems: "center", justifyContent: "space-between", position: "sticky", top: 0, zIndex: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ background: "var(--gold)", borderRadius: 8, width: 34, height: 34, display: "flex", alignItems: "center", justifyContent: "center", color: "#0f0f13" }}>
            <Icon name="building" size={18} />
          </div>
          <span style={{ fontFamily: "DM Serif Display, serif", fontSize: 20, letterSpacing: ".02em" }}>AI DDR Builder</span>
        </div>
        {phase === "done" && (
          <button onClick={() => { setPhase("idle"); setReport(null); }} style={{ display: "flex", alignItems: "center", gap: 6, background: "transparent", border: "1px solid var(--border)", color: "var(--muted)", borderRadius: 8, padding: "6px 14px", fontSize: 13 }}>
            <Icon name="refresh" size={14} /> New Report
          </button>
        )}
      </nav>

      {/* MAIN */}
      <main style={{ flex: 1, maxWidth: 900, margin: "0 auto", width: "100%", padding: "40px 24px 80px" }}>

        {/* IDLE */}
        {phase === "idle" && (
          <div className="fade-up">
            <div style={{ textAlign: "center", marginBottom: 40 }}>
              <h1 style={{ fontFamily: "DM Serif Display, serif", fontSize: 38, lineHeight: 1.2, marginBottom: 14 }}>
                Generate a Detailed<br /><span style={{ color: "var(--gold)" }}>Diagnostic Report</span>
              </h1>
              <p style={{ color: "var(--muted)", fontSize: 15, maxWidth: 480, margin: "0 auto" }}>
                Upload your inspection and thermal PDFs. Gemini AI cross-references both documents and builds a structured DDR with inline images and a downloadable report.
              </p>
            </div>
            <div style={{ background: "var(--bg2)", borderRadius: 20, border: "1px solid var(--border)", padding: 32, display: "flex", flexDirection: "column", gap: 24 }}>
              <div style={{ display: "flex", gap: 20 }}>
                <DropZone label="1. Inspection Report"  iconName="pdf"    file={file1} onFile={setFile1} accent="#3b82f6" />
                <DropZone label="2. Thermal Images PDF" iconName="thermo" file={file2} onFile={setFile2} accent="#ef4444" />
              </div>
              <button onClick={generate} disabled={!canGenerate} style={{
                alignSelf: "center", display: "flex", alignItems: "center", gap: 10,
                background: canGenerate ? "var(--gold)" : "var(--bg3)",
                color: canGenerate ? "#0f0f13" : "var(--muted)",
                border: `1px solid ${canGenerate ? "var(--gold)" : "var(--border)"}`,
                borderRadius: 50, padding: "13px 38px", fontWeight: 700, fontSize: 15, transition: "all .25s",
                boxShadow: canGenerate ? "0 0 32px rgba(201,168,76,.2)" : undefined,
              }}>
                <Icon name="wand" size={18} /> Generate Diagnostic Report
              </button>
            </div>
          </div>
        )}

        {/* LOADING */}
        {phase === "loading" && (
          <div className="fade-up" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 32, padding: "60px 0" }}>
            <StepIndicator step={step} />
            <div style={{ width: 64, height: 64, border: "3px solid var(--bg3)", borderTop: "3px solid var(--gold)", borderRadius: "50%", animation: "spin 1s linear infinite" }} />
            <div style={{ textAlign: "center" }}>
              <p style={{ fontFamily: "DM Serif Display, serif", fontSize: 22, marginBottom: 8 }}>Processing Documents</p>
              <p style={{ color: "var(--muted)", fontSize: 14, animation: "pulse 2s ease infinite" }}>{loadMsg}</p>
            </div>
          </div>
        )}

        {/* ERROR */}
        {phase === "error" && (
          <div className="fade-up" style={{ background: "#1a0a0a", border: "1px solid #4a1515", borderRadius: 16, padding: 32, textAlign: "center", maxWidth: 500, margin: "60px auto" }}>
            <div style={{ color: "#ef4444", marginBottom: 12 }}><Icon name="alert" size={36} /></div>
            <h3 style={{ fontFamily: "DM Serif Display, serif", fontSize: 22, marginBottom: 8 }}>Generation Failed</h3>
            <p style={{ color: "var(--muted)", fontSize: 13, marginBottom: 20 }}>{errMsg}</p>
            <button onClick={() => setPhase("idle")} style={{ background: "var(--gold)", color: "#0f0f13", border: "none", borderRadius: 8, padding: "10px 24px", fontWeight: 700, fontSize: 14 }}>
              Try Again
            </button>
          </div>
        )}

        {/* REPORT */}
        {phase === "done" && report && (
          <div className="fade-up">
            <div style={{ textAlign: "center", marginBottom: 28 }}>
              <h2 style={{ fontFamily: "DM Serif Display, serif", fontSize: 30, marginBottom: 4 }}>Diagnostic Report Ready</h2>
              <p style={{ color: "var(--muted)", fontSize: 14 }}>{report.meta?.inspection_date || ""} · {report.meta?.type_of_structure || ""}</p>
            </div>
            <DownloadBar report={report} inspImgs={inspImgs} thermImgs={thermImgs} />
            <div style={{ display: "flex", gap: 4, background: "var(--bg2)", borderRadius: 12, padding: 4, marginBottom: 24, border: "1px solid var(--border)" }}>
              {TABS.map((t, i) => (
                <button key={i} onClick={() => setActiveTab(i)} style={{
                  flex: 1, padding: "9px 0", borderRadius: 9, border: "none",
                  fontWeight: activeTab === i ? 700 : 500, fontSize: 13,
                  background: activeTab === i ? "var(--gold)" : "transparent",
                  color: activeTab === i ? "#0f0f13" : "var(--muted)", transition: "all .2s",
                }}>
                  {t}
                </button>
              ))}
            </div>
            <div key={activeTab} className="fade-up">
              {activeTab === 0 && <TabOverview     report={report} />}
              {activeTab === 1 && <TabObservations report={report} inspImgs={inspImgs} thermImgs={thermImgs} />}
              {activeTab === 2 && <TabAnalysis     report={report} />}
              {activeTab === 3 && <TabActions      report={report} />}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}