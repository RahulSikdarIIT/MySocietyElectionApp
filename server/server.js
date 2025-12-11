// server/server.js
const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const db = require("./db"); // must export an sqlite3 Database instance

const app = express();
const PORT = process.env.PORT || 4000;
const STATIC_DIR = path.join(__dirname, "../client/dist"); // adjust if your build folder differs

app.use(cors());
app.use(express.json({ limit: "1mb" }));

// Health check
app.get("/health", (req, res) => res.json({ status: "ok" }));

// Helper: load poll with options
function getPollById(id, callback) {
  db.get(`SELECT * FROM polls WHERE id = ?`, [id], (err, poll) => {
    if (err) return callback(err, null);
    if (!poll) return callback(null, null);

    db.all(`SELECT * FROM options WHERE poll_id = ? ORDER BY id`, [id], (err2, options) => {
      if (err2) return callback(err2, null);
      callback(null, { ...poll, options });
    });
  });
}

// Create poll
app.post("/api/polls", (req, res) => {
  const { question, options } = req.body;
  if (!question || !Array.isArray(options) || options.length < 2) {
    return res.status(400).json({ error: "Request requires question and at least 2 options." });
  }

  db.serialize(() => {
    db.run("BEGIN TRANSACTION");
    db.run(`INSERT INTO polls (question, created_at) VALUES (?, datetime('now'))`, [question], function (err) {
      if (err) {
        db.run("ROLLBACK");
        return res.status(500).json({ error: "Database insert error (poll)" });
      }

      const pollId = this.lastID;
      const stmt = db.prepare(`INSERT INTO options (poll_id, text, votes) VALUES (?, ?, 0)`);

      try {
        for (const optText of options) {
          if (typeof optText !== "string" || optText.trim() === "") continue;
          stmt.run(pollId, optText.trim());
        }
      } catch (e) {
        stmt.finalize();
        db.run("ROLLBACK");
        return res.status(500).json({ error: "Database insert error (options)" });
      }

      stmt.finalize((finalizeErr) => {
        if (finalizeErr) {
          db.run("ROLLBACK");
          return res.status(500).json({ error: "Database error finalizing options" });
        }

        db.run("COMMIT", (commitErr) => {
          if (commitErr) {
            db.run("ROLLBACK");
            return res.status(500).json({ error: "Database commit error" });
          }

          getPollById(pollId, (err2, poll) => {
            if (err2) return res.status(500).json({ error: "DB readback error" });
            return res.status(201).json(poll);
          });
        });
      });
    });
  });
});

// List polls
app.get("/api/polls", (req, res) => {
  db.all(`SELECT * FROM polls ORDER BY created_at DESC`, [], (err, polls) => {
    if (err) return res.status(500).json({ error: "DB fetch error" });
    if (!polls || polls.length === 0) return res.json([]);

    const pollIds = polls.map((p) => p.id);
    const placeholders = pollIds.map(() => "?").join(",");
    db.all(`SELECT * FROM options WHERE poll_id IN (${placeholders}) ORDER BY id`, pollIds, (err2, options) => {
      if (err2) return res.status(500).json({ error: "options fetch error" });

      const grouped = {};
      (options || []).forEach((opt) => {
        if (!grouped[opt.poll_id]) grouped[opt.poll_id] = [];
        grouped[opt.poll_id].push(opt);
      });

      const result = polls.map((p) => ({
        ...p,
        options: grouped[p.id] || [],
      }));

      res.json(result);
    });
  });
});

// Single poll
app.get("/api/polls/:id", (req, res) => {
  getPollById(req.params.id, (err, poll) => {
    if (err) return res.status(500).json({ error: "Database error" });
    if (!poll) return res.status(404).json({ error: "Poll not found" });
    res.json(poll);
  });
});

// Vote
app.post("/api/polls/:id/vote", (req, res) => {
  const pollId = req.params.id;
  const { optionId } = req.body;
  if (!optionId) return res.status(400).json({ error: "optionId is required" });

  db.run(`UPDATE options SET votes = votes + 1 WHERE id = ? AND poll_id = ?`, [optionId, pollId], function (err) {
    if (err) return res.status(500).json({ error: "Database error when updating vote" });
    if (this.changes === 0) return res.status(400).json({ error: "Invalid option ID for this poll" });

    getPollById(pollId, (err2, poll) => {
      if (err2) return res.status(500).json({ error: "Failed to fetch updated poll" });
      if (!poll) return res.status(404).json({ error: "Poll not found after vote" });
      res.json(poll);
    });
  });
});

/* ---------- Static frontend serving (SPA fallback) ---------- 
   Use a regex route to avoid path-to-regexp string parsing issues.
   This matches any path that does NOT start with /api/ or /health.
*/
const staticExists = fs.existsSync(STATIC_DIR);
if (staticExists) {
  app.use(express.static(STATIC_DIR));

  // regex route (negative lookahead) — avoids the path-to-regexp string parser entirely
  app.get(/^\/(?!api\/|health).*/, (req, res) => {
    res.sendFile(path.join(STATIC_DIR, "index.html"));
  });
} else {
  // If no static build, provide a simple root message and don't register the problematic fallback
  app.get("/", (req, res) => res.send("Backend running. Build frontend into client/dist to serve it from here."));
}

// Basic error handler
app.use((err, req, res, next) => {
  console.error("Unhandled error:", err);
  res.status(500).json({ error: "Internal server error" });
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
