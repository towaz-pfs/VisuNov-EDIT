import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";

async function startServer() {
  const app = express();
  const PORT = 3000;

  // 0. API: Fetch latest scenarios.ts from allowlisted public GitHub repos (fallback for restricted browsers)
  const ALLOWED_GITHUB_REPOS = new Set([
    "towaz-pfs/VisuNov",
  ]);
  app.get("/api/github-scenarios", async (req, res) => {
    const requestedOwner = typeof req.query.owner === "string" ? req.query.owner : "towaz-pfs";
    const requestedRepo = typeof req.query.repo === "string" ? req.query.repo : "VisuNov";
    const repoKey = `${requestedOwner}/${requestedRepo}`;
    const [owner, repo] = ALLOWED_GITHUB_REPOS.has(repoKey)
      ? [requestedOwner, requestedRepo]
      : ["towaz-pfs", "VisuNov"];
    const branches = ["main", "master"];
    const cacheBuster = Date.now();
    for (const branch of branches) {
      const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/src/data/scenarios.ts?t=${cacheBuster}`;
      try {
        const response = await fetch(rawUrl, {
          headers: { "Cache-Control": "no-cache" },
          signal: AbortSignal.timeout(10000),
        });
        if (response.ok) {
          const sourceCode = await response.text();
          return res.json({ success: true, owner, repo, branch, sourceCode });
        }
      } catch {
        // Try next branch
      }
    }
    return res.status(502).json({
      success: false,
      error: "GitHubから scenarios.ts を取得できませんでした。",
    });
  });

  // 1. Vite middleware setup
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
