const API_BASE = "http://localhost:8000";

export async function apiFetch<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
  });
  if (!res.ok) {
    throw new Error(`API error ${res.status}: ${await res.text()}`);
  }
  return res.json();
}

export async function uploadScreenshot(file: File) {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`${API_BASE}/ocr/upload`, {
    method: "POST",
    body: form,
  });
  if (!res.ok) {
    throw new Error(`Upload failed: ${await res.text()}`);
  }
  return res.json();
}

// Types matching backend schemas
export interface PlayerStat {
  hero: string;
  eliminations: number;
  deaths: number;
  damage: number;
  healing: number;
  assists: number;
  time_played: number;
}

export interface Match {
  id: number;
  played_at: string;
  map: string;
  mode: string;
  result: string;
  sr_before: number | null;
  sr_after: number | null;
  role: string;
  screenshot: string | null;
  created_at: string;
  player_stats: PlayerStat[];
}

export interface WinrateData {
  total: number;
  wins: number;
  losses: number;
  draws: number;
  winrate: number;
}

export interface HeroStat {
  hero: string;
  games: number;
  avg_eliminations: number;
  avg_deaths: number;
  avg_damage: number;
  avg_healing: number;
  avg_assists: number;
  wins: number;
  losses: number;
  winrate: number;
}

export interface CompStat {
  comp: string;
  wins: number;
  losses: number;
  draws: number;
  total: number;
  winrate: number;
}

export interface MapStat {
  map: string;
  games: number;
  wins: number;
  losses: number;
  draws: number;
  winrate: number;
}

export interface TrendPoint {
  match_id: number;
  played_at: string;
  result: string;
  sr: number | null;
  role: string;
  heroes: string;
}
