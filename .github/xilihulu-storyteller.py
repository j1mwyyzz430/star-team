from collections import defaultdict
from difflib import SequenceMatcher
from functools import lru_cache, partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import io
import json
import re
import sys
import unicodedata

BOOK = Path("ebooks/xilihulu")
INDEX = BOOK / "index.html"
CUE_PATTERN = r"^(    const WORD_CUES = )(.+);$"
REPORT = Path(".github/xilihulu-alignment-report.json")


def book_data():
    html = INDEX.read_text(encoding="utf-8")
    pages = json.loads(re.search(r"^    const PAGES = (.+);$", html, re.M)[1])
    cues = json.loads(re.search(CUE_PATTERN, html, re.M)[2])
    return html, pages, cues


def align_chapter(chapter, output):
    from faster_whisper import WhisperModel
    from opencc import OpenCC

    _, pages, seed = book_data()
    converter = OpenCC("t2s")
    spelling = str.maketrans({"唏": "稀", "哩": "里", "裏": "里", "喲": "唷", "哟": "唷"})

    @lru_cache(maxsize=None)
    def normalize(char):
        value = unicodedata.normalize("NFKC", char)
        value = converter.convert(value).translate(spelling).lower()
        return value if len(value) == 1 and value.isalnum() else ""

    expected, coordinates = [], []
    for index, page in enumerate(pages):
        if page["type"] != "story" or page["chapterId"] != chapter:
            continue
        for offset, char in enumerate("".join(page["paragraphs"])):
            unit = normalize(char)
            if unit:
                expected.append(unit)
                coordinates.append((index, offset))
    assert expected

    model = WhisperModel("large-v3-turbo", device="cpu", compute_type="int8", cpu_threads=4)

    def read_recording(language=None):
        track = str(BOOK / "audio" / f"storyteller-{chapter:02d}.mp3")
        segments, info = model.transcribe(
            track, language=language, task="transcribe", beam_size=4,
            word_timestamps=True, condition_on_previous_text=False,
            vad_filter=True, vad_parameters={"min_silence_duration_ms": 400, "speech_pad_ms": 180},
            initial_prompt="唏哩呼嚕。豬爸爸、豬媽媽、大狼先生、八哥小姐、月牙熊。",
        )
        detected, times = [], []
        for segment in segments:
            for word in segment.words or ():
                units = [unit for char in word.word if (unit := normalize(char))]
                if not units or word.start is None or word.end is None:
                    continue
                start, end = word.start * 1000, word.end * 1000
                width = max(1, end - start) / len(units)
                for i, unit in enumerate(units):
                    detected.append(unit)
                    times.append((start + width * i, start + width * (i + 1)))

        matcher = SequenceMatcher(None, expected, detected, autojunk=False)
        anchor = {}
        equivalent = {}
        for op, a, b, c, d in matcher.get_opcodes():
            l = b - a
            if op == "equal":
                anchor.update((a + k, times[c + k]) for k in range(l))
            elif op == "replace" and l == d - c and l <= 10:
                equivalent.update((a + k, times[c + k]) for k in range(l))
        first = min(anchor, default=len(expected))
        last = max(anchor, default=-1)
        missing = max((b - a for op, a, b, _, _ in matcher.get_opcodes() if op != "equal"), default=0)
        return {"lang": info.language, "duration": round(info.duration * 1000),
                "anchors": anchor, "equivalent": equivalent, "first": first, "last": last, "missing": missing,
                "similarity": len(anchor) / len(expected)}

    result = read_recording()
    if result["similarity"] < .87 or result["missing"] > 28:
        alternate = "yue" if result["lang"] != "yue" else "zh"
        fallback = read_recording(alternate)
        if fallback["similarity"] > result["similarity"]:
            result = fallback

    duration = result["duration"]
    ratio = result["similarity"]
    report = {"chapter": chapter, "language": result["lang"], "durationMs": duration,
              "expectedChars": len(expected), "matchedChars": len(result["anchors"]),
              "maxUnmatchedChars": result["missing"], "firstMatchedIndex": result["first"],
              "lastMatchedIndex": result["last"]}
    print(json.dumps(report, ensure_ascii=False), flush=True)
    if not (ratio >= .84 and result["first"] <= 10 and len(expected)-result["last"] <= 12 and result["missing"] <= 44):
        raise SystemExit("Chapter needs another timing pass before publication.")

    matched = defaultdict(int)
    totals = defaultdict(int)
    for i, (page, _) in enumerate(coordinates):
        totals[page] += 1
        if i in result["anchors"]:
            matched[page] += 1
    if any(matched[p] / total < .72 for p, total in totals.items()):
        raise SystemExit("A page has too few independently recognized characters for a safe automatic turn.")

    timings = {**result["equivalent"], **result["anchors"]}
    known = sorted(timings)
    for left, right in zip([-1, *known], [*known, len(expected)]):
        missing = right-left-1
        if not missing:
            continue
        a = timings[left][1] if left >= 0 else max(0, timings[right][0] - missing * 170)
        b = timings[right][0] if right < len(expected) else min(duration, a + missing * 200)
        width = max(missing, b-a)/missing
        for step in range(missing):
            timings[left+step+1] = (a+width*step, a+width*(step+1))

    by_position = {key: timings[i] for i, key in enumerate(coordinates)}
    language_key = "cantonese" if result["lang"] == "yue" else "mandarin"
    guides = seed[language_key][str(chapter)]
    cues = []
    for _, _, page, first, end in guides:
        spoken = [by_position[page, i] for i in range(first, end) if (page, i) in by_position]
        if not spoken:
            continue
        start_ms = round(spoken[0][0])
        stop_ms = round(spoken[-1][1])
        start_ms = max(0 if not cues else cues[-1][0] + 1, start_ms)
        if start_ms >= duration:
            raise SystemExit("The final timestamp is outside the recording.")
        stop_ms = min(duration, max(start_ms + 1, stop_ms))
        cues.append([start_ms, stop_ms, page, first, end])
    for i, cue in enumerate(cues[:-1]):
        cue[1] = min(cue[1], cues[i+1][0])
    assert {c[2] for c in cues} == set(totals)
    report["pageStartsMs"] = {str(pages[i]["pageNum"]): next(c[0] for c in cues if c[2] == i)
                              for i in sorted(totals)}
    report["cueCount"] = len(cues)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps({"report": report, "cues": cues}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def install_reader(inputs):
    html, pages, all_cues = book_data()
    assert "storyteller" not in all_cues and len(list(inputs.glob("*.json"))) == 8
    all_cues["storyteller"] = {}
    reports = []
    for chapter in range(1, 9):
        data = json.loads((inputs / f"{chapter:02d}.json").read_text(encoding="utf-8"))
        info, cues = data["report"], data["cues"]
        assert chapter == info["chapter"]
        expected_pages = {i for i,p in enumerate(pages) if p["type"] == "story" and p["chapterId"] == chapter}
        assert {c[2] for c in cues} == expected_pages
        assert all(0 <= row[0] < row[1] <= info["durationMs"] and row[3] < row[4] <= len("".join(pages[row[2]]["paragraphs"])) for row in cues)
        assert all(first[1] <= second[0] for first, second in zip(cues, cues[1:]))
        assert (BOOK / "audio" / f"storyteller-{chapter:02d}.mp3").stat().st_size > 10000
        all_cues["storyteller"][str(chapter)] = cues
        reports.append(info)

    def change(old, new):
        nonlocal html
        assert html.count(old) == 1, old
        html = html.replace(old, new, 1)

    packed = json.dumps(all_cues, ensure_ascii=False, separators=(",", ":"))
    html, changed = re.subn(CUE_PATTERN, lambda m: m[1] + packed + ";", html, flags=re.M)
    assert changed == 1
    option = '        <option value="device">裝置語音（系統）</option>'
    change(option, '        <option value="storyteller">說書人</option>\n' + option)
    change("    const TOTAL_STORY_PAGES = 55;", """    const TOTAL_STORY_PAGES = 55;
    const audioVoiceNames = { cantonese: '粵語說書', mandarin: '普通話說書', storyteller: '說書人' };""")
    change("const modeLabel = voiceMode === 'mandarin' ? '普通話說書' : '粵語說書';",
           "const modeLabel = audioVoiceNames[voiceMode];")
    change("audioStatus.textContent = voiceMode === 'mandarin' ? '已切換為普通話說書（AI）' : '已切換為粵語說書（AI）';",
           "audioStatus.textContent = '已切換為' + audioVoiceNames[voiceMode] + (voiceMode === 'storyteller' ? '' : '（AI）');")
    INDEX.write_text(html, encoding="utf-8")
    REPORT.write_text(json.dumps(reports, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


class MediaServer(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def send_head(self):
        path = Path(self.translate_path(self.path))
        header = self.headers.get("Range")
        if path.suffix != ".mp3" or not path.is_file() or not header:
            return super().send_head()
        request = re.fullmatch(r"bytes=(\d+)-(\d*)", header)
        if not request:
            return super().send_head()
        size = path.stat().st_size
        first = int(request[1])
        last = min(size-1, int(request[2])) if request[2] else size-1
        if not 0 <= first <= last:
            self.send_error(416)
            return None
        self.send_response(206)
        self.send_header("Content-Type", "audio/mpeg")
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Range", f"bytes {first}-{last}/{size}")
        self.send_header("Content-Length", str(last-first+1))
        self.end_headers()
        with path.open("rb") as stream:
            stream.seek(first)
            return io.BytesIO(stream.read(last-first+1))


def browser_check():
    from playwright.sync_api import sync_playwright

    handler = partial(MediaServer, directory=BOOK.resolve())
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            page = browser.new_page(viewport={"width": 393, "height": 740}, is_mobile=True, has_touch=True)
            page.route("https://fonts.**/*", lambda route: route.abort())
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto(f"http://127.0.0.1:{server.server_port}/", wait_until="domcontentloaded")
            page.locator("#voiceModeSelect").select_option("storyteller")
            page.locator("#playBtn").tap()
            page.wait_for_function("""() => audioEl.currentSrc.endsWith('storyteller-01.mp3')
                && !audioEl.paused && !!document.querySelector('.ch-active')""")
            page.evaluate("audioEl.currentTime = WORD_CUES.storyteller[1].find(c => c[2] === 3)[0] / 1000 + 0.02")
            page.wait_for_function("PAGES[currentIndex].pageNum === 2 && !!document.querySelector('.ch-active')")
            page.evaluate("audioEl.currentTime = audioEl.duration - 0.12")
            page.wait_for_function("""() => audioEl.currentSrc.endsWith('storyteller-02.mp3')
                && !audioEl.paused && PAGES[currentIndex].pageNum === 7 && !!document.querySelector('.ch-active')""")
            page.locator("#voiceModeSelect").select_option("cantonese")
            page.wait_for_function("""() => audioEl.currentSrc.endsWith('cantonese-02.mp3')
                && !audioEl.paused && !!document.querySelector('.ch-active')""")
            page.locator("#voiceModeSelect").select_option("mandarin")
            page.wait_for_function("""() => audioEl.currentSrc.endsWith('mandarin-02.mp3')
                && !audioEl.paused && !!document.querySelector('.ch-active')""")
            assert not errors, errors
            browser.close()
    print("Mobile reader passed narrator playback, highlighting, in-chapter turn, next chapter and both existing recordings.")


if __name__ == "__main__":
    task = sys.argv[1]
    if task == "align":
        align_chapter(int(sys.argv[2]), Path(sys.argv[3]))
    elif task == "integrate":
        install_reader(Path(sys.argv[2]))
    elif task == "check":
        browser_check()
    else:
        raise SystemExit("Unsupported task.")
