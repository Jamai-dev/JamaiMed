// The five roles of the club. A member can hold several of them.
// Safe to import from browser code (labels only, no database access).

export const ROLES = [
  "administrateur",
  "gestionnaire_terrains",
  "responsable_defis",
  "accueil",
  "joueur",
] as const;

export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  administrateur: "Administrateur",
  gestionnaire_terrains: "Gestionnaire des terrains",
  responsable_defis: "Responsable des défis",
  accueil: "Accueil",
  joueur: "Joueur",
};

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}
