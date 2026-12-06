/** The Settings page's sections, in order; the address names one with ?section= (docs/tools/SETTINGS-PAGE.md). */
export const settingsSections = [
  { id: "me", name: "Me" },
  { id: "preferences", name: "Preferences" },
  { id: "classes", name: "My classes" },
  { id: "how-it-works", name: "How it works" },
] as const;
export type SettingsSection = (typeof settingsSections)[number]["id"];

/** The section an address opens; the first when it names none or one that does not exist. */
export function readSettingsSection(search: string = location.search): SettingsSection {
  const asked = new URLSearchParams(search).get("section");
  return settingsSections.find((s) => s.id === asked)?.id ?? settingsSections[0].id;
}
