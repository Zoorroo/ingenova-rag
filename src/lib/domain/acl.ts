import type { Profile, Role, Team } from "./types";

/** Empty teams or roles means “everyone” on that axis. Admins always read. */
export function canReadDocument(profile: Profile, doc: { teams: Team[]; roles: Role[] }): boolean {
  if (profile.role === "admin") return true;
  const teamOk = doc.teams.length === 0 || doc.teams.includes(profile.team);
  const roleOk = doc.roles.length === 0 || doc.roles.includes(profile.role);
  return teamOk && roleOk;
}

export function accessLabel(doc: { teams: Team[]; roles: Role[] }): string {
  const allTeams = doc.teams.length === 0;
  const allRoles = doc.roles.length === 0;
  if (allTeams && allRoles) return "Tous";
  if (
    doc.teams.length === 1 &&
    doc.teams[0] === "structure" &&
    doc.roles.length === 1 &&
    doc.roles[0] === "ingenieur"
  ) {
    return "Ingénieurs structure";
  }
  if (doc.roles.length === 1 && doc.roles[0] === "chef_projet") return "Chefs de projet";
  if (doc.roles.includes("ingenieur") && doc.roles.includes("chef_projet") && !doc.roles.includes("stagiaire")) {
    return "Tous les ingénieurs";
  }
  if (allRoles) return "Toutes les équipes autorisées";
  return "Accès restreint";
}

export function aclLabelFor(profile: Profile): string {
  if (profile.role === "admin") return "Appliqué (profil : référent qualité)";
  if (profile.role === "ingenieur") return "Appliqué (profil : ingénieur)";
  if (profile.role === "chef_projet") return "Appliqué (profil : chef de projet)";
  return "Appliqué (profil : stagiaire)";
}
