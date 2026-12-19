import React from 'react';
import { Link } from 'react-router-dom';
// import { useAuth } from '@clerk/react'; // or '@clerk/clerk-react'

interface FeatureItem {
  title: string;
  description: string;
  metric: string;
}

const FEATURES: FeatureItem[] = [
  {
    title: 'Automated Receptor Prep',
    description:
      'Ingest PDB or mmCIF structures, strip native ligands and waters, add polar hydrogens, and assign PDBQT charges automatically.',
    metric: 'PDB / mmCIF → PDBQT',
  },
  {
    title: 'High-Throughput Vina Engine',
    description:
      'Run AutoDock Vina docking jobs with configurable grid boxes, exhaustiveness tuning, and reproducible random seeds.',
    metric: 'AutoDock Vina 1.2+',
  },
  {
    title: 'Binding Affinity Analytics',
    description:
      'Inspect ranked docking scores, 3D pose outputs, and execution logs in one structured workspace synced to your account.',
    metric: 'kcal/mol Scoring',
  },
];

export const Homepage: React.FC = () => {

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 flex flex-col selection:bg-teal-500/30 selection:text-teal-200">
      {/* Subtle radial glow background */}
      <div
        className="pointer-events-none fixed inset-0 overflow-hidden"
        aria-hidden="true"
      >
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 h-[500px] w-[900px] rounded-full bg-teal-500/10 blur-[120px]" />
      </div>

      {/* Top Navigation */}
      <header className="relative z-10 border-b border-slate-800/80 backdrop-blur-md bg-[#070B14]/70">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-teal-400 to-emerald-600 flex items-center justify-center shadow-lg shadow-teal-500/20">
              <span className="font-bold text-slate-950 text-sm">A</span>
            </div>
            <span className="text-lg font-semibold tracking-tight text-white">
              Affinexia
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-8 text-sm text-slate-400">
            <a href="#features" className="hover:text-white transition-colors">
              Platform
            </a>
            <a href="#workflow" className="hover:text-white transition-colors">
              Workflow
            </a>
            <a href="#preview" className="hover:text-white transition-colors">
              Benchmarks
            </a>
          </nav>

          {/* Exact required Log In / Sign Up links */}
          <div style={{ display: 'flex', gap: '1rem', padding: '2rem' }}>
            <Link
              to="/login"
              className="text-sm font-medium text-slate-300 hover:text-white transition-colors flex items-center"
            >
              Log In
            </Link>
            <Link
              to="/signup"
              className="text-sm font-medium px-4 py-2 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 transition-colors shadow-sm shadow-teal-500/25"
            >
              Sign Up
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="relative z-10 flex-1">
        <section className="max-w-7xl mx-auto px-6 pt-20 pb-16 lg:pt-28 lg:pb-24 grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/10 border border-teal-500/20 text-teal-300 text-xs font-medium">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-400 animate-pulse" />
              Automated Molecular Docking Platform
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-[1.1]">
              From target PDB to{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-300 to-emerald-400">
                validated binding scores
              </span>{' '}
              in minutes.
            </h1>

            <p className="text-base sm:text-lg text-slate-400 max-w-xl leading-relaxed">
              Affinexia streamlines protein preparation, SMILES ligand validation, and
              AutoDock Vina execution in a unified, reproducible workspace built for
              computational researchers.
            </p>

            {/* Primary Hero CTAs */}
            <div className="pt-2 flex flex-wrap items-center gap-4">
              <Link
                to="/signup"
                className="px-6 py-3 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-semibold text-sm transition-all shadow-lg shadow-teal-500/20"
              >
                Start Docking Free
              </Link>
              <Link
                to="/login"
                className="px-6 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-medium text-sm transition-colors"
              >
                Sign in to Workspace
              </Link>
            </div>
          </div>

          {/* SaaS Product Preview Card */}
          <div id="preview" className="lg:col-span-6">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 backdrop-blur-xl shadow-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between bg-slate-950/60">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-700" />
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-700" />
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-700" />
                  <span className="ml-2 text-xs font-mono text-slate-400">
                    run_6LU7_nirmatrelvir.json
                  </span>
                </div>
                <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/20">
                  Completed
                </span>
              </div>

              <div className="p-6 space-y-5 font-mono text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="rounded-xl bg-slate-950/70 border border-slate-800/80 p-3.5">
                    <div className="text-slate-500 mb-1 font-sans text-[11px]">Target PDB</div>
                    <div className="text-white font-semibold text-sm">6LU7</div>
                  </div>
                  <div className="rounded-xl bg-slate-950/70 border border-slate-800/80 p-3.5">
                    <div className="text-slate-500 mb-1 font-sans text-[11px]">Ligand</div>
                    <div className="text-white font-semibold text-sm">Nirmatrelvir</div>
                  </div>
                  <div className="rounded-xl bg-slate-950/70 border border-slate-800/80 p-3.5 col-span-2 sm:col-span-1">
                    <div className="text-slate-500 mb-1 font-sans text-[11px]">Exhaustiveness</div>
                    <div className="text-teal-300 font-semibold text-sm">16</div>
                  </div>
                </div>

                <div className="rounded-xl bg-slate-950/90 border border-slate-800/80 p-4 text-slate-300 overflow-x-auto">
                  <pre className="leading-relaxed">
{`{
  "pdb_id": "6LU7",
  "ligand": "Nirmatrelvir",
  "grid_box_center": [-10.729, 12.418, 68.816],
  "grid_box_size":   [ 24.0,   24.0,   24.0 ],
  "vina_version": "2",
  "status": "ready_for_analysis"
}`}
                  </pre>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section
          id="features"
          className="max-w-7xl mx-auto px-6 py-16 border-t border-slate-800/80"
        >
          <div className="max-w-2xl mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Built for reproducible screening pipelines
            </h2>
            <p className="mt-3 text-slate-400">
              Eliminate manual file conversion errors and track every docking run with full
              parameter provenance.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {FEATURES.map((feature) => (
              <div
                key={feature.title}
                className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6 hover:border-teal-500/40 transition-colors"
              >
                <div className="text-xs font-mono text-teal-400 mb-3">
                  {feature.metric}
                </div>
                <h3 className="text-lg font-semibold text-white mb-2">
                  {feature.title}
                </h3>
                <p className="text-sm text-slate-400 leading-relaxed">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-slate-800/80 py-8">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <span>© {new Date().getFullYear()} Affinexia. All rights reserved.</span>
          <div className="flex items-center gap-6">
            <Link to="/login" className="hover:text-slate-300 transition-colors">
              Log In
            </Link>
            <Link to="/signup" className="hover:text-slate-300 transition-colors">
              Sign Up
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Homepage;