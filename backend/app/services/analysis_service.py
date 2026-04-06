from sqlmodel import Session, text


def get_winrate(session: Session, hero: str | None = None, role: str | None = None) -> dict:
    """Overall and per-hero win rates."""
    base = """
        SELECT
            COUNT(*) as total,
            SUM(CASE WHEN m.result = 'win' THEN 1 ELSE 0 END) as wins,
            SUM(CASE WHEN m.result = 'loss' THEN 1 ELSE 0 END) as losses,
            SUM(CASE WHEN m.result = 'draw' THEN 1 ELSE 0 END) as draws
        FROM matches m
    """
    conditions = []
    params = {}

    if hero:
        base += " JOIN player_stats ps ON ps.match_id = m.id"
        conditions.append("ps.hero = :hero")
        params["hero"] = hero
    if role:
        conditions.append("m.role = :role")
        params["role"] = role

    if conditions:
        base += " WHERE " + " AND ".join(conditions)

    row = session.exec(text(base), params=params).first()
    total = row[0] or 0
    wins = row[1] or 0
    return {
        "total": total,
        "wins": wins,
        "losses": row[2] or 0,
        "draws": row[3] or 0,
        "winrate": round(wins / total * 100, 1) if total > 0 else 0,
    }


def get_hero_stats(session: Session) -> list[dict]:
    """Average stats per hero."""
    query = text("""
        SELECT
            ps.hero,
            COUNT(*) as games,
            ROUND(AVG(ps.eliminations), 1) as avg_elims,
            ROUND(AVG(ps.deaths), 1) as avg_deaths,
            ROUND(AVG(ps.damage), 0) as avg_damage,
            ROUND(AVG(ps.healing), 0) as avg_healing,
            ROUND(AVG(ps.assists), 1) as avg_assists,
            SUM(CASE WHEN m.result = 'win' THEN 1 ELSE 0 END) as wins,
            SUM(CASE WHEN m.result = 'loss' THEN 1 ELSE 0 END) as losses
        FROM player_stats ps
        JOIN matches m ON m.id = ps.match_id
        GROUP BY ps.hero
        ORDER BY games DESC
    """)
    rows = session.exec(query).all()
    return [
        {
            "hero": r[0],
            "games": r[1],
            "avg_eliminations": r[2],
            "avg_deaths": r[3],
            "avg_damage": r[4],
            "avg_healing": r[5],
            "avg_assists": r[6],
            "wins": r[7],
            "losses": r[8],
            "winrate": round(r[7] / r[1] * 100, 1) if r[1] > 0 else 0,
        }
        for r in rows
    ]


def get_comp_stats(session: Session) -> list[dict]:
    """Win/loss rates by team composition (heroes played per match)."""
    query = text("""
        SELECT
            GROUP_CONCAT(ps.hero, ', ') as comp,
            m.result,
            COUNT(*) as count
        FROM matches m
        JOIN player_stats ps ON ps.match_id = m.id
        GROUP BY m.id, m.result
        ORDER BY count DESC
    """)
    rows = session.exec(query).all()

    comp_map: dict[str, dict] = {}
    for comp, result, count in rows:
        if comp not in comp_map:
            comp_map[comp] = {"comp": comp, "wins": 0, "losses": 0, "draws": 0, "total": 0}
        comp_map[comp][f"{result}s" if result != "draw" else "draws"] += count
        comp_map[comp]["total"] += count

    results = list(comp_map.values())
    for r in results:
        r["winrate"] = round(r["wins"] / r["total"] * 100, 1) if r["total"] > 0 else 0
    return sorted(results, key=lambda x: x["total"], reverse=True)


def get_trends(session: Session, limit: int = 50) -> list[dict]:
    """Performance over time — SR and results for recent matches."""
    query = text("""
        SELECT
            m.id, m.played_at, m.result, m.sr_after, m.role,
            GROUP_CONCAT(ps.hero, ', ') as heroes
        FROM matches m
        LEFT JOIN player_stats ps ON ps.match_id = m.id
        GROUP BY m.id
        ORDER BY m.played_at DESC
        LIMIT :limit
    """)
    rows = session.exec(query, params={"limit": limit}).all()
    return [
        {
            "match_id": r[0],
            "played_at": r[1],
            "result": r[2],
            "sr": r[3],
            "role": r[4],
            "heroes": r[5],
        }
        for r in reversed(rows)
    ]


def get_map_stats(session: Session) -> list[dict]:
    """Per-map performance."""
    query = text("""
        SELECT
            m.map,
            COUNT(*) as games,
            SUM(CASE WHEN m.result = 'win' THEN 1 ELSE 0 END) as wins,
            SUM(CASE WHEN m.result = 'loss' THEN 1 ELSE 0 END) as losses,
            SUM(CASE WHEN m.result = 'draw' THEN 1 ELSE 0 END) as draws
        FROM matches m
        GROUP BY m.map
        ORDER BY games DESC
    """)
    rows = session.exec(query).all()
    return [
        {
            "map": r[0],
            "games": r[1],
            "wins": r[2],
            "losses": r[3],
            "draws": r[4],
            "winrate": round(r[2] / r[1] * 100, 1) if r[1] > 0 else 0,
        }
        for r in rows
    ]
