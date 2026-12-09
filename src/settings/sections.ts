/** The Settings page's sections, in order; the address names one with ?section= (docs/tools/SETTINGS-PAGE.md). */
export const settingsSections = [
  { id: "me", name: "Me" },
  { id: "preferences", name: "Preferences" },
  { id: "classes", name: "My classes" },
  { id: "how-it-works", name: "How it works" },
  { id: "guests", name: "Guests" },
] as const;
export type SettingsSection = (typeof settingsSections)[number]["id"];

/**
 * The sections a person sees: Guests only for the site admins, and My classes (colleagues' classes) never for a guest
 * teacher from another school (docs/release/STAFF-SIGN-IN.md, Guests).
 */
export function sectionsFor(access: { role?: string; admin?: boolean } | undefined) {
  return settingsSections.filter((s) => (s.id !== "guests" || (access?.role === "staff" && access.admin)) && (s.id !== "classes" || access?.role !== "guest"));
}

/** The section an address opens; the first when it names none or one that does not exist. */
export function readSettingsSection(search: string = location.search): SettingsSection {
  const asked = new URLSearchParams(search).get("section");
  return settingsSections.find((s) => s.id === asked)?.id ?? settingsSections[0].id;
}
