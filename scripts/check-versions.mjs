import { readFileSync } from "node:fs";

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

const packageJson = readJson("package.json");
const tauriConfig = readJson("src-tauri/tauri.conf.json");
const cargoToml = readFileSync("src-tauri/Cargo.toml", "utf8");
const pythonToml = readFileSync("tools/pyproject.toml", "utf8");

const cargoMatch = cargoToml.match(/^\[package\][\s\S]*?^version\s*=\s*"([^"]+)"/m);
const pythonMatch = pythonToml.match(/^\[project\][\s\S]*?^version\s*=\s*"([^"]+)"/m);

const versions = {
  npm: packageJson.version,
  tauri: tauriConfig.version,
  cargo: cargoMatch?.[1],
  python: pythonMatch?.[1],
};

const uniqueVersions = new Set(Object.values(versions));
if (uniqueVersions.size !== 1) {
  console.error("Version mismatch:", versions);
  process.exit(1);
}

const tag = process.env.RELEASE_TAG;
if (tag) {
  const expectedTag = `v${packageJson.version}`;
  if (tag !== expectedTag) {
    console.error(`Release tag ${tag} does not match ${expectedTag}`);
    process.exit(1);
  }
}

console.log(`Versions synchronized: ${packageJson.version}`);
