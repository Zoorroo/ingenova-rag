import type { Collection, DocumentRecord, Profile, Role, Team } from "../domain/types";
import { IDS } from "./ids";

export const PROFILES: Profile[] = [
  {
    id: IDS.lea,
    email: "lea.tissier@ingenova.example",
    fullName: "Léa Tissier",
    initials: "LT",
    role: "ingenieur",
    team: "structure",
    title: "Ingénieure structure",
  },
  {
    id: IDS.marc,
    email: "marc.duval@ingenova.example",
    fullName: "Marc Duval",
    initials: "MD",
    role: "chef_projet",
    team: "chantier",
    title: "Chef de projet",
  },
  {
    id: IDS.camille,
    email: "camille.bernard@ingenova.example",
    fullName: "Camille Bernard",
    initials: "CB",
    role: "admin",
    team: "qualite",
    title: "Référente qualité",
  },
  {
    id: IDS.noah,
    email: "noah.petit@ingenova.example",
    fullName: "Noah Petit",
    initials: "NP",
    role: "stagiaire",
    team: "structure",
    title: "Stagiaire ingénieur",
  },
];

export const COLLECTIONS: Collection[] = [
  {
    id: IDS.colQualite,
    name: "Qualité › Procédures",
    shortName: "Qualité",
    kind: "sharepoint",
    syncLabel: "Chaque nuit",
    folder: "SharePoint › Qualité › Procédures",
  },
  {
    id: IDS.colChantier,
    name: "Chantier › Formulaires",
    shortName: "Chantier",
    kind: "sharepoint",
    syncLabel: "Chaque nuit",
    folder: "SharePoint › Chantier › Formulaires",
  },
  {
    id: IDS.colModeles,
    name: "Modèles de notes de calcul",
    shortName: "Modèles",
    kind: "sharepoint",
    syncLabel: "Chaque nuit",
    folder: "SharePoint › Structure › Modèles",
  },
  {
    id: IDS.colCr,
    name: "Comptes rendus de chantier",
    shortName: "Comptes rendus",
    kind: "folder",
    syncLabel: "Chaque heure",
    folder: "Dossier réseau › Chantier › Comptes rendus",
  },
  {
    id: IDS.colWiki,
    name: "Wiki interne",
    shortName: "Wiki",
    kind: "notion",
    syncLabel: "Chaque nuit",
    folder: "Notion › Wiki interne",
  },
  {
    id: IDS.colImports,
    name: "Imports manuels",
    shortName: "Imports",
    kind: "upload",
    syncLabel: "Manuel",
    folder: "Ingénova Doc › Imports",
  },
];

type SourceDoc = {
  code: string;
  title: string;
  collectionId: string;
  versionLabel: string;
  folder: string;
  mime: string;
  status: DocumentRecord["status"];
  statusDetail: string | null;
  teams: Team[];
  roles: Role[];
  text: string;
};

const ENGINEERS: Role[] = ["ingenieur", "chef_projet"];

const PRO_QUA_014 = `<!-- page: 1 -->
# PRO-QUA-014 — Vérifications avant coulage

## 1. Objet

Cette procédure décrit les vérifications obligatoires avant le coulage d'une dalle en béton armé, sur coffrage traditionnel. Elle s'applique à toutes les affaires suivies par Ingénova.

## 2. Domaine d'application

La procédure vise les dalles coulées en place. Les planchers d'un autre type restent hors champ tant qu'une règle dédiée n'est pas publiée par le référent qualité.

<!-- page: 2 -->
## 3. Responsabilités

L'ingénieur responsable de l'affaire organise les contrôles. Le conducteur de travaux de l'entreprise reçoit la fiche signée avant de lancer la toupie. Le référent qualité est saisi si un écart n'est pas levé.

<!-- page: 3 -->
## 4.2 Contrôles préalables

Trois vérifications sont obligatoires avant tout coulage d'une dalle.

Le ferraillage est contrôlé au regard du plan d'exécution à l'indice en vigueur : diamètres, espacements et enrobages. Le contrôle est documenté par des photos datées.

Les réservations et inserts sont vérifiés contradictoirement avec les lots concernés. Tout écart est consigné sur la fiche de levée.

<!-- page: 4 -->
## 4.3 Béton et météo

La consistance du béton est comparée au bon de commande. En cas de pluie forte ou de température inférieure à 5 °C, le coulage est reporté, sauf accord écrit du responsable d'affaire.

<!-- page: 5 -->
## 5. Écarts

Un écart non levé interdit le coulage. Il est noté sur la fiche de levée et transmis au conducteur de travaux avant toute commande de toupie.

<!-- page: 6 -->
## 6. Enregistrements

Les photos datées et la fiche de levée sont versées au dossier d'affaire le jour du contrôle, avec l'indice du plan utilisé.

<!-- page: 7 -->
## 7. Historique

Indice C, mars 2026 : précision sur les photos datées et sur le report par temps froid. Indice B, juin 2025 : création de la procédure.
`;

const FOR_CHA_022 = `<!-- page: 1 -->
# FOR-CHA-022 — Autorisation de coulage

## Objet de la fiche

La fiche « autorisation de coulage » autorise l'entreprise à couler une dalle après les contrôles décrits dans la procédure de vérifications avant coulage.

## Signature

La validation écrite de l'ingénieur responsable de l'affaire est portée sur la fiche « autorisation de coulage », puis transmise au conducteur de travaux. Sans cette signature, le coulage ne commence pas.

<!-- page: 2 -->
## Diffusion

Un exemplaire reste dans le dossier d'affaire. Un exemplaire est remis au conducteur de travaux avant l'arrivée de la toupie. La fiche non signée n'a pas de valeur.
`;

const PRO_DOC_003 = `<!-- page: 1 -->
# PRO-DOC-003 — Archivage des affaires

## 1. Objet

Cette procédure fixe le classement des pièces produites par le bureau d'études, de la proposition jusqu'à la clôture de l'affaire.

<!-- page: 2 -->
## 2. Dossier type

Le dossier comprend les rubriques Contrat, Études, Exécution et Réception. Chaque pièce porte son indice et sa date.

<!-- page: 3 -->
## 4. Archivage de l'exécution

La fiche d'autorisation de coulage signée est archivée dans le dossier de l'affaire, rubrique « Exécution ». Les photos de contrôle du ferraillage y sont jointes le jour du coulage.

Le classement est fait par l'ingénieur responsable, au plus tard le lendemain de l'opération.

<!-- page: 4 -->
## 5. Durée de conservation

Les pièces d'exécution sont conservées dix ans après la réception de l'ouvrage. Le référent qualité peut demander une copie avant destruction.
`;

const PRO_EXE_008 = `<!-- page: 1 -->
# PRO-EXE-008 — Visa des plans d'exécution

## 1. Objet

Cette procédure indique qui valide un plan d'exécution avant son envoi à l'entreprise de gros œuvre.

<!-- page: 2 -->
## 2. Circuit de visa

Le plan d'exécution est validé par l'ingénieur responsable de l'affaire, puis visé par le directeur technique avant transmission à l'entreprise.

Aucun plan n'est diffusé sans ces deux visas. L'indice du plan est indiqué sur le cartouche, et l'indice précédent est retiré de la diffusion.

<!-- page: 3 -->
## 3. Modification

Une modification après diffusion crée un nouvel indice. L'ancien indice est barré dans la rubrique Études du dossier d'affaire.
`;

const PRO_QUA_021 = `<!-- page: 1 -->
# PRO-QUA-021 — Ouvrages verticaux après décoffrage

## 1. Objet

Contrôles géométriques des voiles et des poteaux après décoffrage : aplomb, épaisseur, et enrobage visible des armatures.

<!-- page: 2 -->
## 2. Hors champ

Les planchers horizontaux sont traités dans une procédure séparée. Le présent document ne décrit que les voiles et les poteaux.

Un écart d'aplomb supérieur à la tolérance du CCTP est consigné sur la fiche de levée et transmis au conducteur de travaux.
`;

const MOD_STR_007 = `<!-- page: 1 -->
# MOD-STR-007 — Trame de note de calcul

## 1. Usage

Modèle obligatoire pour toute note de calcul de structure produite par l'équipe structure d'Ingénova.

<!-- page: 2 -->
## 2. Contenu attendu

Une note de calcul de structure comporte : les hypothèses, les normes appliquées (Eurocodes), la descente de charges, les combinaisons, la vérification des éléments, et les plans de ferraillage associés.

## 3. Visa de la note

La note est visée par l'ingénieur rédacteur, puis approuvée par le directeur technique avant toute diffusion hors de l'équipe structure.
`;

const MOD_STR_012 = `<!-- page: 1 -->
# MOD-STR-012 — Tableau de descente de charges

## 1. Usage

Tableau type pour la descente de charges d'un bâtiment courant. Il est rempli par l'ingénieur structure avant le dimensionnement des fondations.

<!-- page: 2 -->
## 2. Lignes

Chaque niveau indique les charges permanentes, l'exploitation, et la reprise des voiles. Les valeurs sont données en kN, avec l'hypothèse de poids propre explicitée.
`;

const CR_MARS = `<!-- page: 1 -->
# CR-2026-03-12 — Résidence Les Tilleuls

Compte rendu de chantier du 12 mars 2026. Présents : conducteur de travaux du lot gros œuvre, chef de projet Ingénova.

## Avancement

Le niveau R+1 est coulé. Le planning de la semaine suivante est tenu. Aucune réserve de sécurité n'est ouverte.

<!-- page: 2 -->
## Points en suspens

Dalle sur bac acier, niveau R+2 : le lot gros œuvre demande une dérogation. Aucune procédure interne consultée en séance ne couvre les dalles sur bac acier. La décision est reportée au référent qualité. Le surcoût évoqué est de 4 800 euros, non arrêté.
`;

const CR_PENDING = `<!-- page: 1 -->
# CR-2026-11-28 — Résidence Les Tilleuls, semaine 48

Compte rendu en cours de dépôt sur le dossier réseau. Le fichier PDF est arrivé, l'extraction de texte n'est pas terminée.
`;

const WIKI_VISITE = `<!-- page: 1 -->
# Visite de chantier

## Déroulé

La visite de chantier hebdomadaire est conduite par le chef de projet le mardi matin. Le compte rendu est diffusé le jour même aux personnes présentes.

Un stagiaire peut y assister, accompagné de son tuteur. Il n'émet pas de réserve en son nom.

## Sécurité

Casque, chaussures de sécurité et gilet sont exigés dès le passage du portail. Sans cet équipement, l'accès au site est refusé.
`;

export const SOURCE_DOCUMENTS: SourceDoc[] = [
  {
    code: "PRO-QUA-014",
    title: "Vérifications avant coulage",
    collectionId: IDS.colQualite,
    versionLabel: "Indice C · mise à jour en mars",
    folder: "SharePoint › Qualité › Procédures",
    mime: "text/markdown",
    status: "indexed",
    statusDetail: null,
    teams: [],
    roles: ENGINEERS,
    text: PRO_QUA_014,
  },
  {
    code: "PRO-DOC-003",
    title: "Archivage des affaires",
    collectionId: IDS.colQualite,
    versionLabel: "Indice D · septembre 2025",
    folder: "SharePoint › Qualité › Procédures",
    mime: "text/markdown",
    status: "indexed",
    statusDetail: null,
    teams: [],
    roles: ENGINEERS,
    text: PRO_DOC_003,
  },
  {
    code: "PRO-EXE-008",
    title: "Visa des plans d'exécution",
    collectionId: IDS.colQualite,
    versionLabel: "Indice A · février 2026",
    folder: "SharePoint › Qualité › Procédures",
    mime: "text/markdown",
    status: "indexed",
    statusDetail: null,
    teams: [],
    roles: ENGINEERS,
    text: PRO_EXE_008,
  },
  {
    code: "PRO-QUA-021",
    title: "Ouvrages verticaux après décoffrage",
    collectionId: IDS.colQualite,
    versionLabel: "Indice A · avril 2026",
    folder: "SharePoint › Qualité › Procédures",
    mime: "text/markdown",
    status: "indexed",
    statusDetail: null,
    teams: [],
    roles: ENGINEERS,
    text: PRO_QUA_021,
  },
  {
    code: "FOR-CHA-022",
    title: "Autorisation de coulage",
    collectionId: IDS.colChantier,
    versionLabel: "Indice B · janvier 2026",
    folder: "SharePoint › Chantier › Formulaires",
    mime: "text/markdown",
    status: "indexed",
    statusDetail: null,
    teams: [],
    roles: ENGINEERS,
    text: FOR_CHA_022,
  },
  {
    code: "MOD-STR-007",
    title: "Trame de note de calcul",
    collectionId: IDS.colModeles,
    versionLabel: "Indice C · octobre 2026",
    folder: "SharePoint › Structure › Modèles",
    mime: "text/markdown",
    status: "indexed",
    statusDetail: null,
    teams: ["structure"],
    roles: ["ingenieur"],
    text: MOD_STR_007,
  },
  {
    code: "MOD-STR-012",
    title: "Tableau de descente de charges",
    collectionId: IDS.colModeles,
    versionLabel: "Indice A · mai 2026",
    folder: "SharePoint › Structure › Modèles",
    mime: "text/markdown",
    status: "indexed",
    statusDetail: null,
    teams: ["structure"],
    roles: ["ingenieur"],
    text: MOD_STR_012,
  },
  {
    code: "CR-2026-03-12",
    title: "Résidence Les Tilleuls — 12 mars 2026",
    collectionId: IDS.colCr,
    versionLabel: "Compte rendu signé",
    folder: "Dossier réseau › Chantier › Comptes rendus",
    mime: "application/pdf",
    status: "indexed",
    statusDetail: null,
    teams: ["chantier"],
    roles: ["chef_projet"],
    text: CR_MARS,
  },
  {
    code: "CR-2026-11-28",
    title: "Résidence Les Tilleuls — semaine 48",
    collectionId: IDS.colCr,
    versionLabel: "Dépôt en cours",
    folder: "Dossier réseau › Chantier › Comptes rendus",
    mime: "application/pdf",
    status: "indexing",
    statusDetail: "Extraction du PDF en cours.",
    teams: ["chantier"],
    roles: ["chef_projet"],
    text: CR_PENDING,
  },
  {
    code: "WIKI-VIS-001",
    title: "Visite de chantier",
    collectionId: IDS.colWiki,
    versionLabel: "Page wiki · novembre 2026",
    folder: "Notion › Wiki interne",
    mime: "text/markdown",
    status: "indexed",
    statusDetail: null,
    teams: [],
    roles: [],
    text: WIKI_VISITE,
  },
  {
    code: "WIKI-NULL-014",
    title: "Reprises de bétonnage",
    collectionId: IDS.colWiki,
    versionLabel: "Page wiki",
    folder: "Notion › Wiki interne",
    mime: "text/markdown",
    status: "unreadable",
    statusDetail: "Export Notion vide : la page est un toggle non déplié.",
    teams: [],
    roles: [],
    text: "",
  },
  {
    code: "WIKI-NULL-015",
    title: "Matériel de laboratoire",
    collectionId: IDS.colWiki,
    versionLabel: "Page wiki",
    folder: "Notion › Wiki interne",
    mime: "text/markdown",
    status: "unreadable",
    statusDetail: "Page protégée : l'export ne contient aucun texte.",
    teams: [],
    roles: [],
    text: "",
  },
];

export function collectionById(id: string): Collection {
  const collection = COLLECTIONS.find((item) => item.id === id);
  if (!collection) throw new Error(`Collection inconnue : ${id}`);
  return collection;
}
