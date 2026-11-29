import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity, AlertCircle, ArrowDownToLine, ArrowLeftRight, ArrowUpRight, BadgeCheck,
  Banknote, BarChart3, Check, ChevronDown, CircleHelp, Clock3, FileSpreadsheet,
  Fingerprint, Gauge, History, Layers3, LoaderCircle, Menu, Moon, RotateCcw,
  Search, Shield, ShieldAlert, ShieldCheck, SlidersHorizontal, Sparkles, Upload,
  X, Zap
} from "lucide-react";

const API = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
const initial = {
  age: "2", gender: "F", merchant: "M1823072687", category: "es_health",
  step: "100", amount: "250", previous_transaction_count: "5",
  previous_average_amount: "75", has_previous_history: "1"
};
const presets = [
  { name: "Normal Purchase", note: "Routine low-value spend", values: { ...initial, merchant: "M1823072687", category: "es_food", amount: "24", previous_transaction_count: "12", previous_average_amount: "31", has_previous_history: "1" } },
  { name: "Late-Night Purchase", note: "Unusual transaction context", values: { ...initial, merchant: "M348934600", category: "es_travel", step: "690", amount: "1450", previous_transaction_count: "2", previous_average_amount: "85", has_previous_history: "1" } },
  { name: "Rapid Velocity Burst", note: "High recent transaction count", values: { ...initial, merchant: "M1823072687", category: "es_leisure", amount: "780", previous_transaction_count: "18", previous_average_amount: "90", has_previous_history: "1" } },
];
const money = n => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(n || 0));
const pct = n => `${(Number(n || 0) * 100).toFixed(1)}%`;
const toPayload = f => ({ ...f, step: Number(f.step), amount: Number(f.amount), previous_transaction_count: Number(f.previous_transaction_count), previous_average_amount: Number(f.previous_average_amount), has_previous_history: Number(f.has_previous_history) });

function tier(score, threshold) {
  if (score >= threshold) return { key: "high", label: "High risk", action: "Flag for investigation", className: "risk-high", color: "#F28B82" };
  if (score >= threshold * 0.5) return { key: "review", label: "Review", action: "Step-up authentication", className: "risk-review", color: "#B8B5FF" };
  return { key: "safe", label: "Low risk", action: "Approve", className: "risk-safe", color: "#7CE0B8" };
}
function explain(form) {
  const amount = Number(form.amount || 0), avg = Number(form.previous_average_amount || 0);
  const count = Number(form.previous_transaction_count || 0);
  const ratio = avg > 0 ? amount / avg : null;
  const items = [
    { name: "Recent transaction velocity", detail: `${count} previous transactions`, score: Math.min(count / 20, 1), direction: count >= 8 ? "up" : "neutral" },
    { name: "Spend vs. usual amount", detail: ratio === null ? "No baseline available" : `${ratio.toFixed(1)}× previous average`, score: ratio === null ? 0 : Math.min(Math.max((ratio - 1) / 5, 0), 1), direction: ratio > 2 ? "up" : "neutral" },
    { name: "Customer history", detail: Number(form.has_previous_history) ? "Previous history supplied" : "No previous history", score: Number(form.has_previous_history) ? 0.08 : 0.45, direction: Number(form.has_previous_history) ? "down" : "up" },
  ].sort((a,b) => b.score - a.score);
  return items;
}
async function request(path, options) {
  const res = await fetch(`${API}${path}`, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = data.detail;
    const message = Array.isArray(detail)
      ? detail.map(item => item.msg || item.message || JSON.stringify(item)).join("; ")
      : typeof detail === "object" && detail !== null
        ? detail.msg || detail.message || JSON.stringify(detail)
        : detail;
    throw new Error(message || `Request failed (${res.status})`);
  }
  return data;
}
function App() {
  const [mode, setMode] = useState("live");
  const [page, setPage] = useState("simulator");
  const [theme, setTheme] = useState(() => localStorage.getItem("fraudguard-theme") || "dark");
  useEffect(() => {
    localStorage.setItem("fraudguard-theme", theme);
  }, [theme]);
  const [form, setForm] = useState(initial);
  const [threshold, setThreshold] = useState(0.41);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [queue, setQueue] = useState([]);
  const [history, setHistory] = useState([]);
  const [stats, setStats] = useState(null);
  const [selected, setSelected] = useState(null);
  const [csvRows, setCsvRows] = useState([]);
  const [csvName, setCsvName] = useState("");
  const [batchBusy, setBatchBusy] = useState(false);
  const [batchError, setBatchError] = useState("");
  const [mobileMenu, setMobileMenu] = useState(false);
  const fileRef = useRef(null);

  const refresh = useCallback(async () => {
    try {
      const [h,s] = await Promise.all([request("/transactions?limit=50"), request("/dashboard/stats")]);
      setHistory(h.transactions || []); setStats(s);
    } catch (e) { setError(e.message); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const evaluate = async (event) => {
    event?.preventDefault();
    setBusy(true); setError("");
    try {
      const data = await request(`/predict?threshold_override=${threshold}`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(toPayload(form))
      });
      const record = { ...data, ...toPayload(form), merchant: form.merchant, category: form.category, analyst_action: "Pending" };
      setResult(record); setSelected(record); setQueue(q => [record, ...q]);
      await refresh();
    } catch(e) { setError(e.message); }
    finally { setBusy(false); }
  };
  const applyPreset = p => { setForm(p.values); setResult(null); setError(""); };
  const randomize = () => {
    const p = presets[Math.floor(Math.random() * presets.length)];
    setForm({ ...p.values, amount: String(Math.round(20 + Math.random() * 1800)), previous_transaction_count: String(Math.floor(Math.random()*20)) });
    setResult(null);
  };
  const decide = async (record, action) => {
    setQueue(q => q.map(x => x.id === record.id ? { ...x, analyst_action: action } : x));
    setSelected(x => x?.id === record.id ? { ...x, analyst_action: action } : x);
    try {
      await request(`/transactions/${record.id}/action`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ analyst_action: action })
      });
    } catch (e) { setError(`Could not save analyst action: ${e.message}`); }
  };
  const handleCsv = async file => {
    if (!file) return;
    setCsvName(file.name); setBatchError(""); setBatchBusy(true);
    try {
      const text = await file.text();
      if (!text.trim()) {
        throw new Error("The uploaded CSV is empty. Please upload a CSV containing transaction records.");
      }
      const lines = text.trim().split(/\r?\n/);
      const headers = lines.shift().split(",").map(x => x.trim());
      const required = Object.keys(initial);
      const missing = required.filter(k => !headers.includes(k));
      if (missing.length) throw new Error(`CSV is missing required columns: ${missing.join(", ")}`);
      const rows = lines.filter(Boolean).map(line => {
        const cells = line.split(","); const obj = {};
        headers.forEach((h,i) => obj[h] = cells[i]?.trim() ?? "");
        return obj;
      });
      if (!rows.length) throw new Error("The CSV contains no transaction rows.");
      const data = await request("/predict/batch", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ transactions: rows.map(toPayload), threshold_override: threshold }) });
      setCsvRows(data.results || []);
    } catch(e) { setBatchError(e.message); setCsvRows([]); }
    finally { setBatchBusy(false); }
  };
  const downloadCsv = () => {
    if (!csvRows.length) return;
    const cols = [...Object.keys(initial), "fraud_probability", "threshold", "prediction", "result", "risk_tier"];
    const csv = [cols.join(","), ...csvRows.map(r => cols.map(c => JSON.stringify(r[c] ?? "")).join(","))].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a"); a.href = url; a.download = "fraudguard_scored_transactions.csv"; a.click(); URL.revokeObjectURL(url);
  };
  const verdict = result ? tier(result.fraud_probability, threshold) : null;
  const flagged = csvRows.filter(r => r.prediction === 1).length;
  const factors = useMemo(() => explain(selected || form), [selected, form]);

  return <div data-theme={theme} className="min-h-screen bg-[#101923] text-[#E6EDF3]">
    <header className="sticky top-0 z-30 border-b border-white/8 bg-[#101923]/95 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4 px-4 py-3 lg:px-7">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#7CE0B8]/15 text-[#7CE0B8]"><Shield size={21}/></div>
          <div><div className="font-semibold tracking-tight">FraudGuard <span className="text-[#8e9ba3] font-normal">/ Risk Console</span></div><div className="text-[11px] text-[#82919b]">TRANSACTION TRIAGE & SIMULATION</div></div>
        </div>
        <div className="hidden items-center gap-2 rounded-full border border-[#7CE0B8]/25 bg-[#7CE0B8]/10 px-3 py-1.5 text-xs text-[#7CE0B8] sm:flex"><span className="h-1.5 w-1.5 rounded-full bg-[#7CE0B8]"/> Random Forest · AP 0.9348</div>
        <div className="flex items-center gap-2">
          <button onClick={() => setPage(page === "guide" ? "simulator" : "guide")} className={`hidden items-center gap-2 rounded-xl border border-white/10 px-3 py-2 text-xs sm:flex ${page==="guide"?"bg-[#1D2C38] text-[#c6e6d3]":"text-[#b8c7c0] hover:bg-white/5"}`}>
            <CircleHelp size={15}/> Know Your Inputs
          </button>
          <button
            onClick={() => setPage(page === "insights" ? "simulator" : "insights")}
            className={`hidden items-center gap-2 rounded-xl border border-white/10 px-3 py-2 text-xs sm:flex ${page==="insights"?"bg-[#1D2C38] text-[#c6e6d3]":"text-[#b8c7c0] hover:bg-white/5"}`}
          >
            <BarChart3 size={15}/> Model Insights
          </button>
          <button
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            title={`Switch to ${theme === "dark" ? "warm cream" : "dark"} theme`}
            aria-label={`Switch to ${theme === "dark" ? "warm cream" : "dark"} theme`}
            className="flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2 text-xs text-[#9FB0C0] hover:bg-white/5"
          >
            <Moon size={15}/><span className="hidden md:inline">{theme === "dark" ? "Warm Cream" : "Dark Mode"}</span>
          </button>
          <div className="flex rounded-xl border border-white/10 bg-[#121C27] p-1">
            <button onClick={() => setMode("live")} className={`rounded-lg px-3 py-2 text-xs ${mode==="live"?"bg-[#1D2C38] text-[#c6e6d3]":"text-[#91a0a8]"}`}>Live Simulator</button>
            <button onClick={() => setMode("batch")} className={`rounded-lg px-3 py-2 text-xs ${mode==="batch"?"bg-[#1D2C38] text-[#B8B5FF]":"text-[#91a0a8]"}`}>Batch CSV Audit</button>
          </div>
          <button onClick={() => applyPreset(presets[0])} className="hidden rounded-xl border border-white/10 px-3 py-2 text-xs text-[#9FB0C0] hover:bg-white/5 md:block">Load sample</button>
          <button onClick={() => setMobileMenu(!mobileMenu)} className="rounded-lg p-2 text-[#9aa9b0] lg:hidden"><Menu size={19}/></button>
        </div>
      </div>
    </header>

    <main className="mx-auto max-w-[1600px] px-4 py-5 lg:px-7 lg:py-7">
      {page === "guide" ? <InputGuide onBack={() => setPage("simulator")}/> : page === "insights" ? <ModelInsights onBack={() => setPage("simulator")}/> : <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-xs uppercase tracking-[.18em] text-[#83939b]">Analyst workspace / {mode==="live"?"Single transaction":"Batch review"}</p><h1 className="mt-1 text-2xl font-semibold tracking-tight">Fraud triage console</h1><p className="mt-1 text-sm text-[#91a0a8]">Assess risk, understand context, and record an analyst decision.</p></div>
        <div className="flex items-center gap-2 text-xs text-[#87969e]"><span className="rounded-lg bg-[#1D2C38] px-3 py-2">Validation threshold <b className="ml-1 text-[#d9e2dd]">{threshold.toFixed(2)}</b></span><span className="rounded-lg bg-[#1D2C38] px-3 py-2">BankSim · Synthetic data</span></div>
      </div>

      {mode === "live" ? <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(360px,0.78fr)_minmax(0,1.22fr)]">
        <section className="space-y-5">
          <Panel title="Transaction profile" eyebrow="INPUT / SIMULATOR" icon={<Fingerprint size={17}/>}>
            <div className="mb-4 flex flex-wrap gap-2">{presets.map(p=><button key={p.name} onClick={()=>applyPreset(p)} className="rounded-lg border border-white/10 bg-[#1D2C38] px-3 py-2 text-left hover:border-[#7CE0B8]/40"><span className="block text-xs text-[#E6EDF3]">{p.name}</span><span className="text-[10px] text-[#82929a]">{p.note}</span></button>)}</div>
            <form onSubmit={evaluate} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Transaction amount"><input className="console-input" type="number" min="0" step="any" value={form.amount} onChange={e=>setForm({...form,amount:e.target.value})}/></Field>
                <Field label="Transaction step"><input className="console-input" type="number" min="0" value={form.step} onChange={e=>setForm({...form,step:e.target.value})}/></Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Merchant category"><input className="console-input" value={form.category} onChange={e=>setForm({...form,category:e.target.value})} placeholder="e.g. es_food"/></Field>
                <Field label="Merchant ID"><input className="console-input" value={form.merchant} onChange={e=>setForm({...form,merchant:e.target.value})}/></Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Age band"><select className="console-input" value={form.age} onChange={e=>setForm({...form,age:e.target.value})}>{["0","1","2","3","4","5","6","U"].map(x=><option key={x}>{x}</option>)}</select></Field>
                <Field label="Gender code"><select className="console-input" value={form.gender} onChange={e=>setForm({...form,gender:e.target.value})}>{["F","M","E","U"].map(x=><option key={x}>{x}</option>)}</select></Field>
              </div>
              <div className="rounded-xl border border-white/8 bg-[#121C27] p-3">
                <div className="mb-3 flex items-center gap-2 text-xs font-medium text-[#9FB0C0]"><History size={14}/> Customer history context</div>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Previous transactions"><input className="console-input" type="number" min="0" value={form.previous_transaction_count} onChange={e=>setForm({...form,previous_transaction_count:e.target.value})}/></Field>
                  <Field label="Previous avg. amount"><input className="console-input" type="number" min="0" step="any" value={form.previous_average_amount} onChange={e=>setForm({...form,previous_average_amount:e.target.value})}/></Field>
                </div>
                <label className="mt-3 flex items-center gap-2 text-xs text-[#aab8b2]"><input type="checkbox" checked={form.has_previous_history==="1"} onChange={e=>setForm({...form,has_previous_history:e.target.checked?"1":"0"})} className="accent-[#7CE0B8]"/> Previous transaction history available</label>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button disabled={busy} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#7CE0B8] px-4 py-3 text-sm font-semibold text-[#17241f] hover:bg-[#A3C5FA] disabled:opacity-50">{busy?<LoaderCircle className="animate-spin" size={17}/>:<Zap size={16}/>} Evaluate risk</button>
                <button type="button" onClick={randomize} className="rounded-xl border border-white/10 px-3 py-3 text-xs text-[#9FB0C0] hover:bg-white/5">Random</button>
                <button type="button" onClick={()=>{setForm(initial);setResult(null);setError("");}} className="rounded-xl border border-white/10 px-3 py-3 text-xs text-[#9aa9b0] hover:bg-white/5"><RotateCcw size={15}/></button>
              </div>
            </form>
            {error && <p className="mt-3 flex items-center gap-2 text-xs text-[#F28B82]"><AlertCircle size={14}/>{error}</p>}
          </Panel>
          <Panel title="Decision threshold" eyebrow="POLICY CONTROL" icon={<SlidersHorizontal size={17}/>}>
            <div className="flex items-end justify-between"><div><div className="text-2xl font-semibold">{threshold.toFixed(2)}</div><p className="text-xs text-[#8999a1]">Adjusts the live decision boundary</p></div><span className="rounded-lg bg-[#1D2C38] px-2 py-1 text-[10px] text-[#b5c8bf]">Validation default: 0.41</span></div>
            <input aria-label="Decision threshold" className="mt-4 w-full accent-[#7CE0B8]" type="range" min="0.1" max="0.9" step="0.01" value={threshold} onChange={e=>setThreshold(Number(e.target.value))}/>
            <div className="flex justify-between text-[10px] text-[#778790]"><span>0.10 · More sensitive</span><span>0.90 · Less sensitive</span></div>
            <p className="mt-3 text-xs leading-5 text-[#84949c]">Lower thresholds flag more transactions and may increase false positives. Higher thresholds may miss more fraud. This control changes the decision rule, not the model probability.</p>
          </Panel>
        </section>

        <section className="space-y-5">
          <Panel title="Risk verdict" eyebrow="DECISION / INSPECTOR" icon={<Gauge size={17}/>} extra={result?<span className="text-[10px] text-[#8fa19a]">Record #{result.id}</span>:null}>
            {result ? <div className="grid gap-5 md:grid-cols-[1fr_1fr]">
              <div className="rounded-2xl border border-white/8 bg-[#121C27] p-5">
                <div className="flex items-center justify-between"><span className="text-xs text-[#95a49d]">Fraud probability</span><span className={`rounded-full px-3 py-1 text-[10px] ${verdict.className}`}>{verdict.label}</span></div>
                <div className="mt-5 flex items-end gap-2"><span className="text-5xl font-semibold tracking-tight">{pct(result.fraud_probability)}</span><span className="mb-1 text-xs text-[#84939b]">model score</span></div>
                <div className="mt-5 h-2 overflow-hidden rounded-full bg-[#253545]"><div className="h-full rounded-full transition-all" style={{width:pct(result.fraud_probability),background:verdict.color}}/></div>
                <div className="mt-2 flex justify-between text-[10px] text-[#819098]"><span>0% · Lower risk</span><span>100% · Higher risk</span></div>
              </div>
              <div className="flex flex-col justify-between rounded-2xl border border-white/8 bg-[#121C27] p-5">
                <div><p className="text-xs text-[#91a19a]">Recommended workflow</p><div className="mt-2 text-xl font-semibold" style={{color:verdict.color}}>{verdict.action}</div><p className="mt-2 text-xs leading-5 text-[#87979f]">Based on the current analyst-selected threshold of {threshold.toFixed(2)}.</p></div>
                <div className="mt-5 border-t border-white/8 pt-4 text-xs text-[#94a29d]"><div className="flex justify-between"><span>Decision boundary</span><b>{threshold.toFixed(2)}</b></div><div className="mt-2 flex justify-between"><span>Model output</span><b>{result.prediction===1?"Flagged":"Below threshold"}</b></div></div>
              </div>
            </div> : <div className="grid min-h-[190px] place-items-center rounded-2xl border border-dashed border-white/10 bg-[#121C27] p-6 text-center"><div><div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[#24343b] text-[#7CE0B8]"><Gauge size={23}/></div><p className="mt-3 text-sm text-[#9FB0C0]">Awaiting transaction assessment</p><p className="mt-1 text-xs text-[#82929a]">Submit a transaction to generate a risk verdict.</p></div></div>}
          </Panel>

          <Panel title="Why does this need attention?" eyebrow="CONTEXTUAL SIGNAL REVIEW" icon={<Sparkles size={17}/>} extra={<span className="text-[10px] text-[#85949c]">Heuristic context · not SHAP</span>}>
            <div className="space-y-4">{factors.map((f,i)=><div key={f.name}><div className="mb-1.5 flex items-center justify-between gap-3"><div><p className="text-xs text-[#E6EDF3]">{f.name}</p><p className="text-[10px] text-[#84949b]">{f.detail}</p></div><span className={`text-[10px] ${f.direction==="up"?"text-[#F28B82]":f.direction==="down"?"text-[#a9d2b8]":"text-[#9ba9af]"}`}>{f.direction==="up"?"Elevated context":f.direction==="down"?"Familiar context":"Neutral"}</span></div><div className="h-1.5 overflow-hidden rounded-full bg-[#253545]"><div className="h-full rounded-full" style={{width:`${Math.max(8,f.score*100)}%`,background:f.direction==="up"?"#F28B82":f.direction==="down"?"#7CE0B8":"#9aabc0"}}/></div></div>)}</div>
            <div className="mt-4 rounded-xl border border-[#B8B5FF]/15 bg-[#B8B5FF]/[.06] p-3 text-xs leading-5 text-[#B8B5FF]">These are transparent context checks calculated from the entered history fields. They are not feature attributions and do not explain the Random Forest's internal decision.</div>
          </Panel>

          <Panel title="Session triage queue" eyebrow="ANALYST WORKLIST" icon={<Layers3 size={17}/>} extra={<span className="text-[10px] text-[#84949b]">{queue.length} this session</span>}>
            {queue.length ? <div className="overflow-x-auto"><table className="w-full min-w-[540px] text-left text-xs"><thead className="text-[#809099]"><tr className="border-b border-white/8"><th className="pb-3">ID / Merchant</th><th className="pb-3">Amount</th><th className="pb-3">Risk</th><th className="pb-3">Tier</th><th className="pb-3">Analyst action</th></tr></thead><tbody>{queue.map((r,i)=>{const t=tier(r.fraud_probability,threshold);return <tr key={`${r.id}-${i}`} onClick={()=>{setSelected(r);setResult(r);setForm({age:r.age,gender:r.gender,merchant:r.merchant,category:r.category,step:String(r.step),amount:String(r.amount),previous_transaction_count:String(r.previous_transaction_count),previous_average_amount:String(r.previous_average_amount),has_previous_history:String(r.has_previous_history)});setThreshold(Number(r.threshold));}} className={`cursor-pointer border-b border-white/5 hover:bg-white/[.025] ${selected?.id===r.id?"bg-white/[.035]":""}`}><td className="py-3 pr-2"><b>#{r.id}</b><div className="mt-1 text-[10px] text-[#81919a]">{r.merchant}</div></td><td>{money(r.amount)}</td><td>{pct(r.fraud_probability)}</td><td><span className={`rounded-full px-2 py-1 text-[10px] ${t.className}`}>{t.label}</span></td><td><select value={r.analyst_action||"Pending"} onClick={e=>e.stopPropagation()} onChange={e=>decide(r,e.target.value)} className="rounded-lg border border-white/10 bg-[#17242e] px-2 py-1.5 text-[10px]"><option>Pending</option><option>Confirmed fraud</option><option>Marked legitimate</option><option>Escalated</option></select></td></tr>})}</tbody></table></div> : <div className="py-8 text-center text-xs text-[#84939b]">No session assessments yet. Evaluate a transaction to populate the queue.</div>}
          </Panel>
        </section>
      </div> : <div className="grid grid-cols-1 gap-5 xl:grid-cols-[.8fr_1.2fr]">
        <Panel title="Batch CSV audit" eyebrow="BULK SCORING" icon={<FileSpreadsheet size={17}/>}>
          <div onClick={()=>fileRef.current?.click()} className="cursor-pointer rounded-2xl border border-dashed border-[#7CE0B8]/35 bg-[#7CE0B8]/[.045] px-5 py-12 text-center hover:bg-[#7CE0B8]/[.08]"><Upload className="mx-auto text-[#7CE0B8]" size={28}/><p className="mt-3 text-sm text-[#d3ded8]">Drop a CSV or click to browse</p><p className="mt-1 text-xs text-[#82939b]">One transaction per row · CSV format</p><input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={e=>handleCsv(e.target.files?.[0])}/></div>
          <p className="mt-4 text-xs text-[#8b9aa1]">Required columns:</p><div className="mt-2 flex flex-wrap gap-1.5">{Object.keys(initial).map(k=><span key={k} className="rounded-md bg-[#1D2C38] px-2 py-1 font-mono text-[10px] text-[#a9b7b0]">{k}</span>)}</div>
          {csvName&&<p className="mt-4 text-xs text-[#b6c8be]">Selected: {csvName}</p>}{batchBusy&&<p className="mt-4 flex items-center gap-2 text-xs text-[#b6c8be]"><LoaderCircle className="animate-spin" size={15}/> Scoring batch...</p>}{batchError&&<p className="mt-4 text-xs text-[#F28B82]">{batchError}</p>}
          <button onClick={()=>fileRef.current?.click()} className="mt-5 w-full rounded-xl bg-[#7CE0B8] px-4 py-3 text-sm font-semibold text-[#17241f]">Choose CSV file</button>
        </Panel>
        <div className="space-y-5">
          <Panel title="Batch summary" eyebrow="AUDIT RESULTS" icon={<BarChart3 size={17}/>} extra={csvRows.length>0?<button onClick={downloadCsv} className="flex items-center gap-1 text-xs text-[#7CE0B8]"><ArrowDownToLine size={14}/> Download scored CSV</button>:null}>
            <div className="grid grid-cols-3 gap-3">{[[ "Total scored",csvRows.length],["Flagged",flagged],["Flag rate",csvRows.length?`${(flagged/csvRows.length*100).toFixed(1)}%`:"—"]].map(([k,v])=><div key={k} className="rounded-xl bg-[#1D2C38] p-4"><p className="text-[10px] text-[#8999a0]">{k}</p><p className="mt-2 text-2xl font-semibold">{v}</p></div>)}</div>
            <p className="mt-3 text-[11px] leading-5 text-[#809098]">Estimated amount saved is not shown: the model does not establish actual fraud losses or recovery outcomes.</p>
          </Panel>
          <Panel title="Scored transactions" eyebrow="BATCH REVIEW">
            {csvRows.length?<div className="max-h-[440px] overflow-auto"><table className="w-full min-w-[580px] text-left text-xs"><thead className="sticky top-0 bg-[#192731] text-[#81919a]"><tr><th className="p-3">Row</th><th>Merchant</th><th>Amount</th><th>Risk score</th><th>Decision</th></tr></thead><tbody>{csvRows.map((r,i)=>{const t=tier(r.fraud_probability,threshold);return <tr key={i} className="border-t border-white/5"><td className="p-3">{i+1}</td><td>{r.merchant}</td><td>{money(r.amount)}</td><td>{pct(r.fraud_probability)}</td><td><span className={`rounded-full px-2 py-1 text-[10px] ${t.className}`}>{t.label}</span></td></tr>})}</tbody></table></div>:<div className="py-12 text-center text-xs text-[#82929a]">Upload a CSV to see scored transactions here.</div>}
          </Panel>
        </div>
      </div>}

      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        <MiniStat label="Transactions assessed" value={stats?.total_transactions ?? "—"} note="Saved single-transaction predictions" icon={<Activity size={16}/>}/>
        <MiniStat label="Model test AP" value="0.9348" note="Chronological BankSim test split" icon={<BarChart3 size={16}/>}/>
        <MiniStat label="Saved fraud flags" value={stats?.fraud_detected ?? "—"} note="Model classifications, not confirmed cases" icon={<ShieldAlert size={16}/>}/>
      </div>
      <footer className="mt-8 flex flex-wrap justify-between gap-2 border-t border-white/8 pt-4 text-[10px] text-[#74848c]"><span>FraudGuard · Random Forest · BankSim synthetic transaction data</span><span>Risk score is a model estimate, not a confirmed fraud finding.</span></footer>
      </>}
    </main>
  </div>;
}
function InputGuide({onBack}) {
  const fields = [
    {
      group: "Transaction details",
      items: [
        ["Transaction amount", "amount", "Enter the transaction amount as a non-negative number.", "250.00", "Numbers only. Decimals are allowed. Do not include currency symbols."],
        ["Transaction step", "step", "Enter the BankSim time-step index associated with the transaction.", "100", "Use a non-negative whole number. This is a dataset step, not a clock time."],
        ["Merchant category", "category", "Enter the category code used in the BankSim dataset.", "es_food", "Examples used in this application: es_food, es_health, es_travel, es_leisure. Use a valid dataset category code."],
        ["Merchant ID", "merchant", "Enter the merchant identifier associated with the transaction.", "M1823072687", "Use the merchant ID as a string, preserving its letters and numbers."]
      ]
    },
    {
      group: "Customer details",
      items: [
        ["Age band", "age", "Select the age-band code matching the customer age.", "2 (26–35 years)", "0 = 18 or younger; 1 = 19–25; 2 = 26–35; 3 = 36–45; 4 = 46–55; 5 = 56–65; 6 = above 65; U = Unknown. Use the code supplied by your transaction data."],
        ["Gender code", "gender", "Select the gender code represented in the dataset.", "F", "Allowed codes: F, M, E, U. Use the code supplied by your transaction data."]
      ]
    },
    {
      group: "Customer transaction history",
      items: [
        ["Previous transactions", "previous_transaction_count", "Enter the number of previous transactions available for this customer.", "5", "Use a non-negative whole number. Enter 0 if there are no previous transactions."],
        ["Previous average amount", "previous_average_amount", "Enter the customer's average transaction amount from their available past transactions.", "75.00", "Use a non-negative number. If no history is available, enter 0."],
        ["Previous transaction history available", "has_previous_history", "Indicate whether previous transaction history is available for this customer.", "Enabled (1)", "Enable when previous history exists. Disable when it does not. Keep this consistent with the previous transaction count and average."]
      ]
    }
  ];

  return <div className="mx-auto max-w-5xl space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="text-xs uppercase tracking-[.18em] text-[#91a9a0]">FraudGuard / Documentation</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Know Your Inputs</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#9aaab0]">A practical guide to the information required by the FraudGuard transaction scoring model. Understand every field before submitting a transaction.</p>
      </div>
      <button onClick={onBack} className="flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-sm text-[#c8d5ce] hover:bg-white/5">
        <ArrowUpRight size={15} className="rotate-180"/> Back to Simulator
      </button>
    </div>

    <div className="rounded-2xl border border-[#7CE0B8]/20 bg-[#7CE0B8]/[.06] p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-[#7CE0B8]/15 p-2 text-[#7CE0B8]"><CircleHelp size={20}/></div>
        <div>
          <h2 className="text-sm font-semibold text-[#dce8df]">Before you enter a transaction</h2>
          <p className="mt-1 text-xs leading-5 text-[#a8b8b0]">FraudGuard uses nine specific features from its trained BankSim pipeline. Enter values in the expected format and use the original dataset codes wherever possible. The examples below illustrate the format; they are not real customer records.</p>
        </div>
      </div>
    </div>

    {fields.map((group,index) => <section key={group.group} className="rounded-2xl border border-white/[.075] bg-[#17242e] p-4 sm:p-6">
      <div className="mb-5 flex items-center gap-3">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#7CE0B8]/10 text-sm font-semibold text-[#7CE0B8]">0{index+1}</span>
        <div><h2 className="text-base font-semibold text-[#E6EDF3]">{group.group}</h2><p className="mt-0.5 text-[11px] text-[#82939b]">{group.items.length} model inputs</p></div>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {group.items.map(([name,key,description,example,tip]) => <div key={key} className="rounded-xl border border-white/[.07] bg-[#121C27] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#d4dfd9]">{name}</h3>
            <span className="rounded-md bg-[#24343d] px-2 py-1 font-mono text-[10px] text-[#7CE0B8]">{key}</span>
          </div>
          <p className="mt-3 text-xs leading-5 text-[#a1b0b1]">{description}</p>
          <div className="mt-3 rounded-lg border border-white/[.06] bg-[#101923] p-3">
            <p className="text-[9px] uppercase tracking-wider text-[#81939a]">Example value</p>
            <p className="mt-1 font-mono text-sm text-[#c5e2d0]">{example}</p>
          </div>
          <p className="mt-3 text-[11px] leading-5 text-[#899ba1]"><span className="font-semibold text-[#b9c9c0]">Input guidance:</span> {tip}</p>
        </div>)}
      </div>
    </section>)}

    <section className="rounded-2xl border border-white/[.075] bg-[#17242e] p-4 sm:p-6">
      <h2 className="text-base font-semibold text-[#E6EDF3]">Complete example transaction</h2>
      <p className="mt-1 text-xs leading-5 text-[#91a1a5]">This example follows the same feature names and value formats used by the API.</p>
      <pre className="mt-4 overflow-x-auto rounded-xl border border-white/[.07] bg-[#101923] p-4 text-xs leading-6 text-[#b9d9c7]">{`{
  "age": "2",
  "gender": "F",
  "merchant": "M1823072687",
  "category": "es_food",
  "step": 100,
  "amount": 24.0,
  "previous_transaction_count": 12,
  "previous_average_amount": 31.0,
  "has_previous_history": 1
}`}</pre>
      <p className="mt-3 text-[11px] leading-5 text-[#899ba1]">The values are illustrative. A real assessment should use the corresponding transaction and customer-history data, not copy this example blindly.</p>
    </section>

    <section className="rounded-2xl border border-white/[.075] bg-[#17242e] p-4 sm:p-6">
      <h2 className="text-base font-semibold text-[#E6EDF3]">If customer history is unavailable</h2>
      <p className="mt-2 text-xs leading-6 text-[#9aaab0]">Use 0 for previous transaction count, 0 for previous average amount, and disable the previous-history checkbox. Do not invent a customer's transaction history. If history exists, enter the actual available count and average and enable the checkbox.</p>
    </section>

    <section className="rounded-2xl border border-white/[.075] bg-[#17242e] p-4 sm:p-6">
      <h2 className="text-base font-semibold text-[#E6EDF3]">Batch CSV audit â€” required column names</h2>
      <p className="mt-1 text-xs leading-5 text-[#91a1a5]">Your CSV must contain these exact nine column headers. Each row represents one transaction.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {["age","gender","merchant","category","step","amount","previous_transaction_count","previous_average_amount","has_previous_history"].map(x=><code key={x} className="rounded-md border border-white/[.07] bg-[#101923] px-2.5 py-2 text-[10px] text-[#b9d9c7]">{x}</code>)}
      </div>
    </section>

    <section className="rounded-2xl border border-[#B8B5FF]/15 bg-[#B8B5FF]/[.05] p-4 sm:p-5">
      <h2 className="text-sm font-semibold text-[#d9d0f0]">What happens after you submit?</h2>
      <ol className="mt-3 space-y-2 text-xs leading-5 text-[#b6b2c8]">
        <li>1. The API validates the nine input features.</li>
        <li>2. The saved preprocessing pipeline transforms the transaction.</li>
        <li>3. The Random Forest model calculates a fraud probability.</li>
        <li>4. The selected decision threshold determines the displayed classification and recommended workflow.</li>
      </ol>
      <p className="mt-3 text-[11px] leading-5 text-[#a8a1bd]">A high model score is a risk signal, not proof of fraud. The displayed contextual checks are heuristics, not SHAP explanations or model feature attributions. BankSim is synthetic data.</p>
    </section>

    <div className="flex justify-end pb-4">
      <button onClick={onBack} className="rounded-xl bg-[#7CE0B8] px-5 py-3 text-sm font-semibold text-[#17241f] hover:bg-[#A3C5FA]">Back to Fraud Simulator</button>
    </div>
  </div>;
}
function ModelInsights({onBack}) {
  const comparisons = [
    ["Random Forest", "0.9282", "Current deployed model"],
    ["Logistic Regression", "0.9057", "Separate notebook experiment"],
    ["Linear SVM", "0.9024", "Separate notebook experiment"],
    ["AdaBoost", "0.8386", "Separate notebook experiment"],
    ["Decision Tree", "0.5986", "Separate notebook experiment"],
  ];

  const metrics = [
    ["Average Precision", "0.9348", "Test set"],
    ["Precision", "92.98%", "Fraud class"],
    ["Recall", "78.06%", "Fraud class"],
    ["F1 score", "0.85", "Fraud class"],
    ["Accuracy", "99.70%", "Can be misleading with class imbalance"],
    ["Decision threshold", "0.41", "Selected on validation data"],
  ];

  const matrix = [
    ["", "Predicted legitimate", "Predicted fraud"],
    ["Actually legitimate", "98,970 (TN)", "67 (FP)"],
    ["Actually fraud", "237 (FN)", "843 (TP)"],
  ];

  return <div className="mx-auto max-w-6xl space-y-6 pb-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="text-xs uppercase tracking-[.18em] text-[#91a9a0]">FraudGuard / Model documentation</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Model & Project Insights</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-[#9aaab0]">
          An evidence-based overview of the dataset, model development, validation strategy, evaluation results and current limitations.
        </p>
      </div>
      <button onClick={onBack} className="rounded-xl border border-white/10 px-4 py-2.5 text-sm text-[#c8d5ce] hover:bg-white/5">
        Back to Simulator
      </button>
    </div>

    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <MiniStat label="Dataset records" value="594,643" note="BankSim synthetic transactions" icon={<Layers3 size={16}/>}/>
      <MiniStat label="Fraud records" value="7,200" note="Approximately 1.21% of records" icon={<ShieldAlert size={16}/>}/>
      <MiniStat label="Selected model" value="Random Forest" note="Current saved pipeline" icon={<Activity size={16}/>}/>
      <MiniStat label="Test Average Precision" value="0.9348" note="Chronological test split" icon={<BarChart3 size={16}/>}/>
    </div>

    <Panel title="Dataset overview" eyebrow="DATA & FEATURE ENGINEERING" icon={<Layers3 size={17}/>}>
      <div className="grid gap-5 lg:grid-cols-2">
        <div>
          <h3 className="text-sm font-semibold">BankSim dataset</h3>
          <p className="mt-2 text-xs leading-6 text-[#9aaab0]">
            FraudGuard uses the synthetic BankSim transaction dataset. It contains 594,643 records: 7,200 fraudulent and 587,443 legitimate transactions. Fraud represents approximately 1.21% of the dataset, so class imbalance is an important consideration.
          </p>
          <div className="mt-4 h-3 overflow-hidden rounded-full bg-[#253545]">
            <div className="h-full rounded-full bg-[#F28B82]" style={{width:"1.21%"}}/>
          </div>
          <div className="mt-2 flex justify-between text-[10px] text-[#8999a1]">
            <span>Fraud: 1.21%</span><span>Legitimate: 98.79%</span>
          </div>
        </div>
        <div>
          <h3 className="text-sm font-semibold">Nine model input features</h3>
          <div className="mt-3 flex flex-wrap gap-2">
            {["age","gender","merchant","category","step","amount","previous_transaction_count","previous_average_amount","has_previous_history"].map(x =>
              <code key={x} className="rounded-md border border-white/[.07] bg-[#121C27] px-2 py-1.5 text-[10px] text-[#b9d9c7]">{x}</code>
            )}
          </div>
          <p className="mt-3 text-xs leading-5 text-[#8999a1]">
            Customer history features use past transactions only. They are designed to avoid same-step leakage and do not use fraud labels in the history calculations.
          </p>
        </div>
      </div>
    </Panel>

    <Panel title="Model comparison" eyebrow="RECORDED VALIDATION EXPERIMENTS" icon={<BarChart3 size={17}/>}>
      <p className="mb-4 text-xs leading-5 text-[#9aaab0]">
        Average Precision (AP) is used because the dataset is highly imbalanced. The values below are recorded validation results from the available notebook experiments.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-left text-xs">
          <thead><tr className="border-b border-white/10 text-[#82939b]"><th className="pb-3">Algorithm</th><th className="pb-3">Validation AP</th><th className="pb-3">Experiment note</th></tr></thead>
          <tbody>
            {comparisons.map(([name,score,note]) => <tr key={name} className="border-b border-white/5">
              <td className="py-3 font-medium">{name}</td>
              <td className="py-3 font-semibold text-[#7CE0B8]">{score}</td>
              <td className="py-3 text-[#9aaab0]">{note}</td>
            </tr>)}
          </tbody>
        </table>
      </div>
      <p className="mt-4 rounded-xl border border-[#B8B5FF]/20 bg-[#B8B5FF]/[.06] p-3 text-xs leading-5 text-[#B8B5FF]">
        Important: these results come from separate notebook experiments. They should not be interpreted as a fully controlled head-to-head benchmark unless the data splits and preprocessing are confirmed identical. Random Forest is the model used by the current saved application pipeline.
      </p>
    </Panel>

    <Panel title="Training and validation methodology" eyebrow="MODEL DEVELOPMENT" icon={<Activity size={17}/>}>
      <div className="grid gap-4 md:grid-cols-3">
        {[
          ["Training", "step < 126", "396,332 records · 5,040 fraud"],
          ["Validation", "126 ≤ step < 153", "98,194 records · 1,080 fraud"],
          ["Testing", "step ≥ 153", "100,117 records · 1,080 fraud"],
        ].map(([name,range,detail]) => <div key={name} className="rounded-xl border border-white/[.07] bg-[#121C27] p-4">
          <p className="text-xs text-[#8999a1]">{name}</p>
          <p className="mt-2 text-lg font-semibold">{range}</p>
          <p className="mt-2 text-[11px] text-[#9aaab0]">{detail}</p>
        </div>)}
      </div>
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <div>
          <h3 className="text-sm font-semibold">Preprocessing</h3>
          <p className="mt-2 text-xs leading-6 text-[#9aaab0]">
            The pipeline uses a StandardScaler and OneHotEncoder fitted on training data. The processed feature representation contains 82 features.
          </p>
        </div>
        <div>
          <h3 className="text-sm font-semibold">Random Forest configuration</h3>
          <pre className="mt-2 overflow-x-auto rounded-xl bg-[#121C27] p-3 text-[11px] leading-6 text-[#b9d9c7]">{`n_estimators = 200
class_weight = "balanced"
random_state = 42
n_jobs = -1`}</pre>
        </div>
      </div>
    </Panel>

    <Panel title="Test-set evaluation" eyebrow="RANDOM FOREST · HELD-OUT TEST DATA" icon={<Gauge size={17}/>}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {metrics.map(([name,value,note]) => <div key={name} className="rounded-xl border border-white/[.07] bg-[#121C27] p-4">
          <p className="text-[10px] text-[#8999a1]">{name}</p>
          <p className="mt-2 text-2xl font-semibold">{value}</p>
          <p className="mt-1 text-[10px] text-[#8999a1]">{note}</p>
        </div>)}
      </div>
      <div className="mt-5">
        <h3 className="text-sm font-semibold">Confusion matrix</h3>
        <p className="mt-1 text-xs text-[#8999a1]">Test set · 100,117 transactions · threshold 0.41</p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[440px] text-center text-xs">
            <tbody>
              {matrix.map((row,i) => <tr key={i}>
                {row.map((cell,j) => <td key={j} className={`border border-white/10 p-4 ${i===0||j===0?"bg-[#1D2C38] font-semibold text-[#9FB0C0]":i===1&&j===1?"bg-[#7CE0B8]/10 text-[#7CE0B8]":"bg-[#F28B82]/10 text-[#F28B82]"}`}>{cell}</td>)}
              </tr>)}
            </tbody>
          </table>
        </div>
        <div className="mt-3 grid gap-2 text-[11px] text-[#9aaab0] sm:grid-cols-2">
          <p>TN: 98,970 legitimate transactions correctly classified.</p>
          <p>FP: 67 legitimate transactions incorrectly flagged.</p>
          <p>FN: 237 fraud transactions missed by the classifier.</p>
          <p>TP: 843 fraud transactions correctly flagged.</p>
        </div>
      </div>
    </Panel>

    <Panel title="Threshold selection" eyebrow="DECISION POLICY" icon={<SlidersHorizontal size={17}/>}>
      <div className="rounded-xl border border-[#7CE0B8]/20 bg-[#7CE0B8]/[.06] p-4">
        <p className="text-2xl font-semibold text-[#7CE0B8]">0.41</p>
        <p className="mt-1 text-xs text-[#a8b8b0]">Default validation-selected decision threshold</p>
      </div>
      <p className="mt-3 text-xs leading-6 text-[#9aaab0]">
        The threshold was selected on validation data to maximize precision subject to a minimum recall target of 0.80. At this threshold, validation precision was approximately 90.76% and validation recall was 80%. The held-out test recall was lower at approximately 78.06%.
      </p>
      <p className="mt-2 text-xs leading-5 text-[#8999a1]">
        Changing the threshold in the simulator changes the classification decision boundary, not the model's underlying probability score.
      </p>
    </Panel>

    <Panel title="Limitations and responsible use" eyebrow="READ BEFORE INTERPRETING RESULTS" icon={<AlertCircle size={17}/>}>
      <ul className="space-y-3 text-xs leading-6 text-[#9aaab0]">
        <li>• BankSim is synthetic data. Performance on this dataset does not establish real-world bank deployment performance.</li>
        <li>• Accuracy alone is not sufficient for imbalanced fraud detection. Precision, recall, F1 and Average Precision provide additional context.</li>
        <li>• The test set contains false negatives. A low score does not guarantee that a transaction is legitimate.</li>
        <li>• The contextual signals shown in the simulator are heuristic checks, not SHAP explanations or feature attributions from the Random Forest.</li>
        <li>• The application is a decision-support prototype, not an autonomous system for confirming fraud or blocking real financial transactions.</li>
        <li>• Model performance may change when transaction patterns, customer behavior or data distributions change.</li>
      </ul>
    </Panel>

    <div className="flex justify-end">
      <button onClick={onBack} className="rounded-xl bg-[#7CE0B8] px-5 py-3 text-sm font-semibold text-[#17241f] hover:bg-[#A3C5FA]">
        Return to Fraud Simulator
      </button>
    </div>
  </div>;
}
function Panel({title,eyebrow,icon,extra,children}) { return <section className="rounded-2xl border border-white/[.075] bg-[#17242e] p-4 shadow-[0_12px_35px_rgba(0,0,0,.12)] sm:p-5"><div className="mb-4 flex items-center justify-between gap-3"><div className="flex items-center gap-2.5"><span className="text-[#7CE0B8]">{icon}</span><div><p className="text-[9px] font-medium tracking-[.18em] text-[#7f9098]">{eyebrow}</p><h2 className="mt-0.5 text-sm font-semibold text-[#E6EDF3]">{title}</h2></div></div>{extra}</div>{children}</section>; }
function Field({label,children}) { return <label className="block min-w-0"><span className="mb-1.5 block text-[10px] text-[#91a19a]">{label}</span>{children}</label>; }
function MiniStat({label,value,note,icon}) { return <div className="flex items-start gap-3 rounded-xl border border-white/[.06] bg-[#17242e] p-4"><span className="rounded-lg bg-[#7CE0B8]/10 p-2 text-[#7CE0B8]">{icon}</span><div><p className="text-[10px] text-[#85959c]">{label}</p><p className="mt-1 text-xl font-semibold">{value}</p><p className="mt-1 text-[10px] text-[#7f9098]">{note}</p></div></div>; }
export default App;







