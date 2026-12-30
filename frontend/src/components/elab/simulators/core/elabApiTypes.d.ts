declare module "*/services/api/ElabApi" {
  export interface FormulaScanQuota {
    is_unlimited: boolean;
    daily_limit: number | null;
    used_today: number | null;
    remaining_today: number | null;
  }

  export interface FormulaScanRequest {
    context: "analysis_function" | "spatial_geometry";
    mode: "handwriting" | "keyboard";
    image_base64?: string;
    mime_type?: "image/png" | "image/jpeg" | "image/webp";
    text_input?: string;
  }

  export interface AnalysisFormulaScanResult {
    context: "analysis_function";
    expression: string;
    latex: string;
    bounds: [number, number] | null;
    explanation: string;
  }

  export interface SpatialFormulaScanResult {
    context: "spatial_geometry";
    latex: string;
    explanation: string;
    spatial: {
      u: [number, number, number] | null;
      v: [number, number, number] | null;
      n: [number, number, number] | null;
      planeD: number | null;
      pointA: [number, number, number] | null;
      pointB: [number, number, number] | null;
      pointC: [number, number, number] | null;
      lineDir: [number, number, number] | null;
      omega: [number, number, number] | null;
      sphereR: number | null;
    };
  }

  export type FormulaScanResult =
    | AnalysisFormulaScanResult
    | SpatialFormulaScanResult;

  export const ElabApi: {
    getFormulaScanQuota(): Promise<{ data: { data: FormulaScanQuota } }>;
    scanFormula(payload: FormulaScanRequest): Promise<{
      data: { data: FormulaScanResult; quota: FormulaScanQuota };
    }>;
  };

  export default ElabApi;
}

declare module "*/context/AuthContext" {
  export function useAuth(): {
    anyRole: (roles: string[]) => boolean;
  };
}
