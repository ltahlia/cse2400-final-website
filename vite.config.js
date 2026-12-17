import { defineConfig } from "vite";
import { onRequestGet } from "./functions/api/music.js";

function musicMiddleware(req, res, next) {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname !== "/api/music" || req.method !== "GET") return next();
  onRequestGet({ request: new Request(url) })
    .then(async (response) => {
      res.statusCode = response.status;
      res.setHeader("Content-Type", "application/json");
      res.end(await response.text());
    })
    .catch(() => {
      res.statusCode = 502;
      res.end(JSON.stringify({ error: "Music search could not connect." }));
    });
}
export default defineConfig({
  base: "./",
  plugins: [
    {
      name: "music-search",
      configureServer(server) {
        server.middlewares.use(musicMiddleware);
      },
      configurePreviewServer(server) {
        server.middlewares.use(musicMiddleware);
      },
    },
  ],
});
