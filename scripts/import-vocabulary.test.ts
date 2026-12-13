import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";
import { expect, it } from "vitest";
import { deckSchema } from "../src/lib/schemas/vocabulary-deck";

const tsx = createRequire(import.meta.url).resolve("tsx");
const cli = join(import.meta.dirname, "import-vocabulary.ts");

it("imports a synthetic Front/Back package, ignores media and validates before replacement", () => {
  const cwd = mkdtempSync(join(tmpdir(), "sprechklar-deck-"));
  try {
    execFileSync("python3", ["-c", String.raw`
import json, sqlite3, zipfile
db = sqlite3.connect("collection.anki2")
db.execute("create table col (models text)")
fields = [dict(ord=0, name="Front"), dict(ord=1, name="Back")]
db.execute("insert into col values (?)", (json.dumps({"1":dict(flds=fields)}),))
db.execute("create table notes (id integer, mid integer, tags text, flds text)")
db.execute("insert into notes values (8,1,' leech im-cafe ',?)",
           ('<b>to ask</b><img src="8.jpg">\x1f[sound:voice.mp3]nach|fragen<br>fragt nach',))
db.commit()
db.close()
with zipfile.ZipFile("example.apkg","w") as archive:
    archive.write("collection.anki2")
`], { cwd });
    const run = () => execFileSync(process.execPath, ["--import", tsx, cli, "A2", "example.apkg"], { cwd, stdio: "pipe" });
    run();
    run();
    const read = () => deckSchema.parse(JSON.parse(readFileSync(join(cwd, "data/A2.json"), "utf8")));
    const imported = read();
    expect(imported.entries).toEqual([{ id: "8", label: "nachfragen", meaning: "to ask", notes: "fragt nach", topic: "im cafe" }]);
    execFileSync("python3", ["-c", "open('example.apkg','wb').close()"], { cwd });
    expect(run).toThrow();
    expect(read()).toEqual(imported);
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
});

it("imports a synthetic compressed GermanWord/Translation collection", ({ skip }) => {
  const modern = execFileSync("python3", ["-c", "import sys;print(int(sys.version_info >= (3,14)))"], { encoding: "utf8" });
  if (!Number(modern)) skip("Python 3.14+ required for Zstandard");
  const output = execFileSync("python3", ["-c", String.raw`
from compression import zstd
import sqlite3, tempfile, zipfile, json, runpy, sys
read = runpy.run_path(sys.argv[1])["package_notes"]
with tempfile.NamedTemporaryFile() as temp:
    db = sqlite3.connect(":memory:")
    db.execute("create table fields(ntid integer, ord integer, name text)")
    db.executemany("insert into fields values(1,?,?)", enumerate(["GermanWord","Translation","LessonTitle","Notes"]))
    db.execute("create table notes(id integer, mid integer, tags text, flds text)")
    db.execute("insert into notes values(10,1,'',?)", ("Öl\x1fFett &amp; Flüssigkeit\x1fEssen\x1f<i>nur Singular</i>",))
    with zipfile.ZipFile(temp.name,"w") as archive:
        archive.writestr("collection.anki21b",zstd.compress(db.serialize()))
    print(json.dumps(read(temp.name)))
`, join(import.meta.dirname, "anki-text.py")], { encoding: "utf8" });
  const result = deckSchema.parse({ source: "Test", entries: JSON.parse(output) });
  expect(result.entries).toEqual([{ id: "10", label: "Öl", meaning: "Fett & Flüssigkeit", topic: "Essen", notes: "nur Singular" }]);
});
