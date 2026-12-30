#!/usr/bin/env python3
"""Generate Xiaoxiao Neural MP3 audio editions for the latest 30 daily brief issues.

Runs inside GitHub Actions right before uploading the GitHub Pages artifact so
binary .mp3 files never bloat Git commit history. Existing unchanged issues
within the 30-day window reuse their already-published MP3 when available.
"""

from __future__ import annotations

import asyncio
import json
import os
import re
import subprocess
import sys
import urllib.error
import urllib.request
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
DOCS_DIR = REPO_ROOT / "docs"
ISSUES_DIR = DOCS_DIR / "issues"

MAX_AUDIO_ISSUES = int(os.environ.get("MAX_AUDIO_ISSUES", "30"))
TTS_VOICE = os.environ.get("TTS_VOICE", "zh-CN-XiaoxiaoNeural")
TTS_RATE = os.environ.get("TTS_RATE", "+4%")
SITE_BASE_URL = os.environ.get(
    "SITE_BASE_URL", "https://jameszhang81.github.io/TheGlobalBrief"
).rstrip("/")


def clean_speech_text(text: str) -> str:
    if not text:
        return ""
    s = str(text)
    s = re.sub(r"https?://\S+", "", s)
    s = s.replace("°C", "摄氏度").replace("℃", "摄氏度")
    s = re.sub(r"(-?\d+)\s*摄氏度\s*/\s*(-?\d+)\s*摄氏度", r"\1到\2摄氏度", s)
    s = re.sub(r"[*_`#<>]", "", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s


def build_broadcast_script(data: dict) -> str:
    parts: list[str] = []

    zh_date = clean_speech_text(data.get("zhDate") or data.get("date") or "")
    custom_focus = clean_speech_text(data.get("customFocus") or "")

    opening = f"欢迎收听每日简报，The Globe Daily Brief。今天是{zh_date}。"
    if custom_focus:
        opening += f"本期为特别专题：{custom_focus}。"
    parts.append(opening)

    lede = clean_speech_text(data.get("lede") or "")
    if lede:
        parts.append(f"首先来看今日要点。{lede}")

    weather = data.get("weather") or {}
    cities = weather.get("cities") if isinstance(weather, dict) else None
    if isinstance(cities, list) and cities:
        city_lines = []
        for c in cities:
            name = clean_speech_text(c.get("city") or "")
            cond = clean_speech_text(c.get("condition") or "")
            temp = clean_speech_text(c.get("temp") or "")
            if name and cond != "暂缺":
                city_lines.append(f"{name}，{cond}，{temp}")
        if city_lines:
            parts.append("接下来是六城当日天气预报。" + "；".join(city_lines) + "。")

    lead = data.get("lead") or {}
    lead_chunks = []
    standfirst = clean_speech_text(lead.get("standfirst") or "")
    if standfirst:
        lead_chunks.append(standfirst)
    for para in lead.get("paragraphs") or []:
        cleaned = clean_speech_text(para)
        if cleaned:
            lead_chunks.append(cleaned)
    analysis = lead.get("analysis")
    if isinstance(analysis, dict) and analysis.get("text"):
        media = clean_speech_text(analysis.get("media") or "权威媒体")
        atext = clean_speech_text(analysis.get("text") or "")
        lead_chunks.append(f"相关分析方面，{media}指出：{atext}")

    if lead_chunks:
        parts.append("第一部分，头版头条。" + " ".join(lead_chunks))

    side_items = lead.get("side_items") or []
    if side_items:
        side_texts = []
        for idx, item in enumerate(side_items, start=1):
            summary = clean_speech_text(item.get("summary_zh") or "")
            if summary:
                side_texts.append(f"头版次条第{idx}条：{summary}")
        if side_texts:
            parts.append(" ".join(side_texts))

    sections = data.get("sections") or {}

    def append_section(title: str, items: list, intro: str = "") -> None:
        texts = []
        if intro:
            texts.append(intro)
        for idx, item in enumerate(items or [], start=1):
            summary = clean_speech_text(item.get("summary_zh") or "")
            if summary:
                texts.append(f"第{idx}条：{summary}")
        if texts:
            parts.append(f"{title}。" + " ".join(texts))

    append_section("第二部分，地缘与国际", sections.get("geopolitics") or [])

    strip = data.get("markets_strip") or {}
    market_intro = ""
    strip_items = strip.get("items") or []
    valid_metrics = []
    for m in strip_items:
        mname = clean_speech_text(m.get("name") or "")
        mval = clean_speech_text(m.get("value") or "")
        mchg = clean_speech_text(m.get("change") or "")
        if mname and mval and mval != "暂缺":
            if mchg and mchg != "—":
                valid_metrics.append(f"{mname}报{mval}，变动{mchg}")
            else:
                valid_metrics.append(f"{mname}报{mval}")
    if valid_metrics:
        as_of = clean_speech_text(strip.get("as_of") or "最新收盘")
        market_intro = f"行情速览，{as_of}：" + "；".join(valid_metrics) + "。"

    append_section("第三部分，财经与市场", sections.get("markets") or [], market_intro)
    append_section("第四部分，科技与人工智能", sections.get("tech") or [])
    append_section("第五部分，社会与世界各地", sections.get("society") or [])

    parts.append("以上就是本期每日简报的全部内容，感谢您的收听，祝您今天愉快。")
    return "\n\n".join(parts)


def get_changed_issue_dates() -> set[str]:
    changed: set[str] = set()
    try:
        out = subprocess.check_output(
            ["git", "show", "--pretty=", "--name-only", "HEAD"],
            cwd=REPO_ROOT,
            text=True,
            stderr=subprocess.DEVNULL,
        )
        for line in out.splitlines():
            m = re.match(r"^docs/issues/(\d{4}-\d{2}-\d{2})/brief\.json$", line.strip())
            if m:
                changed.add(m.group(1))
    except Exception:
        pass
    return changed


def try_fetch_existing_mp3(date_str: str, dest: Path) -> bool:
    url = f"{SITE_BASE_URL}/issues/{date_str}/brief.mp3"
    req = urllib.request.Request(url, headers={"User-Agent": "TheGlobalBrief-AudioSync/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            if resp.status != 200:
                return False
            content = resp.read()
            if len(content) < 10_000:
                return False
            dest.write_bytes(content)
            return True
    except (urllib.error.URLError, TimeoutError, OSError):
        return False


async def synthesize_mp3(script_text: str, dest: Path) -> bool:
    try:
        import edge_tts  # type: ignore
    except ImportError:
        print("[WARN] edge-tts not installed; skipping MP3 synthesis.", file=sys.stderr)
        return False

    tmp_path = dest.with_suffix(".mp3.tmp")
    for attempt in range(1, 3):
        try:
            communicate = edge_tts.Communicate(
                text=script_text,
                voice=TTS_VOICE,
                rate=TTS_RATE,
            )
            await communicate.save(str(tmp_path))
            if tmp_path.exists() and tmp_path.stat().st_size > 10_000:
                tmp_path.replace(dest)
                return True
        except Exception as exc:
            print(f"[WARN] edge-tts attempt {attempt} failed for {dest.parent.name}: {exc}", file=sys.stderr)
            await asyncio.sleep(2 * attempt)
        finally:
            if tmp_path.exists():
                try:
                    tmp_path.unlink()
                except OSError:
                    pass
    return False


async def main() -> int:
    if not ISSUES_DIR.exists():
        print("No docs/issues directory found; skipping audio build.")
        return 0

    issue_dirs = sorted(
        [
            d
            for d in ISSUES_DIR.iterdir()
            if d.is_dir() and re.fullmatch(r"\d{4}-\d{2}-\d{2}", d.name) and (d / "brief.json").exists()
        ],
        key=lambda d: d.name,
        reverse=True,
    )

    recent_dirs = issue_dirs[:MAX_AUDIO_ISSUES]
    if not recent_dirs:
        print("No brief.json issues found; skipping audio build.")
        return 0

    changed_dates = get_changed_issue_dates()
    force_all = os.environ.get("FORCE_REBUILD_AUDIO", "").strip() == "1"

    print(f"Building audio for up to {len(recent_dirs)} recent issue(s) (voice={TTS_VOICE}, rate={TTS_RATE})...")

    for idx, issue_dir in enumerate(recent_dirs):
        date_str = issue_dir.name
        mp3_path = issue_dir / "brief.mp3"
        json_path = issue_dir / "brief.json"

        must_rebuild = force_all or (date_str in changed_dates) or (idx == 0 and not try_fetch_existing_mp3(date_str, mp3_path))
        if not must_rebuild:
            if mp3_path.exists() and mp3_path.stat().st_size > 10_000:
                print(f"[KEEP] {date_str}: reused published MP3 ({mp3_path.stat().st_size // 1024} KB)")
                continue
            if try_fetch_existing_mp3(date_str, mp3_path):
                print(f"[REUSE] {date_str}: fetched existing MP3 ({mp3_path.stat().st_size // 1024} KB)")
                continue

        try:
            data = json.loads(json_path.read_text(encoding="utf-8"))
        except Exception as exc:
            print(f"[WARN] Could not parse {json_path}: {exc}", file=sys.stderr)
            continue

        script_text = build_broadcast_script(data)
        ok = await synthesize_mp3(script_text, mp3_path)
        if ok:
            print(f"[OK] {date_str}: synthesized MP3 ({mp3_path.stat().st_size // 1024} KB, {len(script_text)} chars)")
        else:
            print(f"[SKIP] {date_str}: MP3 unavailable (browser TTS fallback will handle playback)")

    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
