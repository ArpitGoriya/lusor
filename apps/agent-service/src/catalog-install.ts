export interface CatalogInstallResult {
  status: "queued" | "fetching" | "staged" | "installing" | "installed" | "failed" | "recovery_required" | "uncertain" | "unavailable";
  package: string;
  install_id?: string;
  version_code?: string;
  error_class: string | null;
  launch_status?: string;
}

export interface CatalogInstallProvider {
  eligible(): Promise<boolean>;
  install(packageName: string, signal?: AbortSignal): Promise<CatalogInstallResult>;
}

export type CatalogInstallProviderFactory = (
  sessionEnv: Readonly<Record<string, string | undefined>>,
) => CatalogInstallProvider;

let providerFactory: CatalogInstallProviderFactory | undefined;
let registrationClosed = false;

/** Register once, before any sessions. A configured host cannot be replaced. */
export function registerCatalogInstallProviderFactory(factory: CatalogInstallProviderFactory): void {
  if (registrationClosed || providerFactory || typeof factory !== "function") {
    throw new Error("Install provider registration is closed or invalid");
  }
  providerFactory = factory;
}

export function createCatalogInstallProvider(
  sessionEnv: Readonly<Record<string, string | undefined>>,
): CatalogInstallProvider | undefined {
  registrationClosed = true;
  if (!providerFactory) return undefined;
  const provider = providerFactory(Object.freeze({ ...sessionEnv }));
  if (!provider || typeof provider.eligible !== "function" || typeof provider.install !== "function") {
    throw new Error("Configured install provider did not initialize");
  }
  return provider;
}
