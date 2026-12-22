export interface InspectableConfiguration {
  inspect<T>(section: string): {
    readonly globalValue?: T;
    readonly workspaceValue?: T;
    readonly workspaceFolderValue?: T;
    readonly defaultValue?: T;
  } | undefined;
}

// INVARIANT: endpoint URLs read strictly from user/application scope so workspace settings cannot redirect SecretStorage credentials.
export function readUserOnlyStringSetting(
  config: InspectableConfiguration,
  key: string,
  fallback: string,
): string {
  const inspected = config.inspect<unknown>(key);
  const globalValue = inspected?.globalValue;
  if (typeof globalValue === 'string') {
    const trimmed = globalValue.trim();
    if (trimmed.length > 0) {
      return trimmed;
    }
  }
  return fallback;
}
