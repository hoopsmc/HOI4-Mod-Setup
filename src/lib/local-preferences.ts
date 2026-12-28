// Non-secret preferences for this device only. Never synced into a mod or an account.
type LocalKey = "hoi4-setup.last-project-folder" | "hoi4-setup.last-launcher-folder" | "hoi4-setup.public-releases.v1";

export function readPreference(key: LocalKey): string | undefined {
  try {
    return globalThis.localStorage?.getItem(key)?.trim() || undefined;
  } catch {
    return undefined;
  }
}

export function writePreference(key: LocalKey, value: string | null | undefined): void {
  if (!value) return;
  try {
    globalThis.localStorage?.setItem(key, value);
  } catch {
    // Private browsing and disabled storage can make preferences unavailable.
  }
}
