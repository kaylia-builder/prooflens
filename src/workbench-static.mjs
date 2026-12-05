import { serveStatic } from "@hono/node-server/serve-static";

export function mountWorkbench(app) {
  app.get("/", serveStatic({ path: "./public/assurance/index.html" }));
  app.get("/manifest.webmanifest", async (context, next) => {
    await next(); context.header("Content-Type", "application/manifest+json");
  }, serveStatic({ path: "./public/assurance/manifest.webmanifest" }));
  app.get("/sw.js", async (context, next) => {
    await next();
    context.header("Content-Type", "application/javascript; charset=utf-8");
    context.header("Cache-Control", "no-cache");
  }, serveStatic({ path: "./public/assurance/sw.js" }));
  app.get("/workbench/*", serveStatic({ root: "./public/assurance", rewriteRequestPath: (path) => path.replace(/^\/workbench/, "") }));
}
