"""Read note text from a specified shared package or the local A1 deck. No card updates."""
from contextlib import closing
from html.parser import HTMLParser
from pathlib import Path
import json
import re
import sqlite3
import sys
import unicodedata
import zipfile


class Text(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
        self.skip = False

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style"):
            self.skip = True
        if tag in ("br", "p", "div", "li"):
            self.parts.append("\n")

    def handle_endtag(self, tag):
        if tag in ("script", "style"):
            self.skip = False

    def handle_data(self, data):
        if not self.skip:
            self.parts.append(data)


def lines(html):
    parser = Text()
    parser.feed(re.sub(r"\[sound:[^\]]+\]", "", html, flags=re.I))
    parser.close()
    clean = unicodedata.normalize("NFC", "".join(parser.parts))
    return [" ".join(line.split()) for line in clean.splitlines() if line.strip()]


def entry(note_id, tags, raw, names):
    fields = raw.split("\x1f")
    if len(fields) != len(names):
        raise ValueError(f"Unexpected number of fields in note {note_id}")
    values = dict(zip(names, fields))
    if "Front" in values and "Back" in values:
        german = lines(values["Back"])
        label = german[0] if german else ""
        notes = " ".join(german[1:])
        meaning = " ".join(lines(values["Front"]))
        topic = " · ".join(tag.replace("-", " ") for tag in tags.split() if tag != "leech")
    elif "GermanWord" in values and "Translation" in values:
        label = " ".join(lines(values["GermanWord"]))
        meaning = " ".join(lines(values["Translation"]))
        topic = " ".join(lines(values.get("LessonTitle", "")))
        notes = " ".join(lines(values.get("Notes", "")))
    else:
        raise ValueError(f"Unsupported field mapping for note {note_id}")
    return dict(id=str(note_id), label=label.replace("|", ""), meaning=meaning,
                topic=topic or "General", notes=notes)


def package_notes(path):
    # Only open the collection, never extract media, templates or arbitrary paths.
    with zipfile.ZipFile(path) as archive:
        name = next((key for key in ("collection.anki21b", "collection.anki21", "collection.anki2")
                     if key in archive.namelist()), None)
        if not name:
            raise ValueError("No Anki collection found in package")
        with archive.open(name) as stream:
            if name.endswith("21b"):
                from compression import zstd
                stream = zstd.open(stream, "rb")
            limit = 64 * 1024 * 1024
            data = stream.read(limit + 1)
            if len(data) > limit:
                raise ValueError("Collection exceeds 64 MiB text database limit")
    with closing(sqlite3.connect(":memory:")) as db:
        db.deserialize(data)
        db.execute("PRAGMA trusted_schema=OFF")
        db.execute("PRAGMA query_only=ON")
        if db.execute("SELECT 1 FROM sqlite_schema WHERE name='fields'").fetchone():
            mappings = db.execute("SELECT ntid, name FROM fields ORDER BY ntid, ord")
        else:
            mappings = db.execute("""
                SELECT cast(m.key AS INTEGER), json_extract(f.value, '$.name')
                FROM col, json_each(col.models) m, json_each(m.value, '$.flds') f
                ORDER BY 1, json_extract(f.value, '$.ord')
            """)
        fields = {}
        for mid, field in mappings:
            fields.setdefault(mid, []).append(field)
        return [entry(nid, tags, raw, fields[mid])
                for nid, mid, tags, raw in db.execute("SELECT id, mid, tags, flds FROM notes ORDER BY id")]


def local_a1():
    path = Path.home() / "Library/Application Support/Anki2/User 1/collection.anki2"
    with closing(sqlite3.connect(path.as_uri() + "?mode=ro&immutable=1", uri=True)) as db:
        return [entry(nid, tags, raw, ["Front", "Back"]) for nid, tags, raw in db.execute("""
            SELECT DISTINCT n.id, n.tags, n.flds FROM notes n
            JOIN cards c ON n.id = c.nid JOIN decks d ON d.id = c.did
            WHERE d.name COLLATE BINARY = 'DW Nicos Weg A1' ORDER BY n.id
        """)]


if __name__ == "__main__":
    entries = local_a1() if sys.argv[1] == "--local-a1" else package_notes(sys.argv[1])
    json.dump(entries, sys.stdout, ensure_ascii=False)
