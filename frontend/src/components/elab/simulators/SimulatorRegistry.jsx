import React, { lazy, Suspense } from "react";

// Lazy-load simulators by subject so opening one experiment stays ultra-fast
const ProjectileMotionSim = lazy(() => import("./ProjectileMotionSim"));
const OhmsLawCircuitSim = lazy(() => import("./OhmsLawCircuitSim"));
const SimplePendulumSim = lazy(() => import("./SimplePendulumSim"));
const AcidBaseTitrationSim = lazy(() => import("./AcidBaseTitrationSim"));
const IdealGasChamberSim = lazy(() => import("./IdealGasChamberSim"));
const FunctionCalculusSim = lazy(() => import("./FunctionCalculusSim"));
const TrigUnitCircleSim = lazy(() => import("./TrigUnitCircleSim"));

// Mathématiques (suite)
const RiemannIntegralSim = lazy(() =>
  import("./math/MathSimulators").then((m) => ({ default: m.RiemannIntegralSim }))
);
const ComplexNumbersSim = lazy(() =>
  import("./math/MathSimulators").then((m) => ({ default: m.ComplexNumbersSim }))
);
const NumericalSequencesSim = lazy(() =>
  import("./math/MathSimulators").then((m) => ({ default: m.NumericalSequencesSim }))
);
const ProbabilityDistributionsSim = lazy(() =>
  import("./math/MathSimulators").then((m) => ({ default: m.ProbabilityDistributionsSim }))
);
const VectorsDotProductSim = lazy(() =>
  import("./math/MathSimulators").then((m) => ({ default: m.VectorsDotProductSim }))
);
const LinearSystemsSim = lazy(() =>
  import("./math/MathSimulators").then((m) => ({ default: m.LinearSystemsSim }))
);
const ConicSectionsSim = lazy(() =>
  import("./math/MathSimulators").then((m) => ({ default: m.ConicSectionsSim }))
);
const DifferentialEquationsSim = lazy(() =>
  import("./math/MathSimulators").then((m) => ({ default: m.DifferentialEquationsSim }))
);
const SpatialGeometryArchitectApp = lazy(() =>
  import("./math/spatial3d/SpatialGeometryArchitectApp")
);
const AnalysisStudioApp = lazy(() =>
  import("./math/analysis3d/AnalysisStudioApp")
);

// Physique (suite)
const RCCircuitSim = lazy(() =>
  import("./physics/PhysicsSimulators").then((m) => ({ default: m.RCCircuitSim }))
);
const ThinLensesSim = lazy(() =>
  import("./physics/PhysicsSimulators").then((m) => ({ default: m.ThinLensesSim }))
);
const SnellRefractionSim = lazy(() =>
  import("./physics/PhysicsSimulators").then((m) => ({ default: m.SnellRefractionSim }))
);
const WaveInterferenceSim = lazy(() =>
  import("./physics/PhysicsSimulators").then((m) => ({ default: m.WaveInterferenceSim }))
);
const DopplerEffectSim = lazy(() =>
  import("./physics/PhysicsSimulators").then((m) => ({ default: m.DopplerEffectSim }))
);
const InclinedPlaneSim = lazy(() =>
  import("./physics/PhysicsSimulators").then((m) => ({ default: m.InclinedPlaneSim }))
);
const KeplerOrbitsSim = lazy(() =>
  import("./physics/PhysicsSimulators").then((m) => ({ default: m.KeplerOrbitsSim }))
);

// Chimie (suite)
const PeriodicTableSim = lazy(() =>
  import("./chemistry/ChemistrySimulators").then((m) => ({ default: m.PeriodicTableSim }))
);
const ReactionKineticsSim = lazy(() =>
  import("./chemistry/ChemistrySimulators").then((m) => ({ default: m.ReactionKineticsSim }))
);
const ChemicalEquilibriumSim = lazy(() =>
  import("./chemistry/ChemistrySimulators").then((m) => ({ default: m.ChemicalEquilibriumSim }))
);
const DaniellCellSim = lazy(() =>
  import("./chemistry/ChemistrySimulators").then((m) => ({ default: m.DaniellCellSim }))
);
const DilutionMolaritySim = lazy(() =>
  import("./chemistry/ChemistrySimulators").then((m) => ({ default: m.DilutionMolaritySim }))
);
const BeerLambertSim = lazy(() =>
  import("./chemistry/ChemistrySimulators").then((m) => ({ default: m.BeerLambertSim }))
);
const StoichiometrySim = lazy(() =>
  import("./chemistry/ChemistrySimulators").then((m) => ({ default: m.StoichiometrySim }))
);
const PhaseChangesSim = lazy(() =>
  import("./chemistry/ChemistrySimulators").then((m) => ({ default: m.PhaseChangesSim }))
);

// SVT — Biologie (10)
const MitosisMeiosisSim = lazy(() =>
  import("./svt/SvtBioSimulators").then((m) => ({ default: m.MitosisMeiosisSim }))
);
const ProteinSynthesisSim = lazy(() =>
  import("./svt/SvtBioSimulators").then((m) => ({ default: m.ProteinSynthesisSim }))
);
const PhotosynthesisSim = lazy(() =>
  import("./svt/SvtBioSimulators").then((m) => ({ default: m.PhotosynthesisSim }))
);
const CellularRespirationSim = lazy(() =>
  import("./svt/SvtBioSimulators").then((m) => ({ default: m.CellularRespirationSim }))
);
const EnzymeKineticsSim = lazy(() =>
  import("./svt/SvtBioSimulators").then((m) => ({ default: m.EnzymeKineticsSim }))
);
const MendelianGeneticsSim = lazy(() =>
  import("./svt/SvtBioSimulators").then((m) => ({ default: m.MendelianGeneticsSim }))
);
const ActionPotentialSim = lazy(() =>
  import("./svt/SvtBioSimulators").then((m) => ({ default: m.ActionPotentialSim }))
);
const ImmuneResponseSim = lazy(() =>
  import("./svt/SvtBioSimulators").then((m) => ({ default: m.ImmuneResponseSim }))
);
const CardiacCycleSim = lazy(() =>
  import("./svt/SvtBioSimulators").then((m) => ({ default: m.CardiacCycleSim }))
);
const GlycemiaRegulationSim = lazy(() =>
  import("./svt/SvtBioSimulators").then((m) => ({ default: m.GlycemiaRegulationSim }))
);

// SVT — Géologie (5)
const PlateTectonicsSim = lazy(() =>
  import("./svt/SvtGeoSimulators").then((m) => ({ default: m.PlateTectonicsSim }))
);
const SeismicWavesSim = lazy(() =>
  import("./svt/SvtGeoSimulators").then((m) => ({ default: m.SeismicWavesSim }))
);
const RockCycleSim = lazy(() =>
  import("./svt/SvtGeoSimulators").then((m) => ({ default: m.RockCycleSim }))
);
const VolcanismSim = lazy(() =>
  import("./svt/SvtGeoSimulators").then((m) => ({ default: m.VolcanismSim }))
);
const StratigraphySim = lazy(() =>
  import("./svt/SvtGeoSimulators").then((m) => ({ default: m.StratigraphySim }))
);

const SIMULATOR_MAP = {
  // Mathématiques (10 + compatibilité legacy)
  function_grapher: FunctionCalculusSim,
  quadratic_explorer: FunctionCalculusSim,
  riemann_integral: RiemannIntegralSim,
  trigonometry_unit_circle: TrigUnitCircleSim,
  complex_numbers: ComplexNumbersSim,
  numerical_sequences: NumericalSequencesSim,
  probability_distributions: ProbabilityDistributionsSim,
  vectors_dot_product: VectorsDotProductSim,
  linear_systems: LinearSystemsSim,
  conic_sections: ConicSectionsSim,
  differential_equations: DifferentialEquationsSim,
  spatial_geometry_3d: SpatialGeometryArchitectApp,
  analysis_functions_3d: AnalysisStudioApp,

  // Physique (10)
  projectile_motion: ProjectileMotionSim,
  simple_pendulum: SimplePendulumSim,
  rc_circuit: RCCircuitSim,
  ohms_law: OhmsLawCircuitSim,
  thin_lenses: ThinLensesSim,
  snell_refraction: SnellRefractionSim,
  wave_interference: WaveInterferenceSim,
  doppler_effect: DopplerEffectSim,
  inclined_plane: InclinedPlaneSim,
  kepler_orbits: KeplerOrbitsSim,

  // Chimie (10)
  acid_base_titration: AcidBaseTitrationSim,
  ideal_gas_law: IdealGasChamberSim,
  periodic_table: PeriodicTableSim,
  reaction_kinetics: ReactionKineticsSim,
  chemical_equilibrium: ChemicalEquilibriumSim,
  daniell_cell: DaniellCellSim,
  dilution_molarity: DilutionMolaritySim,
  beer_lambert: BeerLambertSim,
  stoichiometry: StoichiometrySim,
  phase_changes: PhaseChangesSim,

  // Biologie & Géologie / SVT (15)
  mitosis_meiosis: MitosisMeiosisSim,
  protein_synthesis: ProteinSynthesisSim,
  photosynthesis: PhotosynthesisSim,
  cellular_respiration: CellularRespirationSim,
  enzyme_kinetics: EnzymeKineticsSim,
  mendelian_genetics: MendelianGeneticsSim,
  action_potential: ActionPotentialSim,
  immune_response: ImmuneResponseSim,
  cardiac_cycle: CardiacCycleSim,
  glycemia_regulation: GlycemiaRegulationSim,
  plate_tectonics: PlateTectonicsSim,
  seismic_waves: SeismicWavesSim,
  rock_cycle: RockCycleSim,
  volcanism: VolcanismSim,
  stratigraphy: StratigraphySim,
};

export function SimulatorViewport({ simulationType, ...props }) {
  const Component = SIMULATOR_MAP[simulationType] || FunctionCalculusSim;
  return (
    <Suspense
      fallback={
        <div className="flex h-[320px] items-center justify-center rounded-2xl border border-border/70 bg-slate-950 text-xs font-medium text-slate-300">
          Chargement du simulateur interactif…
        </div>
      }
    >
      <Component {...props} />
    </Suspense>
  );
}

export default SimulatorViewport;
