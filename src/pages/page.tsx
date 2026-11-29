"use client";

import React, { useState, useEffect } from "react";
import DockingViewer from "../components/DockingViewer";
import { Play, Loader2, CheckCircle2, AlertCircle, Download, Layers, GraphStar } from "lucide-react";
import data from "../dummy/response.json";

const API_BASE = "http://localhost:8000"; // Update to your FastAPI prefix if mounted under /api/sequence

export default function AffinexiaDashboard() {
  const [protein, setProtein] = useState("Human MMP-3");
  const [ligand, setLigand] = useState("lopinavir");
  const [jobId, setJobId] = useState<string | null>(null);
  const [jobData, setJobData] = useState<any>(null);
  const [selectedModeIdx, setSelectedModeIdx] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [receptor_data, setReceptorData] = useState<string>("");

const openLocalFile = async () => {
    try {
      // Opens the native OS file picker
      const [fileHandle] = await (window as any).showOpenFilePicker({
        types: [{ description: 'PDBQT Files', accept: { 'text/plain': ['.pdbqt'] } }],
      });
      
      const file = await fileHandle.getFile();
      const content: string = await file.text();
      setReceptorData(content);
    } catch (err) {
      console.error('File selection canceled or failed:', err);
    }
  };

  // Submit new docking job
  async function handleSubmit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setJobData(null);
    setSelectedModeIdx(0);
    
    try {
        setJobData(data);
        setJobId(data.job_id);

        openLocalFile();
    }
    catch (err) {
        console.error("Failed to submit job:", err);
    }

    // try {
    //   const res = await fetch(`${API_BASE}/`, {
    //     method: "POST",
    //     headers: { "Content-Type": "application/json" },
    //     body: JSON.stringify({ protein, ligand }),
    //   });
    //   const data = await res.json();
    //   setJobId(data.job_id);
    // } catch (err) {
    //   console.error("Failed to submit job:", err);
    // } finally {
    //   setSubmitting(false);
    // }
  }

  // Poll job status every 2.5 seconds while queued or running
//   useEffect(() => {
//     if (!jobId) return;

//     const interval = setInterval(async () => {
//       try {
//         const res = await fetch(`${API_BASE}/${jobId}`);
//         const data = await res.json();
//         setJobData(data);

//         if (data.status === "completed" || data.status === "failed") {
//           clearInterval(interval);
//         }
//       } catch (err) {
//         console.error("Polling error:", err);
//       }
//     }, 2500);

//     return () => clearInterval(interval);
//   }, [jobId]);

  const result = jobData?.result;
  const modes = result?.docking_result?.modes || [];
  const activeMode = modes[selectedModeIdx];

  function downloadJsonReport() {
    if (!result) return;
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `affinexia_${result.pdb_id}_${result.ligand}.json`;
    a.click();
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <header className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-cyan-400">AFFINEXIA</h1>
            <p className="text-sm text-slate-400">Automated Structure Based Drug Discovery & Target Profiling</p>
          </div>
          {result && (
            <button
              onClick={downloadJsonReport}
              className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-sm px-4 py-2 rounded-lg border border-slate-700"
            >
              <Download className="w-4 h-4" /> Export Report (JSON)
            </button>
          )}
        </header>

        {/* Input Form */}
        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-900 p-4 rounded-xl border border-slate-800">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Target Protein (Name or PDB ID)</label>
            <input
              type="text"
              value={protein}
              onChange={(e) => setProtein(e.target.value)}
              placeholder="e.g., Human MMP-3 or 9NWB"
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-cyan-500"
              required
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Ligand (Drug Name or SMILES)</label>
            <input
              type="text"
              value={ligand}
              onChange={(e) => setLigand(e.target.value)}
              placeholder="e.g., lopinavir or Aspirin"
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-cyan-500"
              required
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={submitting || jobData?.status === "running" || jobData?.status === "queued"}
              className="w-full flex items-center justify-center gap-2 bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-700 text-slate-950 font-semibold py-2 px-4 rounded-lg transition"
            >
              {jobData?.status === "running" || jobData?.status === "queued" ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Running Simulation...</>
              ) : (
                <><Play className="w-4 h-4" /> Run Docking Pipeline</>
              )}
            </button>
          </div>
        </form>

        {/* Live Progress & Status Stream */}
        {jobData && jobData.status !== "completed" && (
          <div className="bg-slate-900 p-5 rounded-xl border border-slate-800 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2 font-medium text-cyan-400">
                {jobData.status === "failed" ? (
                  <AlertCircle className="w-4 h-4 text-red-400" />
                ) : (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}
                {jobData.step}
              </span>
              <span className="text-slate-400">{jobData.progress}%</span>
            </div>
            <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
              <div
                className="bg-cyan-500 h-full transition-all duration-500"
                style={{ width: `${jobData.progress}%` }}
              />
            </div>
            <div className="bg-slate-950 p-3 rounded-lg text-xs font-mono text-slate-400 max-h-36 overflow-y-auto space-y-1">
              {jobData.logs?.map((log: string, idx: number) => (
                <div key={idx}>{log}</div>
              ))}
            </div>
            {jobData.error && <p className="text-sm text-red-400">{jobData.error}</p>}
          </div>
        )}

        {/* Completed Results Workspace */}
        {result && activeMode && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left 2 Columns: 3D Molecular Viewport */}
            <div className="lg:col-span-2 space-y-4">
              <div className="bg-slate-900 p-4 rounded-xl border border-slate-800 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                    <h2 className="font-semibold text-lg">
                      {result.protein} ({result.pdb_id}) × {result.ligand}
                    </h2>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">{result.selection_reason}</p>
                </div>
                <div className="text-right">
                  <div className="text-xs text-slate-400">Best Affinity</div>
                  <div className="text-2xl font-bold text-emerald-400">
                    {result.docking_result.docking_score} kcal/mol
                  </div>
                </div>
              </div>

              <DockingViewer
                receptorData={receptor_data}
                ligandPosePdbqt={activeMode.pose_pdbqt}
                hydrogenBonds={activeMode.interactions.hydrogen_bonds}
                pocketResidues={activeMode.interactions.pocket_contacts.map((c: any) => c.residue)}
              />
            </div>

            {/* Right Column: Ranked Modes & Interaction Tables */}
            <div className="space-y-4">
              {/* Pose Selector */}
              <div className="bg-slate-900 p-4 rounded-xl border border-slate-800">
                <h3 className="text-sm font-semibold flex items-center gap-2 mb-3">
                  <Layers className="w-4 h-4 text-cyan-400" /> Ranked Binding Modes ({modes.length})
                </h3>
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {modes.map((m: any, idx: number) => (
                    <button
                      key={m.mode}
                      onClick={() => setSelectedModeIdx(idx)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs border transition ${
                        selectedModeIdx === idx
                          ? "bg-cyan-500/10 border-cyan-500 text-cyan-300"
                          : "bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700"
                      }`}
                    >
                      <span>Mode {m.mode} (RMSD: {m.rmsd_lb} Å)</span>
                      <span className="font-bold">{m.affinity_kcal_mol} kcal/mol</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Hydrogen Bonds & Metal Coordination */}
              <div className="bg-slate-900 p-4 rounded-xl border border-slate-800 space-y-3">
                <h3 className="text-sm font-semibold flex items-center gap-2 mb-3">
                    <GraphStar className="w-4 h-4 text-cyan-400" /> Key Active Site Interactions (Mode {activeMode.mode})
                </h3>

                {activeMode.interactions.metal_coordination?.length > 0 && (
                  <div>
                    <div className="text-xs font-medium text-amber-400 mb-1">Metal Coordination</div>
                    <div className="max-h-48 overflow-y-auto overflow-x-auto rounded-lg border border-slate-800 bg-slate-950">
                        <table className="w-full text-left text-xs text-slate-300">
                            <thead className="sticky top-0 border-b border-slate-800 bg-slate-900 text-[11px] uppercase text-slate-400">
                            <tr>
                                <th className="px-3 py-2 font-small">residue</th>
                                <th className="px-3 py-2 font-small">receptor_atom - ligand_atom</th>
                                <th className="px-3 py-2 text-right font-small">distance</th>
                            </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800/70">
                            {activeMode.interactions.metal_coordination.map((mc: any, i: number) => (
                                <tr key={i} className="hover:bg-slate-900/50 transition-colors">
                                <td className="px-3 py-2 font-small text-slate-200">{mc.residue}</td>
                                <td className="px-3 py-2 font-mono text-slate-300">
                                    {mc.receptor_atom} - {mc.ligand_atom}
                                </td>
                                <td className="px-3 py-2 text-right font-small text-amber-300">
                                    {mc.distance} Å
                                </td>
                                </tr>
                            ))}
                            </tbody>
                        </table>
                        </div>
                  </div>
                )}
                <div className="text-xs font-medium text-cyan-400 mb-1">Hydrogen Bonds</div>
                <div className="max-h-80 overflow-y-auto overflow-x-auto rounded-lg border border-slate-800 bg-slate-950">
                <table className="w-full text-left text-xs text-slate-300">
                    <thead className="sticky top-0 border-b border-slate-800 bg-slate-900 text-[11px] uppercase text-slate-400">
                    <tr>
                        <th className="px-3 py-2 font-small">residue</th>
                        <th className="px-3 py-2 font-small">receptor_atom - ligand_atom</th>
                        <th className="px-3 py-2 text-right font-small">distance</th>
                    </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                    {activeMode.interactions.hydrogen_bonds.map((hb: any, i: number) => (
                        <tr key={i} className="hover:bg-slate-900/50 transition-colors">
                        <td className="px-3 py-2 font-small text-slate-200">{hb.residue}</td>
                        <td className="px-3 py-2 font-mono text-slate-300">
                            {hb.receptor_atom} - {hb.ligand_atom}
                        </td>
                        <td className="px-3 py-2 text-right font-small text-cyan-300">
                            {hb.distance} Å
                        </td>
                        </tr>
                    ))}
                    </tbody>
                </table>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
