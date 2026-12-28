"""Create a voice track and synchronized transparent 30 fps caption strip."""
import json
import math
import re
import sys
from pathlib import Path

import edge_tts
from PIL import Image, ImageDraw, ImageFont

FPS = 30
FONT = Path(__file__).resolve().parents[1] / "fonts" / "Inter.ttf"
DOMAIN = ["Fictional", "Rookie", "Cards", ".", "com"]


def narrate(text, voice, rate, path):
    # Speech aliases must never change the spelling in the caption track.
    aliases = {"holo": "ho low", "obi-wan": "Obi Wahn", "kenobi": "Kenohbi"}
    pattern = re.compile(r"\b(?:holo|Obi-Wan|Kenobi)\b(?![’']s\b)", re.I)
    spoken = pattern.sub(lambda m: aliases[m.group().lower()], text)
    speech = edge_tts.Communicate(spoken, voice=voice, rate=rate, boundary="WordBoundary")
    words = []
    with path.open("wb") as audio:
        for event in speech.stream_sync():
            if event["type"] == "audio":
                audio.write(event["data"])
            elif event["type"] == "WordBoundary":
                start = event["offset"] / 1e7
                words.append(dict(text=event["text"], start=start, end=start + event["duration"]/1e7))
    if not words:
        raise ValueError("No word timestamps received")
    if spoken != text:
        # Merge only the boundaries corresponding to a substituted word.
        for match in pattern.finditer(text):
            expected = normalized(aliases[match.group().lower()])
            offset = len(normalized(text[:match.start()]))
            i = 0
            while i < len(words) and offset > 0:
                offset -= len(normalized(words[i]["text"]))
                i += 1
            end = i
            syllables = ""
            while end < len(words) and len(syllables) < len(expected):
                syllables += normalized(words[end]["text"])
                end += 1
            if offset or syllables != expected:
                raise ValueError(f"Unexpected speech boundaries for {match.group()}")
            words[i:end] = [dict(text=match.group(), start=words[i]["start"], end=words[end-1]["end"])]
    return words


def normalized(s):
    return ''.join(c for c in s.casefold() if c.isalnum())


def split_at_boundaries(words, phrases):
    groups, pos = [], 0
    for phrase in phrases:
        target = normalized(phrase)
        start = pos
        current = ""
        while pos < len(words) and len(current) < len(target):
            current += normalized(words[pos]["text"])
            pos += 1
        if current != target or start == pos:
            raise ValueError(f"Cannot match speech boundaries for {phrase!r}")
        groups.append(words[start:pos])
    if pos != len(words):
        raise ValueError("Some words are missing from the caption plan")
    return groups


def automatic_groups(sentences):
    for sentence in sentences:
        domain = [w["text"].lower() for w in sentence[-5:]] == ["fictional", "rookie", "cards", "dot", "com"]
        remaining = sentence[:-5] if domain else sentence
        while remaining:
            count = 2 if len(remaining) == 4 else 3
            yield remaining[:count]
            remaining = remaining[count:]
        if domain:
            yield sentence[-5:]


def layout(group):
    tokens = [w["text"] for w in group]
    domain = " ".join(tokens).lower() == "fictional rookie cards dot com"
    pieces = DOMAIN if domain else [s.upper() for s in tokens]
    joiner = "" if domain else " "
    text = joiner.join(pieces)
    for size in range(62, 19, -2):
        font = ImageFont.truetype(FONT, size)
        font.set_variation_by_axes([14, 700])
        width = font.getlength(text)
        if width <= 932:
            break
    left = (1080-width)/2
    base = Image.new("RGBA", (1080,220))
    draw = ImageDraw.Draw(base)
    draw.rounded_rectangle((left-32,57,1080-left+32,163), 19, fill=(12,12,14,238), outline=(247,183,13,160), width=2)
    draw.text((540,110), text, anchor="mm", font=font, fill="white")
    gold = base.copy()
    ImageDraw.Draw(gold).text((540,110), text, anchor="mm", font=font, fill="#ffbd38")
    spans = []
    for i,w in enumerate(group):
        right = left + font.getlength(joiner.join(pieces[:i+1]))
        spans.append((w["start"], w["end"], right-font.getlength(pieces[i]), right))
    return base,gold,spans


def render(groups, out, duration):
    layers = [layout(g) for g in groups]
    blank = Image.new("RGBA",(1080,220))
    idx = 0
    for frame in range(math.ceil(duration*FPS)):
        t = (frame+0.5)/FPS
        while idx+1<len(groups) and t >= groups[idx+1][0]["start"]:
            idx += 1
        base,gold,spans = layers[idx]
        img = base.copy()
        if t < groups[0][0]["start"]:
            img = blank
        else:
            for start,end,left,right in spans:
                if t < start:
                    break
                x = round(left+(right-left)*min(1,(t-start)/max(.001,end-start)))
                img.paste(gold.crop((0,0,x,220)),(0,0))
                if t < end:
                    break
        img.save(out/f'fill-{frame:04}.png', compress_level=1)


if __name__ == "__main__":
    folder = Path(sys.argv[1])
    if sys.argv[2] == "render":
        render(json.loads((folder/'words.json').read_text()), folder, float(sys.argv[3]))
    else:
        text, voice, rate, phrases = json.load(sys.stdin)
        words = narrate(text, voice, rate, folder/'voice-raw.mp3')
        sentences = split_at_boundaries(words, re.split(r'(?<=[.!?])\s+',text))
        groups = split_at_boundaries(words,phrases) if phrases else list(automatic_groups(sentences))
        (folder/'words.json').write_text(json.dumps(groups))
        print(json.dumps([dict(start=g[0]["start"],end=g[-1]["end"],text=" ".join(w["text"] for w in g)) for g in sentences]))
