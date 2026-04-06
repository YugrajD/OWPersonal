"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  apiFetch,
  uploadScreenshot,
  type Match,
  type WinrateData,
  type TrendPoint,
  type HeroStat,
  type MapStat,
} from "@/lib/api";
import { getHeroesByRole, type Role, type HeroDef } from "@/lib/heroes";

type View = "dashboard" | "analysis";

export default function Home() {
  const [view, setView] = useState<View>("dashboard");
  const [matches, setMatches] = useState<Match[]>([]);
  const [winrate, setWinrate] = useState<WinrateData | null>(null);
  const [trends, setTrends] = useState<TrendPoint[]>([]);
  const [heroStats, setHeroStats] = useState<HeroStat[]>([]);
  const [mapStats, setMapStats] = useState<MapStat[]>([]);
  const [loading, setLoading] = useState(true);

  // Hero select
  const [activeRole, setActiveRole] = useState<Role>("tank");
  const [selectedHero, setSelectedHero] = useState<string | null>("D.Va");

  // Upload
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Coaching
  const [coachMessages, setCoachMessages] = useState<
    { text: string; isUser: boolean }[]
  >([]);
  const [coachInput, setCoachInput] = useState("");
  const [coachLoading, setCoachLoading] = useState(false);

  // Toast
  const [toast, setToast] = useState<{
    msg: string;
    type: "success" | "error";
  } | null>(null);

  const showToast = useCallback(
    (msg: string, type: "success" | "error") => {
      setToast({ msg, type });
      setTimeout(() => setToast(null), 3000);
    },
    []
  );

  const loadData = useCallback(async () => {
    try {
      const [m, w, t, hs, ms] = await Promise.all([
        apiFetch<Match[]>("/matches/?limit=10"),
        apiFetch<WinrateData>("/analysis/winrate"),
        apiFetch<TrendPoint[]>("/analysis/trends?limit=20"),
        apiFetch<HeroStat[]>("/analysis/hero-stats"),
        apiFetch<MapStat[]>("/analysis/maps"),
      ]);
      setMatches(m);
      setWinrate(w);
      setTrends(t);
      setHeroStats(hs);
      setMapStats(ms);
    } catch {
      // Backend might not be running yet
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Upload handler
  const handleUpload = useCallback(
    async (file: File) => {
      setUploading(true);
      try {
        await uploadScreenshot(file);
        showToast("Match parsed & saved", "success");
        await loadData();
      } catch {
        showToast("Upload failed — check backend", "error");
      } finally {
        setUploading(false);
      }
    },
    [loadData, showToast]
  );

  // Coach
  const askCoach = useCallback(
    async (question: string) => {
      if (!question.trim()) return;
      setCoachMessages((prev) => [...prev, { text: question, isUser: true }]);
      setCoachInput("");
      setCoachLoading(true);
      try {
        const res = await apiFetch<{ answer: string; context_matches: number }>(
          "/coaching/ask",
          {
            method: "POST",
            body: JSON.stringify({
              question,
              num_recent_matches: 30,
            }),
          }
        );
        setCoachMessages((prev) => [
          ...prev,
          { text: res.answer, isUser: false },
        ]);
      } catch {
        setCoachMessages((prev) => [
          ...prev,
          {
            text: "Could not reach coach. Make sure Ollama is running.",
            isUser: false,
          },
        ]);
      } finally {
        setCoachLoading(false);
      }
    },
    []
  );

  // Filtered hero winrate for selected hero
  const selectedHeroStat = heroStats.find(
    (h) => h.hero.toLowerCase() === selectedHero?.toLowerCase()
  );

  // Compute win streak from recent matches
  const winStreak = (() => {
    let streak = 0;
    for (const m of matches) {
      if (m.result === "win") streak++;
      else break;
    }
    return streak;
  })();

  // Latest SR
  const latestSR = trends.length > 0 ? trends[trends.length - 1]?.sr : null;

  const heroesForRole = getHeroesByRole(activeRole);

  if (loading) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "100vh",
        }}
      >
        <div className="spinner" />
      </div>
    );
  }

  return (
    <>
      {/* Top bar */}
      <div className="topbar">
        <div className="topbar-title">CounterWatch — Dashboard</div>
        <div className="user-info">
          {latestSR && <div className="rank-pip">{rankFromSR(latestSR)}</div>}
          Player
        </div>
      </div>

      {view === "dashboard" ? (
        <DashboardView
          matches={matches}
          winrate={winrate}
          trends={trends}
          winStreak={winStreak}
          latestSR={latestSR}
          activeRole={activeRole}
          setActiveRole={setActiveRole}
          selectedHero={selectedHero}
          setSelectedHero={setSelectedHero}
          selectedHeroStat={selectedHeroStat}
          heroesForRole={heroesForRole}
          uploading={uploading}
          dragging={dragging}
          setDragging={setDragging}
          fileInputRef={fileInputRef}
          handleUpload={handleUpload}
          coachMessages={coachMessages}
          coachInput={coachInput}
          setCoachInput={setCoachInput}
          coachLoading={coachLoading}
          askCoach={askCoach}
        />
      ) : (
        <AnalysisView heroStats={heroStats} mapStats={mapStats} />
      )}

      {/* Bottom bar */}
      <div className="bottom-bar">
        <button
          className={`bottom-btn ${view === "dashboard" ? "primary" : "secondary"}`}
          onClick={() => setView("dashboard")}
        >
          Dashboard
        </button>
        <button
          className={`bottom-btn ${view === "analysis" ? "primary" : "secondary"}`}
          onClick={() => setView("analysis")}
        >
          Analysis
        </button>
      </div>

      {toast && <div className={`toast ${toast.type}`}>{toast.msg}</div>}
    </>
  );
}

/* ── Dashboard View ── */

function DashboardView({
  matches,
  winrate,
  trends,
  winStreak,
  latestSR,
  activeRole,
  setActiveRole,
  selectedHero,
  setSelectedHero,
  selectedHeroStat,
  heroesForRole,
  uploading,
  dragging,
  setDragging,
  fileInputRef,
  handleUpload,
  coachMessages,
  coachInput,
  setCoachInput,
  coachLoading,
  askCoach,
}: {
  matches: Match[];
  winrate: WinrateData | null;
  trends: TrendPoint[];
  winStreak: number;
  latestSR: number | null;
  activeRole: Role;
  setActiveRole: (r: Role) => void;
  selectedHero: string | null;
  setSelectedHero: (h: string) => void;
  selectedHeroStat: HeroStat | undefined;
  heroesForRole: HeroDef[];
  uploading: boolean;
  dragging: boolean;
  setDragging: (d: boolean) => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  handleUpload: (f: File) => void;
  coachMessages: { text: string; isUser: boolean }[];
  coachInput: string;
  setCoachInput: (s: string) => void;
  coachLoading: boolean;
  askCoach: (q: string) => void;
}) {
  const wr = selectedHeroStat?.winrate ?? winrate?.winrate ?? 0;
  const srDisplay = latestSR ? latestSR.toLocaleString() : "—";

  return (
    <div className="main-grid">
      {/* Left: Hero select */}
      <div className="section" style={{ animationDelay: "0s" }}>
        <div className="role-tabs">
          {(["tank", "damage", "support"] as Role[]).map((role) => (
            <button
              key={role}
              className={`role-tab ${activeRole === role ? "active" : ""}`}
              onClick={() => setActiveRole(role)}
            >
              <RoleIcon role={role} />
              {role}
            </button>
          ))}
        </div>

        <div className="hero-grid">
          {heroesForRole.map((hero, i) => (
            <div
              key={hero.name}
              className={`hero-card ${selectedHero === hero.name ? "selected" : ""}`}
              onClick={() => setSelectedHero(hero.name)}
              style={{ animationDelay: `${0.05 + i * 0.02}s` }}
            >
              <div className="hero-portrait">{hero.abbr}</div>
              <div className="hero-label">{hero.name}</div>
            </div>
          ))}
        </div>

        {selectedHeroStat && (
          <div style={{ marginTop: 12 }}>
            <div className="stat-row" style={{ gridTemplateColumns: "1fr 1fr" }}>
              <div className="stat-card">
                <div
                  className={`stat-val ${selectedHeroStat.winrate >= 50 ? "green" : "red"}`}
                >
                  {selectedHeroStat.winrate}%
                </div>
                <div className="stat-lbl">Win Rate</div>
              </div>
              <div className="stat-card">
                <div className="stat-val blue">{selectedHeroStat.games}</div>
                <div className="stat-lbl">Games</div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Center: Stats + Upload + Matches */}
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {/* Overview stats */}
        <div className="section" style={{ animationDelay: "0.08s" }}>
          <div className="section-header">
            <svg
              className="section-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg>
            <div className="section-title">Overview</div>
          </div>
          <div className="stat-row">
            <div className="stat-card">
              <div className="stat-val orange">{wr}%</div>
              <div className="stat-lbl">Win Rate</div>
            </div>
            <div className="stat-card">
              <div className="stat-val blue">{srDisplay}</div>
              <div className="stat-lbl">Current SR</div>
            </div>
            <div className="stat-card">
              <div className="stat-val green">{winStreak}</div>
              <div className="stat-lbl">Win Streak</div>
            </div>
          </div>

          {/* SR Chart */}
          {trends.length > 1 && <SRChart trends={trends} />}
        </div>

        {/* Upload zone */}
        <div
          className={`upload-zone ${dragging ? "dragging" : ""} ${uploading ? "uploading" : ""}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const file = e.dataTransfer.files[0];
            if (file) handleUpload(file);
          }}
          onClick={() => fileInputRef.current?.click()}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            style={{ display: "none" }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleUpload(file);
            }}
          />
          <div className="upload-icon">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              style={{ width: 32, height: 32 }}
            >
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <circle cx="9" cy="12" r="2.5" />
              <path d="M3 17l5-4 3 2 5-5 5 4" />
            </svg>
          </div>
          <div className="upload-text">
            {uploading ? "Processing..." : "Drop Screenshot"}
          </div>
          <div className="upload-sub">
            Post-match scoreboard or stats screen
          </div>
        </div>

        {/* Match history */}
        <div className="section" style={{ flex: 1, animationDelay: "0.12s" }}>
          <div className="section-header">
            <svg
              className="section-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
            <div className="section-title">Recent Matches</div>
          </div>
          <div className="match-list">
            {matches.length === 0 ? (
              <div className="empty-state">
                No matches yet — upload a screenshot
              </div>
            ) : (
              matches.map((m) => {
                const hero =
                  m.player_stats.length > 0
                    ? m.player_stats[0].hero
                    : "Unknown";
                const elims =
                  m.player_stats.length > 0
                    ? m.player_stats[0].eliminations
                    : 0;
                const deaths =
                  m.player_stats.length > 0 ? m.player_stats[0].deaths : 0;
                const assists =
                  m.player_stats.length > 0 ? m.player_stats[0].assists : 0;
                const srDiff =
                  m.sr_after && m.sr_before ? m.sr_after - m.sr_before : null;

                return (
                  <div key={m.id} className={`match-row ${m.result}`}>
                    <div className={`match-result ${m.result}`}>
                      {m.result}
                    </div>
                    <div>
                      <div className="match-info-hero">{hero}</div>
                      <div className="match-info-map">{m.map}</div>
                    </div>
                    <div className="match-kda">
                      {elims} / {deaths} / {assists}
                    </div>
                    <div
                      className={`match-sr ${srDiff !== null ? (srDiff >= 0 ? "up" : "down") : ""}`}
                    >
                      {srDiff !== null
                        ? `${srDiff >= 0 ? "+" : ""}${srDiff}`
                        : m.sr_after
                          ? `${m.sr_after}`
                          : "—"}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Right: AI Coach */}
      <div className="section" style={{ animationDelay: "0.16s" }}>
        <div className="section-header">
          <svg
            className="section-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M12 2a4 4 0 0 1 4 4c0 1.95-1.4 3.58-3.25 3.93L12 22l-.75-12.07A4.001 4.001 0 0 1 12 2z" />
            <circle cx="12" cy="6" r="1" />
          </svg>
          <div className="section-title">AI Coach</div>
        </div>

        <div style={{ maxHeight: 400, overflowY: "auto" }}>
          {coachMessages.length === 0 && (
            <div className="coach-msg">
              Ask me anything about your gameplay. I&apos;ll analyze your match
              history and give you coaching tips.
            </div>
          )}
          {coachMessages.map((msg, i) => (
            <div
              key={i}
              className={`coach-msg ${msg.isUser ? "user-msg" : ""}`}
              dangerouslySetInnerHTML={{
                __html: msg.isUser
                  ? msg.text
                  : msg.text.replace(
                      /\*\*(.*?)\*\*/g,
                      "<strong>$1</strong>"
                    ),
              }}
            />
          ))}
          {coachLoading && (
            <div className="coach-msg">
              <span className="spinner" style={{ width: 14, height: 14 }} />
              &nbsp; Analyzing...
            </div>
          )}
        </div>

        <div className="coach-input-wrap">
          <input
            className="coach-input"
            type="text"
            placeholder="Ask your coach..."
            value={coachInput}
            onChange={(e) => setCoachInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") askCoach(coachInput);
            }}
          />
          <button
            className="coach-send"
            onClick={() => askCoach(coachInput)}
            disabled={coachLoading || !coachInput.trim()}
          >
            Send
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Analysis View ── */

function AnalysisView({
  heroStats,
  mapStats,
}: {
  heroStats: HeroStat[];
  mapStats: MapStat[];
}) {
  return (
    <div className="analysis-grid">
      <div className="section">
        <div className="section-header">
          <svg
            className="section-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
          </svg>
          <div className="section-title">Hero Performance</div>
        </div>
        {heroStats.length === 0 ? (
          <div className="empty-state">No data yet</div>
        ) : (
          <table className="hero-table">
            <thead>
              <tr>
                <th>Hero</th>
                <th>Games</th>
                <th>WR</th>
                <th>Elims</th>
                <th>Deaths</th>
                <th>Damage</th>
                <th>Healing</th>
              </tr>
            </thead>
            <tbody>
              {heroStats.map((h) => (
                <tr key={h.hero}>
                  <td style={{ color: "var(--orange)", fontWeight: 600 }}>
                    {h.hero}
                  </td>
                  <td>{h.games}</td>
                  <td
                    style={{
                      color:
                        h.winrate >= 50 ? "var(--green)" : "var(--red)",
                      fontWeight: 600,
                    }}
                  >
                    {h.winrate}%
                  </td>
                  <td>{h.avg_eliminations}</td>
                  <td>{h.avg_deaths}</td>
                  <td>{h.avg_damage.toLocaleString()}</td>
                  <td>{h.avg_healing.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="section">
        <div className="section-header">
          <svg
            className="section-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
            <circle cx="12" cy="10" r="3" />
          </svg>
          <div className="section-title">Map Performance</div>
        </div>
        {mapStats.length === 0 ? (
          <div className="empty-state">No data yet</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {mapStats.map((m) => (
              <div key={m.map} className="map-card">
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <span style={{ fontWeight: 600, fontSize: 14 }}>
                    {m.map}
                  </span>
                  <span
                    style={{
                      fontFamily: "Teko, sans-serif",
                      fontSize: 18,
                      fontWeight: 700,
                      color:
                        m.winrate >= 50 ? "var(--green)" : "var(--red)",
                    }}
                  >
                    {m.winrate}%
                  </span>
                </div>
                <div
                  style={{
                    fontSize: 11,
                    color: "var(--text-muted)",
                    marginTop: 2,
                  }}
                >
                  {m.games} games — {m.wins}W {m.losses}L
                </div>
                <div className="map-bar">
                  <div
                    className="map-bar-fill"
                    style={{
                      width: `${m.winrate}%`,
                      background:
                        m.winrate >= 50 ? "var(--green)" : "var(--red)",
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ── SR Chart ── */

function SRChart({ trends }: { trends: TrendPoint[] }) {
  const srPoints = trends.filter((t) => t.sr !== null);
  if (srPoints.length < 2) return null;

  const srs = srPoints.map((t) => t.sr!);
  const minSR = Math.floor(Math.min(...srs) / 100) * 100;
  const maxSR = Math.ceil(Math.max(...srs) / 100) * 100;
  const range = maxSR - minSR || 100;

  const w = 500;
  const h = 130;
  const padL = 40;
  const padR = 10;
  const padT = 15;
  const padB = 15;
  const chartW = w - padL - padR;
  const chartH = h - padT - padB;

  const points = srPoints.map((t, i) => {
    const x = padL + (i / (srPoints.length - 1)) * chartW;
    const y = padT + (1 - (t.sr! - minSR) / range) * chartH;
    return { x, y, sr: t.sr!, result: t.result };
  });

  const polyline = points.map((p) => `${p.x},${p.y}`).join(" ");
  const polygon =
    polyline +
    ` ${points[points.length - 1].x},${padT + chartH} ${points[0].x},${padT + chartH}`;

  // Grid lines
  const gridCount = 3;
  const gridLines = Array.from({ length: gridCount }, (_, i) => {
    const srVal = minSR + ((gridCount - 1 - i) / (gridCount - 1)) * range;
    const y = padT + (i / (gridCount - 1)) * chartH;
    return { y, label: Math.round(srVal).toString() };
  });

  return (
    <div className="chart-wrap">
      <svg className="chart-svg" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
        <defs>
          <linearGradient id="srGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(240,153,38,0.2)" />
            <stop offset="100%" stopColor="rgba(240,153,38,0)" />
          </linearGradient>
        </defs>
        {gridLines.map((g, i) => (
          <g key={i}>
            <line
              className="chart-grid"
              x1={padL}
              y1={g.y}
              x2={w - padR}
              y2={g.y}
            />
            <text className="chart-label" x="4" y={g.y + 4}>
              {g.label}
            </text>
          </g>
        ))}
        <polygon className="chart-fill" points={polygon} />
        <polyline className="chart-line" points={polyline} />
        {points.map((p, i) => (
          <circle
            key={i}
            className="chart-dot"
            cx={p.x}
            cy={p.y}
            r={i === points.length - 1 ? 3.5 : 3}
          />
        ))}
      </svg>
    </div>
  );
}

/* ── Helpers ── */

function RoleIcon({ role }: { role: Role }) {
  if (role === "tank") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M12 2L3 7v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V7l-9-5z" />
      </svg>
    );
  }
  if (role === "damage") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <circle cx="12" cy="12" r="3" />
        <line x1="12" y1="2" x2="12" y2="6" />
        <line x1="12" y1="18" x2="12" y2="22" />
        <line x1="2" y1="12" x2="6" y2="12" />
        <line x1="18" y1="12" x2="22" y2="12" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}

function rankFromSR(sr: number): string {
  if (sr >= 4000) return "GM";
  if (sr >= 3500) return "M5";
  if (sr >= 3000) return "D";
  if (sr >= 2500) return "P";
  if (sr >= 2000) return "G";
  if (sr >= 1500) return "S";
  return "B";
}
