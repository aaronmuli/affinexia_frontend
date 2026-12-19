"use client";

import { UserButton } from '@clerk/react';
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useState, useEffect, useRef, useCallback, type FormEvent } from "react";
import DockingViewer from "../components/DockingViewer";
import {
  Play,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Download,
  Layers,
  Sparkles,
  FileText,
} from "lucide-react";

const API_BASE = import.meta.env.VITE_API_BASE ?? "";

interface PocketContact {
  residue: string;
  min_distance: number;
}

interface StructuredBond {
  residue: string;
  receptor_atom: string;
  ligand_atom: string;
  distance: number;
}

interface DockingMode {
  mode: number;
  affinity_kcal_mol: number;
  rmsd_lb: number;
  rmsd_ub: number;
  interactions?: {
    hydrogen_bonds?: StructuredBond[] | string[];
    metal_coordination?: StructuredBond[] | string[];
    pocket_contacts?: PocketContact[];
  };
  hydrogen_bonds?: StructuredBond[] | string[];
  metal_coordination?: StructuredBond[] | string[];
  pocket_contacts?: PocketContact[];
}

interface DockingResult {
  run_id: string;
  docking_score: number;
  grid_box_center: [number, number, number];
  grid_box_size: [number, number, number];
  pose_file: string;
  log_file?: string;
  total_modes: number;
  top_pose_interactions?: {
    hydrogen_bonds?: StructuredBond[];
    metal_coordination?: StructuredBond[];
    pocket_contacts?: PocketContact[];
  };
  modes: DockingMode[];
  report?: string;
  time_taken?: string;
}

interface PipelineResult {
  protein: string;
  selection_reason: string;
  confidence: string;
  pdb_id: string;
  protein_file_path?: string;
  receptor_pdbqt?: string;
  ligand: string;
  validated_ligand_smiles?: string;
  ligand_pdbqt?: string;
  docking_result: DockingResult;
}

interface JobResponse {
  job_id: string;
  protein: string;
  ligand: string;
  status: "queued" | "running" | "completed" | "failed";
  step: string;
  progress: number;
  logs?: string[];
  result?: PipelineResult;
  error?: string | null;
}

function normalizeBonds(raw?: StructuredBond[] | string[]): StructuredBond[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => {
    if (typeof item !== "string") return item;
    // Matches e.g. "LEU141 (A) O-O (2.92A)"
    const match = item.match(/^(.+?)\s+([A-Za-z0-9]+)-([A-Za-z0-9]+)\s+\(([0-9.]+)A?\)$/);
    if (match) {
      return {
        residue: match[1].trim(),
        receptor_atom: match[2],
        ligand_atom: match[3],
        distance: Number(match[4]),
      };
    }
    return {
      residue: item,
      receptor_atom: "-",
      ligand_atom: "-",
      distance: 0,
    };
  });
}

export default function AffinexiaDashboard() {
  const [protein, setProtein] = useState("");
  const [ligand, setLigand] = useState("");
  const [jobId, setJobId] = useState<string | null>(null);
  const [jobData, setJobData] = useState<JobResponse | null>(null);
  const [selectedModeIdx, setSelectedModeIdx] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Downloaded Cloudflare R2 structure payloads
  const [receptorData, setReceptorData] = useState<string>("");
  const [posesPdbqt, setPosesPdbqt] = useState<string>("");
  const [assetsLoading, setAssetsLoading] = useState(false);
  const [assetsError, setAssetsError] = useState<string | null>(null);

  const fetchedRunKeyRef = useRef<string | null>(null);

  const fetchStructureAssets = useCallback(async (resPayload: PipelineResult, job_id: string | null) => {
    const receptorUrl = resPayload.protein_file_path || resPayload.receptor_pdbqt;
    const poseUrl = resPayload.docking_result?.pose_file;
    const runKey = `${resPayload.docking_result?.run_id ?? ""}:${receptorUrl ?? ""}:${poseUrl ?? ""}`;

    if (fetchedRunKeyRef.current === runKey) return;
    fetchedRunKeyRef.current = runKey;

    setAssetsLoading(true);
    setAssetsError(null);

    try {
      const [receptorText, poseText] = await Promise.all([
        receptorUrl
          ? fetch(`${API_BASE}/${job_id}/assets/receptor`).then((r) => {
              if (!r.ok) throw new Error(`Receptor download failed (${r.status})`);
              return r.text();
            })
          : Promise.resolve(""),
        poseUrl
          ? fetch(`${API_BASE}/${job_id}/assets/poses`).then((r) => {
              if (!r.ok) throw new Error(`Pose download failed (${r.status})`);
              return r.text();
            })
          : Promise.resolve(""),
      ]);

      setReceptorData(receptorText);
      setPosesPdbqt(poseText);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to download structure files from storage";
      setAssetsError(message);
      fetchedRunKeyRef.current = null;
    } finally {
      setAssetsLoading(false);
    }
  }, []);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError(null);
    setJobData(null);
    setSelectedModeIdx(0);
    setReceptorData("");
    setPosesPdbqt("");
    setAssetsError(null);
    fetchedRunKeyRef.current = null;

    try {
      const res = await fetch(`${API_BASE}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ protein, ligand }),
      });
      if (!res.ok) throw new Error(`Job submission failed (${res.status})`);
      const data: JobResponse = await res.json();
      setJobId(data.job_id);
      setJobData(data);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Failed to submit job");
    } finally {
      setSubmitting(false);
    }
  }

  useEffect(() => {
    if (!jobId) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    async function poll() {
      try {
        const res = await fetch(`${API_BASE}/${jobId}`);
        if (!res.ok) throw new Error(`Polling failed (${res.status})`);
        const data: JobResponse = await res.json();
        if (cancelled) return;

        setJobData(data);

        if (data.status === "completed") {
          if (data.result) {
            void fetchStructureAssets(data.result, jobId);
          }
          return;
        }

        if (data.status === "failed") {
          return;
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Polling error:", err);
        }
      }

      if (!cancelled) {
        timer = setTimeout(poll, 2500);
      }
    }

    void poll();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [jobId, fetchStructureAssets]);

  const result = jobData?.result;
  const docking = result?.docking_result;
  const modes = docking?.modes ?? [];
  const activeMode = modes[selectedModeIdx];

  const activeHydrogenBonds = normalizeBonds(
    activeMode?.interactions?.hydrogen_bonds ?? activeMode?.hydrogen_bonds
  );
  const activeMetalCoordination = normalizeBonds(
    activeMode?.interactions?.metal_coordination ?? activeMode?.metal_coordination
  );
  const activePocketContacts =
    activeMode?.interactions?.pocket_contacts ??
    activeMode?.pocket_contacts ??
    docking?.top_pose_interactions?.pocket_contacts ??
    [];

  function downloadJsonReport() {
    if (!result) return;
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `affinexia_${result.pdb_id}_${result.ligand}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const isBusy = submitting || jobData?.status === "running" || jobData?.status === "queued";

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <header className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className='flex justify-between'>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-cyan">AFFINEXIA</h1>
              <p className="text-sm text-slate-400">
                Automated Structure Based Drug Discovery &amp; Target Profiling
              </p>
            </div>
            <UserButton />
          </div>
          <div className="flex items-center gap-2">
            {docking?.pose_file && (
              <a
                href={docking.pose_file}
                download
                className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-sm px-3.5 py-2 rounded-lg border border-slate-700"
              >
                <Download className="w-4 h-4" /> Poses (.pdbqt)
              </a>
            )}
            {result && (
              <button
                onClick={downloadJsonReport}
                className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-sm px-4 py-2 rounded-lg border border-slate-700"
              >
                <Download className="w-4 h-4" /> Export Report (JSON)
              </button>
            )}
          </div>
        </header>

        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-900 p-4 rounded-xl border border-slate-800"
        >
          <div>
            <label className="block text-xs text-slate-400 mb-1">Target Protein (Name or PDB ID)</label>
            <input
              type="text"
              value={protein}
              onChange={(e) => setProtein(e.target.value)}
              placeholder="e.g., 6lu7 or Human MMP-3"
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
              placeholder="e.g., Aspirin or lopinavir"
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-cyan-500"
              required
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={isBusy}
              className="w-full flex items-center justify-center gap-2 bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-700 text-slate-950 font-semibold py-2 px-4 rounded-lg transition"
            >
              {isBusy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Running Simulation...
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" /> Run Docking Pipeline
                </>
              )}
            </button>
          </div>
        </form>

        {submitError && (
          <div className="bg-red-950/50 border border-red-800 text-red-300 text-sm p-4 rounded-xl">
            {submitError}
          </div>
        )}

        {jobData && jobData.status !== "completed" && (
          <div className="text-left bg-slate-900 p-5 rounded-xl border border-slate-800 space-y-3">
            <div className="flex items-start justify-between text-sm">
              <span className="flex items-start gap-2 font-medium text-emerald-400">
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
              {jobData.logs?.map((log, idx) => (
                <div key={idx}>{log}</div>
              ))}
            </div>
            {jobData.error && <p className="text-sm text-red-400">{jobData.error}</p>}
          </div>
        )}

        {result && docking && activeMode && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-4">
                <div className="text-left bg-slate-900 p-4 rounded-xl border border-slate-800 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                      <h2 className="font-semibold text-lg text-emerald-400">
                        {result.protein} ({result.pdb_id}) × {result.ligand}
                      </h2>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">{result.selection_reason}</p>
                  </div>
                  <div className="text-left">
                    <div className="text-xs text-slate-400">Best Affinity</div>
                    <div className="text-2xl font-bold text-emerald-400">
                      {docking.docking_score} kcal/mol
                    </div>
                  </div>
                </div>

                {assetsLoading && (
                  <div className="flex items-center gap-2 text-xs text-cyan-300 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Downloading receptor and pose files from Cloudflare storage...
                  </div>
                )}

                {assetsError && (
                  <div className="flex items-center justify-between gap-3 text-xs text-amber-300 bg-amber-950/40 border border-amber-800 rounded-lg px-3 py-2">
                    <span>{assetsError} (likely R2 bucket CORS if fetched directly in browser)</span>
                    <button
                      type="button"
                      onClick={() => void fetchStructureAssets(result, jobId)}
                      className="underline font-medium shrink-0"
                    >
                      Retry
                    </button>
                  </div>
                )}

                <DockingViewer
                  receptorData={receptorData}
                  posesPdbqt={posesPdbqt}
                  selectedMode={activeMode.mode}
                  gridBoxCenter={docking.grid_box_center}
                  gridBoxSize={docking.grid_box_size}
                  hydrogenBonds={activeHydrogenBonds}
                  pocketResidues={activePocketContacts.map((c) => c.residue)}
                />
              </div>

              <div className="space-y-4">
                <div className="bg-slate-900 p-4 rounded-xl border border-slate-800">
                  <h3 className="text-sm font-semibold flex items-center gap-2 mb-3">
                    <Layers className="w-4 h-4 text-cyan-400" /> Ranked Binding Modes ({modes.length})
                  </h3>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {modes.map((m, idx) => (
                      <button
                        key={m.mode}
                        onClick={() => setSelectedModeIdx(idx)}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs border transition ${
                          selectedModeIdx === idx
                            ? "bg-cyan-500/10 border-cyan-500 text-cyan-300"
                            : "bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700"
                        }`}
                      >
                        <span>
                          Mode {m.mode} (RMSD: {m.rmsd_lb}–{m.rmsd_ub} Å)
                        </span>
                        <span className="font-bold">{m.affinity_kcal_mol} kcal/mol</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-slate-900 p-4 rounded-xl border border-slate-800 space-y-3">
                  <h3 className="text-sm font-semibold flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-cyan-400" /> Key Active Site Interactions (Mode{" "}
                    {activeMode.mode})
                  </h3>

                  {activeMetalCoordination.length > 0 && (
                    <div>
                      <div className="text-xs font-medium text-amber-400 mb-1">Metal Coordination</div>
                      <div className="max-h-48 overflow-y-auto overflow-x-auto rounded-lg border border-slate-800 bg-slate-950">
                        <table className="w-full text-left text-xs text-slate-300">
                          <thead className="sticky top-0 border-b border-slate-800 bg-slate-900 text-[11px] uppercase text-slate-400">
                            <tr>
                              <th className="px-3 py-2">residue</th>
                              <th className="px-3 py-2">receptor - ligand</th>
                              <th className="px-3 py-2 text-right">distance</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/70">
                            {activeMetalCoordination.map((mc, i) => (
                              <tr key={i} className="hover:bg-slate-900/50">
                                <td className="px-3 py-2 text-slate-200">{mc.residue}</td>
                                <td className="px-3 py-2 font-mono text-slate-300">
                                  {mc.receptor_atom} - {mc.ligand_atom}
                                </td>
                                <td className="px-3 py-2 text-right text-amber-300">{mc.distance} Å</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  <div>
                    <div className="text-xs font-medium text-cyan-400 mb-1">Hydrogen Bonds</div>
                    <div className="max-h-80 overflow-y-auto overflow-x-auto rounded-lg border border-slate-800 bg-slate-950">
                      <table className="w-full text-left text-xs text-slate-300">
                        <thead className="sticky top-0 border-b border-slate-800 bg-slate-900 text-[11px] uppercase text-slate-400">
                          <tr>
                            <th className="px-3 py-2">residue</th>
                            <th className="px-3 py-2">receptor - ligand</th>
                            <th className="px-3 py-2 text-right">distance</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/70">
                          {activeHydrogenBonds.map((hb, i) => (
                            <tr key={i} className="hover:bg-slate-900/50">
                              <td className="px-3 py-2 text-slate-200">{hb.residue}</td>
                              <td className="px-3 py-2 font-mono text-slate-300">
                                {hb.receptor_atom} - {hb.ligand_atom}
                              </td>
                              <td className="px-3 py-2 text-right text-cyan-300">{hb.distance} Å</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {docking.report && (
              <section className="bg-slate-900 p-5 rounded-xl border border-slate-800 space-y-3">
                <h3 className="text-sm font-semibold flex items-start gap-2 text-cyan-400">
                  <FileText className="w-4 h-4" /> Docking Analysis Report
                </h3>
                <div className="text-left bg-slate-950 p-5 rounded-lg border border-slate-800 text-sm text-slate-300 leading-relaxed space-y-3">
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={{
                      h3: ({ children }) => (
                        <h3 className="text-base font-semibold text-cyan-300 mt-5 mb-2 first:mt-0">
                          {children}
                        </h3>
                      ),
                      p: ({ children }) => (
                        <p className="text-slate-300 leading-relaxed my-2">{children}</p>
                      ),
                      ul: ({ children }) => (
                        <ul className="list-disc pl-5 space-y-1.5 my-2 text-slate-300">
                          {children}
                        </ul>
                      ),
                      ol: ({ children }) => (
                        <ol className="list-decimal pl-5 space-y-1.5 my-2 text-slate-300">
                          {children}
                        </ol>
                      ),
                      strong: ({ children }) => (
                        <strong className="font-semibold text-slate-100">{children}</strong>
                      ),
                      code: ({ children }) => (
                        <code className="px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300 text-xs font-mono">
                          {children}
                        </code>
                      ),
                      hr: () => <hr className="border-slate-800 my-4" />,
                    }}
                  >
                    {docking.report}
                  </ReactMarkdown>
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}