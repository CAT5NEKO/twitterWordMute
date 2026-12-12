import { build, context } from "esbuild";
import { cp, mkdir, rm } from "node:fs/promises";

const outputDirectory = "dist";
const watchMode = process.argv.includes("--watch");
const staticFiles = [
  ["manifest.json", "manifest.json"],
  ["src/styles/content.css", "content.css"],
  ["src/options/options.html", "options.html"],
  ["src/options/options.css", "options.css"],
  ["src/popup/popup.html", "popup.html"],
  ["src/popup/popup.css", "popup.css"],
  ["src/icons/icon-48.png", "icons/icon-48.png"],
  ["src/icons/icon-128.png", "icons/icon-128.png"],
];

async function copyStaticFiles() {
  await mkdir(outputDirectory, { recursive: true });
  await mkdir(`${outputDirectory}/icons`, { recursive: true });
  await Promise.all(
    staticFiles.map(([source, destination]) =>
      cp(source, `${outputDirectory}/${destination}`),
    ),
  );
}

const buildOptions = {
  bundle: true,
  format: "iife",
  platform: "browser",
  target: ["firefox128"],
  legalComments: "none",
  sourcemap: false,
  logLevel: "info",
  entryPoints: {
    content: "src/content/main.js",
    background: "src/background/main.js",
    "page-hook": "src/page/main.js",
    options: "src/options/options.js",
    popup: "src/popup/popup.js",
  },
  outdir: outputDirectory,
};

await rm(outputDirectory, { recursive: true, force: true });
await copyStaticFiles();
await build(buildOptions);

if (watchMode) {
  const buildContext = await context(buildOptions);
  await buildContext.watch();
  console.log("Watching JavaScript sources. Static files require a rebuild.");
}
