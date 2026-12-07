import React from "react";
import ProjectileMotionSim from "./ProjectileMotionSim";
import OhmsLawCircuitSim from "./OhmsLawCircuitSim";
import SimplePendulumSim from "./SimplePendulumSim";
import AcidBaseTitrationSim from "./AcidBaseTitrationSim";
import IdealGasChamberSim from "./IdealGasChamberSim";
import FunctionCalculusSim from "./FunctionCalculusSim";
import TrigUnitCircleSim from "./TrigUnitCircleSim";

const SIMULATOR_MAP = {
  projectile_motion: ProjectileMotionSim,
  ohms_law: OhmsLawCircuitSim,
  simple_pendulum: SimplePendulumSim,
  acid_base_titration: AcidBaseTitrationSim,
  ideal_gas_law: IdealGasChamberSim,
  reaction_kinetics: IdealGasChamberSim,
  function_grapher: FunctionCalculusSim,
  quadratic_explorer: FunctionCalculusSim,
  trigonometry_unit_circle: TrigUnitCircleSim,
};

export function SimulatorViewport({ simulationType, ...props }) {
  const Component = SIMULATOR_MAP[simulationType] || FunctionCalculusSim;
  return <Component {...props} />;
}

export default SimulatorViewport;
