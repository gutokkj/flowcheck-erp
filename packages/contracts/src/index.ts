import type { Environment } from "../../domain/src/index";

export interface Probe {
  id: string;
  createdAt: string;
}

export interface Diagnostics {
  version: string;
  environment: Environment;
  os: string;
  architecture: string;
  electronVersion: string | null;
  nodeVersion: string;
  sqliteVersion: string;
  apiStatus: "online";
  databaseStatus: "íntegro";
  port: number;
  dataRoot: string;
  databasePath: string;
  lastMigration: string;
  startedAt: string;
  lastProbe: Probe | null;
}
