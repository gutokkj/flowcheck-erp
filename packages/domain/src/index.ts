export type Environment = "DEV" | "TEST" | "HML";

export function allowsTechnicalWrite(environment: Environment): boolean {
  return environment === "HML" || environment === "TEST";
}
