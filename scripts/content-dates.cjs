const { spawnSync } = require("node:child_process");
const { existsSync, readFileSync, statSync } = require("node:fs");

function git(...args) {
  const result = spawnSync("git", args, { encoding: "utf8", maxBuffer: 8 * 1024 * 1024 });
  return result.status === 0 ? result.stdout : "";
}

function loadContentDates(paths) {
  const changed = new Set([
    ...git("diff", "HEAD", "--name-only", "-z", "--", ...paths).split("\0"),
    ...git("ls-files", "--others", "--exclude-standard", "-z", "--", ...paths).split("\0"),
  ]);
  const shallowFile = git("rev-parse", "--git-path", "shallow").trim();
  const boundaries = new Set(shallowFile && existsSync(shallowFile)
    ? readFileSync(shallowFile, "utf8").trim().split(/\s+/)
    : []);
  const committed = new Map();
  let date;
  // At a shallow boundary Git reports every file as an addition. Those dates
  // cannot tell us which pages that commit actually changed.
  for (const line of git("log", "--no-renames", "--format=@%H %cs", "--name-only", "--", ...paths).split(/\r?\n/)) {
    if (line.startsWith("@")) {
      const [sha, day] = line.slice(1).split(" ");
      date = boundaries.has(sha) ? undefined : day;
    } else if (line && date && !committed.has(line)) {
      committed.set(line, date);
    }
  }

  return (files, ...editorialDates) => {
    const revisionDates = files.map((file) => changed.has(file) && existsSync(file)
      ? statSync(file).mtime.toISOString().slice(0, 10)
      : committed.get(file));
    return [...editorialDates, ...revisionDates]
      .filter((value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value))
      .sort()
      .at(-1);
  };
}

module.exports = { loadContentDates };
