import re
from datetime import datetime
from pathlib import Path

from PIL import Image


def preprocess_image(image_path: str) -> Image.Image:
    """Load and preprocess screenshot for OCR: grayscale + contrast boost."""
    img = Image.open(image_path)
    img = img.convert("L")  # grayscale
    # Simple threshold to improve OCR on game UI
    img = img.point(lambda x: 0 if x < 140 else 255, "1")
    return img


def parse_screenshot(image_path: str) -> dict:
    """
    Parse an Overwatch post-match screenshot using EasyOCR.
    Returns structured match data extracted from the scoreboard.
    """
    try:
        import easyocr
        reader = easyocr.Reader(["en"], gpu=False)
        results = reader.readtext(image_path, detail=1)
        raw_texts = [text for (_, text, conf) in results]
    except ImportError:
        # Fallback to pytesseract
        import pytesseract
        img = preprocess_image(image_path)
        raw_text = pytesseract.image_to_string(img)
        raw_texts = raw_text.split("\n")

    full_text = " ".join(raw_texts).upper()

    # Extract result
    result = "unknown"
    if "VICTORY" in full_text:
        result = "win"
    elif "DEFEAT" in full_text:
        result = "loss"
    elif "DRAW" in full_text:
        result = "draw"

    # Extract map name from known Overwatch maps
    known_maps = [
        "KING'S ROW", "NUMBANI", "HOLLYWOOD", "EICHENWALDE", "BLIZZARD WORLD",
        "DORADO", "HAVANA", "JUNKERTOWN", "RIALTO", "ROUTE 66",
        "WATCHPOINT: GIBRALTAR", "HANAMURA", "TEMPLE OF ANUBIS", "VOLSKAYA INDUSTRIES",
        "HORIZON LUNAR COLONY", "PARIS", "ILIOS", "LIJIANG TOWER", "NEPAL",
        "OASIS", "BUSAN", "AYUTTHAYA", "CIRCUIT ROYAL", "MIDTOWN",
        "PARAISO", "NEW QUEEN STREET", "COLOSSEO", "ESPERANCA",
        "ANTARCTIC PENINSULA", "SAMOA", "SURAVASA", "SHAMBALI MONASTERY",
        "NEW JUNK CITY", "HANAOKA", "THRONE OF ANUBIS", "RUNASAPI",
    ]
    map_name = "Unknown"
    for m in known_maps:
        if m in full_text:
            map_name = m.title()
            break

    # Extract hero names from known roster
    known_heroes = [
        "ANA", "ASHE", "BAPTISTE", "BASTION", "BRIGITTE", "CASSIDY",
        "D.VA", "DOOMFIST", "ECHO", "GENJI", "HANZO", "ILLARI",
        "JUNKER QUEEN", "JUNKRAT", "KIRIKO", "LIFEWEAVER", "LUCIO",
        "MAUGA", "MEI", "MERCY", "MOIRA", "ORISA", "PHARAH",
        "RAMATTRA", "REAPER", "REINHARDT", "ROADHOG", "SIGMA",
        "SOJOURN", "SOLDIER: 76", "SOMBRA", "SYMMETRA", "TORBJORN",
        "TRACER", "VENTURE", "WIDOWMAKER", "WINSTON", "WRECKING BALL",
        "ZARYA", "ZENYATTA", "HAZARD", "JUNO",
    ]
    heroes_found = []
    for h in known_heroes:
        if h in full_text:
            heroes_found.append(h.title())

    # Extract numbers that look like stats (4+ digit numbers for damage/healing)
    numbers = [int(n) for n in re.findall(r"\b(\d{3,6})\b", full_text)]

    # Extract SR if visible (typically 4-digit number near "SR" or specific range)
    sr_values = [n for n in numbers if 500 <= n <= 5000]

    # Determine role from hero
    tank_heroes = {"D.Va", "Doomfist", "Junker Queen", "Mauga", "Orisa", "Ramattra",
                   "Reinhardt", "Roadhog", "Sigma", "Winston", "Wrecking Ball", "Zarya", "Hazard"}
    support_heroes = {"Ana", "Baptiste", "Brigitte", "Illari", "Kiriko", "Lifeweaver",
                      "Lucio", "Mercy", "Moira", "Zenyatta", "Juno"}

    role = "damage"
    if heroes_found:
        if heroes_found[0] in tank_heroes:
            role = "tank"
        elif heroes_found[0] in support_heroes:
            role = "support"

    # Build stats from extracted numbers (best-effort mapping)
    damage = 0
    healing = 0
    eliminations = 0
    deaths = 0
    if len(numbers) >= 4:
        # Heuristic: largest numbers are likely damage/healing
        sorted_nums = sorted(numbers, reverse=True)
        damage = sorted_nums[0] if sorted_nums else 0
        healing = sorted_nums[1] if len(sorted_nums) > 1 and role == "support" else 0
        # Smaller numbers are likely elims/deaths
        small_nums = [n for n in numbers if n < 100]
        eliminations = small_nums[0] if small_nums else 0
        deaths = small_nums[1] if len(small_nums) > 1 else 0

    return {
        "match": {
            "played_at": datetime.utcnow().isoformat(),
            "map": map_name,
            "mode": "competitive",
            "result": result,
            "sr_before": sr_values[0] if len(sr_values) >= 2 else None,
            "sr_after": sr_values[1] if len(sr_values) >= 2 else (sr_values[0] if sr_values else None),
            "role": role,
        },
        "player_stats": [
            {
                "hero": heroes_found[0] if heroes_found else "Unknown",
                "eliminations": eliminations,
                "deaths": deaths,
                "damage": damage,
                "healing": healing,
                "assists": 0,
                "time_played": 0,
            }
        ],
        "raw_text": raw_texts,
    }
