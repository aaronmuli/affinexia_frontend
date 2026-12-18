"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, Eye, Box, Tag, RotateCcw, RefreshCw, Sparkles } from "lucide-react";

interface HBond {
  residue: string;
  receptor_atom: string;
  ligand_atom: string;
  distance: number;
}

interface DockingViewerProps {
  receptorData: string;            // Receptor PDB string from Cloudflare R2
  posesPdbqt?: string;             // Multi-model output_poses.pdbqt string
  ligandPosePdbqt?: string;        // Optional single-mode fallback
  selectedMode?: number;           // 1-indexed Vina mode (defaults to 1)
  hydrogenBonds: HBond[];          // Active mode's H-bonds
  pocketResidues: string[];        // e.g. ["GLY143 (A)", "GLU166 (A)"]
  gridBoxCenter?: number[];        // [center_x, center_y, center_z]
  gridBoxSize?: number[];          // [size_x, size_y, size_z]
}

function extractModePdbqt(multiModelText: string, modeNumber: number): string {
  const trimmed = multiModelText.trim();
  if (!trimmed) return "";

  const modelRegex = /MODEL\s+(\d+)([\s\S]*?)ENDMDL/g;
  const models = new Map<number, string>();
  let match: RegExpExecArray | null;

  while ((match = modelRegex.exec(trimmed)) !== null) {
    models.set(parseInt(match[1], 10), match[2].trim());
  }

  if (models.size === 0) return trimmed;
  return models.get(modeNumber) ?? models.get(1) ?? Array.from(models.values())[0];
}

export default function DockingViewer({
  receptorData,
  posesPdbqt,
  ligandPosePdbqt,
  selectedMode = 1,
  hydrogenBonds,
  pocketResidues,
  gridBoxCenter,
  gridBoxSize,
}: DockingViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<any>(null);

  const isRotatingRef = useRef<boolean>(true);
  const isHoveredRef = useRef<boolean>(false);
  const resumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const animFrameRef = useRef<number | null>(null);

  const [autoRotateEnabled, setAutoRotateEnabled] = useState(true);
  const [showSurface, setShowSurface] = useState(false);
  const [showLabels, setShowLabels] = useState(true);
  const [showGridBox, setShowGridBox] = useState(false);
  const [showHbonds, setShowHbonds] = useState(true);

  const activePosePdbqt = useMemo(() => {
    if (posesPdbqt) {
      return extractModePdbqt(posesPdbqt, selectedMode);
    }
    return ligandPosePdbqt ?? "";
  }, [posesPdbqt, ligandPosePdbqt, selectedMode]);

  useEffect(() => {
    isRotatingRef.current = autoRotateEnabled && !isHoveredRef.current;
  }, [autoRotateEnabled]);

  function handleMouseEnter() {
    isHoveredRef.current = true;
    isRotatingRef.current = false;
    if (resumeTimerRef.current) {
      clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = null;
    }
  }

  function handleMouseLeave() {
    isHoveredRef.current = false;
    if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
    resumeTimerRef.current = setTimeout(() => {
      if (!isHoveredRef.current && autoRotateEnabled) {
        isRotatingRef.current = true;
      }
    }, 5000);
  }

  // Parse residue numbers & chains from strings like "GLU166 (A)"
  const parseResidues = (resStrings: string[]) => {
    return resStrings
      .map((str) => {
        const match = str.match(/^[A-Z0-9]+?(\d+)\s*\(([A-Za-z0-9])\)/);
        if (match) {
          return { resi: parseInt(match[1], 10), chain: match[2], label: str };
        }
        const numMatch = str.match(/(\d+)/);
        return numMatch ? { resi: parseInt(numMatch[1], 10), chain: undefined, label: str } : null;
      })
      .filter(Boolean) as { resi: number; chain?: string; label: string }[];
  };

  useEffect(() => {
    let isMounted = true;

    async function renderScene() {
      if (!containerRef.current || !receptorData || !activePosePdbqt) return;

      const $3Dmol = await import("3dmol");
      if (!isMounted || !containerRef.current) return;

      containerRef.current.innerHTML = "";
      const viewer = $3Dmol.createViewer(containerRef.current, {
        backgroundColor: "#090d16",
        antialias: true,
      });
      viewerRef.current = viewer;

      // 1. Receptor Model (Model 0)
      viewer.addModel(receptorData, "pdb");
      viewer.setStyle({ model: 0 }, { cartoon: { color: "#45648f", opacity: 0.82 } });

      // Cofactors / metals
      viewer.setStyle(
        { model: 0, hetflag: true },
        {
          stick: { colorscheme: "orangeCarbon", radius: 0.22 },
          sphere: { colorscheme: "orangeCarbon", radius: 0.45 },
        }
      );

      // 2. Pocket Residues
      const parsedPocket = parseResidues(pocketResidues);
      const uniqueResiNums = Array.from(new Set(parsedPocket.map((r) => r.resi)));

      if (uniqueResiNums.length > 0) {
        viewer.addStyle(
          { model: 0, resi: uniqueResiNums },
          { stick: { colorscheme: "grayCarbon", radius: 0.14 } }
        );
      }

      // 3. Optional Binding-Pocket Surface
      if (showSurface && uniqueResiNums.length > 0) {
        viewer.addSurface(
          $3Dmol.SurfaceType.VDW,
          { opacity: 0.5, color: "#4523bd" },
          { model: 0, resi: uniqueResiNums }
        );
      }

      // 4. Docked Ligand Pose (Model 1)
      viewer.addModel(activePosePdbqt, "pdbqt");
      viewer.setStyle({ model: 1 }, { stick: { colorscheme: "cyanCarbon", radius: 0.28 } });

      // 5. H-Bond Labels & Dashed Connectors
      if (hydrogenBonds.length > 0) {
        const ligandAtoms = viewer.selectedAtoms({ model: 1 }) ?? [];
        const hbondResidues = parseResidues(
          Array.from(new Set(hydrogenBonds.map((hb) => hb.residue)))
        );

        if (showLabels) {
          hbondResidues.forEach((res) => {
            const sel: any = { model: 0, resi: res.resi, atom: "CA" };
            if (res.chain) sel.chain = res.chain;

            const atoms = viewer.selectedAtoms(sel);
            if (atoms && atoms.length > 0) {
              viewer.addLabel(res.label, {
                position: { x: atoms[0].x as number, y: atoms[0].y as number, z: atoms[0].z as number },
                backgroundColor: "rgba(15, 23, 42, 0.85)",
                borderColor: "#06b6d4",
                borderThickness: 1,
                fontColor: "#e2e8f0",
                fontSize: 11,
                inFront: true,
              });
            }
          });
        }

        if (showHbonds && ligandAtoms.length > 0) {
          hydrogenBonds.forEach((hb) => {
            const parsed = parseResidues([hb.residue])[0];
            if (!parsed) return;

            const recSel: any = { model: 0, resi: parsed.resi };
            if (parsed.chain) recSel.chain = parsed.chain;
            if (hb.receptor_atom && hb.receptor_atom !== "-") {
              recSel.atom = hb.receptor_atom;
            }

            const recAtoms = viewer.selectedAtoms(recSel);
            if (!recAtoms || recAtoms.length === 0) return;

            const recAtom = recAtoms[0];
            const ligAtom =
              ligandAtoms.find((a: any) =>
                hb.ligand_atom && hb.ligand_atom !== "-"
                  ? String(a.elem || a.atom || "").toUpperCase().startsWith(hb.ligand_atom[0].toUpperCase())
                  : true
              ) ?? ligandAtoms[0];

            const hasCoords = (
              atom: any
            ): atom is { x: number; y: number; z: number } =>
              typeof atom?.x === "number" &&
              typeof atom?.y === "number" &&
              typeof atom?.z === "number";

            if (!hasCoords(recAtom) || !hasCoords(ligAtom)) return;

            viewer.addCylinder({
              start: { x: recAtom.x, y: recAtom.y, z: recAtom.z },
              end: { x: ligAtom.x, y: ligAtom.y, z: ligAtom.z },
              radius: 0.06,
              dashed: true,
              color: "#22d3ee",
            });
          });
        }
      }

      // 6. Optional Grid Box
      if (showGridBox && gridBoxCenter && gridBoxSize && gridBoxCenter.length === 3) {
        viewer.addBox({
          center: { x: gridBoxCenter[0], y: gridBoxCenter[1], z: gridBoxCenter[2] },
          dimensions: { w: gridBoxSize[0], h: gridBoxSize[1], d: gridBoxSize[2] },
          color: "#22d3ee",
          wireframe: true,
        });
      }

      viewer.zoomTo({ model: 1 }, 200);
      viewer.render();

      const animateRotation = () => {
        if (!isMounted) return;
        if (isRotatingRef.current && viewerRef.current) {
          viewerRef.current.rotate(0.12, "y");
          viewerRef.current.rotate(0.06, "x");
          viewerRef.current.rotate(0.04, "z");
          viewerRef.current.render();
        }
        animFrameRef.current = requestAnimationFrame(animateRotation);
      };
      animFrameRef.current = requestAnimationFrame(animateRotation);
    }

    void renderScene();

    return () => {
      isMounted = false;
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
      if (viewerRef.current) {
        viewerRef.current.clear();
        viewerRef.current = null;
      }
    };
  }, [
    receptorData,
    activePosePdbqt,
    hydrogenBonds,
    pocketResidues,
    gridBoxCenter,
    gridBoxSize,
    showSurface,
    showLabels,
    showGridBox,
    showHbonds,
  ]);

  function handleResetCamera() {
    if (viewerRef.current) {
      viewerRef.current.zoomTo({ model: 1 }, 500);
      viewerRef.current.render();
    }
  }

  function handleDownloadPng() {
    if (!viewerRef.current) return;
    const pngDataUri = viewerRef.current.pngURI();
    const link = document.createElement("a");
    link.href = pngDataUri;
    link.download = `affinexia_mode_${selectedMode}_pose.png`;
    link.click();
  }

  const hasStructures = Boolean(receptorData && activePosePdbqt);

  return (
    <div
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className="relative w-full h-[560px] rounded-xl overflow-hidden border border-slate-800 bg-[#090d16] shadow-2xl"
    >
      {/* Top-Right Interactive Toolbar */}
      <div className="absolute top-3 right-3 z-10 flex flex-wrap items-center gap-1.5 bg-slate-900/90 backdrop-blur-md p-1.5 rounded-lg border border-slate-700/80 shadow-lg">
        <button
          type="button"
          onClick={() => setShowLabels((prev) => !prev)}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition ${
            showLabels
              ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40"
              : "text-slate-400 hover:text-slate-200"
          }`}
          title="Toggle H-Bond Residue Labels"
        >
          <Tag className="w-3.5 h-3.5" /> Labels
        </button>

        <button
          type="button"
          onClick={() => setShowHbonds((prev) => !prev)}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition ${
            showHbonds
              ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40"
              : "text-slate-400 hover:text-slate-200"
          }`}
          title="Toggle H-Bond Connectors"
        >
          <Sparkles className="w-3.5 h-3.5" /> H-Bonds
        </button>

        <button
          type="button"
          onClick={() => setShowSurface((prev) => !prev)}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition ${
            showSurface
              ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40"
              : "text-slate-400 hover:text-slate-200"
          }`}
          title="Toggle Binding Pocket Surface"
        >
          <Eye className="w-3.5 h-3.5" /> Surface
        </button>

        <button
          type="button"
          onClick={() => setShowGridBox((prev) => !prev)}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition ${
            showGridBox
              ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40"
              : "text-slate-400 hover:text-slate-200"
          }`}
          title="Toggle Docking Search Box"
        >
          <Box className="w-3.5 h-3.5" /> Grid Box
        </button>

        <button
          type="button"
          onClick={() => setAutoRotateEnabled((prev) => !prev)}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition ${
            autoRotateEnabled
              ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40"
              : "text-slate-400 hover:text-slate-200"
          }`}
          title="Toggle Auto-Rotation"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${autoRotateEnabled ? "animate-spin" : ""}`}
            style={{ animationDuration: "8s" }}
          />
          Spin
        </button>

        <div className="w-px h-4 bg-slate-700 mx-0.5" />

        <button
          type="button"
          onClick={handleResetCamera}
          className="p-1.5 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition"
          title="Center on Ligand"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={handleDownloadPng}
          className="flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition"
          title="Export High-Res PNG"
        >
          <Camera className="w-3.5 h-3.5" /> PNG
        </button>
      </div>

      {/* 3Dmol WebGL Canvas or Empty State */}
      {hasStructures ? (
        <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center text-center px-6 text-slate-400 text-sm gap-2">
          <div className="font-medium text-slate-200">3D Structures Not Loaded Yet</div>
          <p className="max-w-md text-xs text-slate-400">
            Waiting for the receptor PDB and multi-model pose PDBQT files from Cloudflare R2 to render Mode{" "}
            {selectedMode}.
          </p>
        </div>
      )}

      {/* Bottom Color Legend */}
      <div className="absolute bottom-3 left-3 z-10 flex items-center gap-3 bg-slate-900/90 backdrop-blur-md px-3 py-1.5 rounded-lg text-xs text-slate-300 border border-slate-800">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 inline-block" /> Docked Ligand (Mode{" "}
          {selectedMode})
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-orange-400 inline-block" /> Cofactors / Metals
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-slate-400 inline-block" /> Pocket Sidechains
        </span>
      </div>
    </div>
  );
}