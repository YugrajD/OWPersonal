export type Role = "tank" | "damage" | "support";

export interface HeroDef {
  name: string;
  abbr: string;
  role: Role;
}

export const HEROES: HeroDef[] = [
  // Tanks
  { name: "D.Va", abbr: "D.V", role: "tank" },
  { name: "Doomfist", abbr: "DO", role: "tank" },
  { name: "Junker Queen", abbr: "JQ", role: "tank" },
  { name: "Mauga", abbr: "MA", role: "tank" },
  { name: "Orisa", abbr: "OR", role: "tank" },
  { name: "Ramattra", abbr: "RA", role: "tank" },
  { name: "Reinhardt", abbr: "RE", role: "tank" },
  { name: "Roadhog", abbr: "RO", role: "tank" },
  { name: "Sigma", abbr: "SI", role: "tank" },
  { name: "Winston", abbr: "WI", role: "tank" },
  { name: "Wrecking Ball", abbr: "WB", role: "tank" },
  { name: "Zarya", abbr: "ZA", role: "tank" },
  { name: "Hazard", abbr: "HZ", role: "tank" },
  // Damage
  { name: "Ashe", abbr: "AS", role: "damage" },
  { name: "Bastion", abbr: "BA", role: "damage" },
  { name: "Cassidy", abbr: "CA", role: "damage" },
  { name: "Echo", abbr: "EC", role: "damage" },
  { name: "Genji", abbr: "GE", role: "damage" },
  { name: "Hanzo", abbr: "HA", role: "damage" },
  { name: "Junkrat", abbr: "JR", role: "damage" },
  { name: "Mei", abbr: "ME", role: "damage" },
  { name: "Pharah", abbr: "PH", role: "damage" },
  { name: "Reaper", abbr: "RP", role: "damage" },
  { name: "Sojourn", abbr: "SJ", role: "damage" },
  { name: "Soldier: 76", abbr: "76", role: "damage" },
  { name: "Sombra", abbr: "SO", role: "damage" },
  { name: "Symmetra", abbr: "SY", role: "damage" },
  { name: "Torbjorn", abbr: "TO", role: "damage" },
  { name: "Tracer", abbr: "TR", role: "damage" },
  { name: "Venture", abbr: "VE", role: "damage" },
  { name: "Widowmaker", abbr: "WM", role: "damage" },
  // Support
  { name: "Ana", abbr: "AN", role: "support" },
  { name: "Baptiste", abbr: "BP", role: "support" },
  { name: "Brigitte", abbr: "BR", role: "support" },
  { name: "Illari", abbr: "IL", role: "support" },
  { name: "Juno", abbr: "JU", role: "support" },
  { name: "Kiriko", abbr: "KI", role: "support" },
  { name: "Lifeweaver", abbr: "LW", role: "support" },
  { name: "Lucio", abbr: "LU", role: "support" },
  { name: "Mercy", abbr: "MY", role: "support" },
  { name: "Moira", abbr: "MO", role: "support" },
  { name: "Zenyatta", abbr: "ZE", role: "support" },
];

export function getHeroesByRole(role: Role): HeroDef[] {
  return HEROES.filter((h) => h.role === role);
}
