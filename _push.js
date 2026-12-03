const fs = require("fs");
const https = require("https");
const path = require("path");

const ROOT = "C:/Users/ah38475/agent/work/weak-spot";
const TOKEN = fs.readFileSync("C:/Users/ah38475/agent/work/.gh-token", "utf8").trim();
const OWNER = "MrKetchup1st";
const REPO = "weak-spot";
const BRANCH = "main";
const EXPECTED_HEAD = "809ec1728030734750772ce3e14750899b97913c";

function api(method, urlPath, body) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const req = https.request(
      {
        hostname: "api.github.com",
        path: urlPath,
        method,
        headers: Object.assign(
          {
            "User-Agent": "dsh-agent",
            Accept: "application/vnd.github+json",
            Authorization: "token " + TOKEN,
          },
          payload
            ? { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(payload) }
            : {}
        ),
      },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8");
          let json = null;
          try { json = JSON.parse(text); } catch (e) {}
          resolve({ status: res.statusCode, json, text });
        });
      }
    );
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

(async () => {
  // Refuse to run if the token looks wrong (never print it).
  if (!/^[A-Za-z0-9_]{20,}$/.test(TOKEN)) {
    console.log("FAIL token format unexpected, length " + TOKEN.length);
    return;
  }

  const head = await api("GET", `/repos/${OWNER}/${REPO}/git/ref/heads/${BRANCH}`);
  if (head.status !== 200) {
    console.log("FAIL cannot read branch:", head.status, head.json && head.json.message);
    return;
  }
  const headSha = head.json.object.sha;
  console.log("head:", headSha);
  if (headSha !== EXPECTED_HEAD) {
    console.log("ABORT: remote moved since my base; not overwriting.");
    return;
  }

  const commit = await api("GET", `/repos/${OWNER}/${REPO}/git/commits/${headSha}`);
  if (commit.status !== 200) { console.log("FAIL read commit", commit.status); return; }
  const baseTree = commit.json.tree.sha;

  const files = [
    { path: "game.js", local: path.join(ROOT, "game.js") },
    { path: "index.html", local: path.join(ROOT, "index.html") },
  ];
  const entries = [];
  for (const f of files) {
    const buf = fs.readFileSync(f.local);
    const blob = await api("POST", `/repos/${OWNER}/${REPO}/git/blobs`, {
      content: buf.toString("base64"),
      encoding: "base64",
    });
    if (blob.status !== 201) {
      console.log("FAIL blob", f.path, blob.status, blob.json && blob.json.message);
      return;
    }
    console.log("blob", f.path, buf.length, "bytes ->", blob.json.sha.slice(0, 8));
    entries.push({ path: f.path, mode: "100644", type: "blob", sha: blob.json.sha });
  }

  const tree = await api("POST", `/repos/${OWNER}/${REPO}/git/trees`, {
    base_tree: baseTree,
    tree: entries,
  });
  if (tree.status !== 201) {
    console.log("FAIL tree", tree.status, tree.json && tree.json.message);
    return;
  }

  const message =
    "Ghost enemy: invisible until 75% flamethrower range, revealed 1s when shot\n\n" +
    "Its weak spot cannot be hit while hidden, its hitbox and health bar are\n" +
    "hidden too, and it kicks up no leaf drift that would give it away.\n" +
    "Added to the wave pool from wave 6, the enemy index and sandbox.\n" +
    "Bump build to 20261203r140.";

  const newCommit = await api("POST", `/repos/${OWNER}/${REPO}/git/commits`, {
    message,
    tree: tree.json.sha,
    parents: [headSha],
  });
  if (newCommit.status !== 201) {
    console.log("FAIL commit", newCommit.status, newCommit.json && newCommit.json.message);
    return;
  }
  console.log("commit:", newCommit.json.sha);

  const upd = await api("PATCH", `/repos/${OWNER}/${REPO}/git/refs/heads/${BRANCH}`, {
    sha: newCommit.json.sha,
    force: false,
  });
  if (upd.status !== 200) {
    console.log("FAIL ref update", upd.status, upd.json && upd.json.message);
    return;
  }
  console.log("PUSHED", upd.json.object.sha);
})();
