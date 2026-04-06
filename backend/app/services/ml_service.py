import httpx
from sqlmodel import Session, text

OLLAMA_URL = "http://localhost:11434/api/generate"
DEFAULT_MODEL = "llama3"


def build_context(session: Session, num_matches: int = 20) -> str:
    """Build a stats context string from recent matches for the LLM prompt."""
    query = text("""
        SELECT
            m.played_at, m.map, m.mode, m.result, m.role, m.sr_after,
            ps.hero, ps.eliminations, ps.deaths, ps.damage, ps.healing, ps.assists
        FROM matches m
        JOIN player_stats ps ON ps.match_id = m.id
        ORDER BY m.played_at DESC
        LIMIT :limit
    """)
    rows = session.exec(query, params={"limit": num_matches}).all()

    if not rows:
        return "No match data available yet."

    lines = ["Recent match history:"]
    for r in rows:
        lines.append(
            f"- {r[0]} | {r[4]} on {r[6]} | {r[1]} ({r[2]}) | {r[3].upper()} | "
            f"SR:{r[5] or 'N/A'} | E:{r[7]} D:{r[8]} DMG:{r[9]} HEAL:{r[10]} AST:{r[11]}"
        )

    # Add aggregate summary
    summary_query = text("""
        SELECT
            COUNT(*) as total,
            SUM(CASE WHEN result = 'win' THEN 1 ELSE 0 END) as wins,
            ROUND(AVG(sr_after), 0) as avg_sr
        FROM matches
    """)
    summary = session.exec(summary_query).first()
    total, wins, avg_sr = summary[0], summary[1], summary[2]
    winrate = round(wins / total * 100, 1) if total > 0 else 0

    lines.append(f"\nOverall: {total} games, {winrate}% winrate, avg SR: {avg_sr or 'N/A'}")
    return "\n".join(lines)


async def get_coaching_response(session: Session, question: str, num_matches: int = 20) -> dict:
    """Send match context + user question to Ollama and return coaching response."""
    context = build_context(session, num_matches)

    prompt = f"""You are an expert Overwatch 2 coach analyzing a player's match history.
Based on the following data, provide specific, actionable coaching advice.

{context}

Player's question: {question}

Provide your analysis with:
1. Direct answer to the question
2. Patterns you notice (good and bad)
3. Specific, actionable suggestions for improvement
"""

    try:
        async with httpx.AsyncClient(timeout=120.0) as client:
            response = await client.post(
                OLLAMA_URL,
                json={
                    "model": DEFAULT_MODEL,
                    "prompt": prompt,
                    "stream": False,
                },
            )
            response.raise_for_status()
            data = response.json()
            return {
                "answer": data.get("response", "No response from model."),
                "context_matches": num_matches,
            }
    except httpx.ConnectError:
        return {
            "answer": "Could not connect to Ollama. Make sure it's running on localhost:11434. "
                      "Install from https://ollama.ai and run: ollama run llama3",
            "context_matches": 0,
        }
    except Exception as e:
        return {
            "answer": f"Error communicating with Ollama: {str(e)}",
            "context_matches": 0,
        }
