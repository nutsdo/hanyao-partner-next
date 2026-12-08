import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, renameSync, rmSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const standalone = join(root, ".next", "standalone");
const output = join(root, "release");
const archive = join(output, `partner-release-${process.platform}-${process.arch}.tar.gz`);
const required = ["server.js", "package.json", "node_modules", ".next"];

for (const name of required) {
  if (!existsSync(join(standalone, name))) {
    throw new Error(`Missing standalone output: ${name}. Run pnpm build:release.`);
  }
}
for (const name of [".next/BUILD_ID", ".next/static", "public"]) {
  if (!existsSync(join(root, name))) throw new Error(`Missing build asset: ${name}`);
}

mkdirSync(output, { recursive: true });
const staging = mkdtempSync(join(output, ".pack-"));
const payload = join(staging, "payload");
mkdirSync(payload);
const temporaryArchive = join(staging, "release.tar.gz");

function copy(source, target, compiled = false) {
  cpSync(source, target, {
    recursive: true,
    verbatimSymlinks: true,
    filter: (file) => {
      const name = file.split(sep).pop();
      // Never ship dotenv files, editor metadata or application source maps.
      return !name.startsWith(".env") && name !== ".DS_Store" &&
        name !== ".git" && (!compiled || !name.endsWith(".map"));
    },
  });
}

function validateLinks(dir) {
  for (const name of readdirSync(dir)) {
    const file = join(dir, name);
    const stat = lstatSync(file);
    if (stat.isSymbolicLink()) {
      const target = relative(payload, realpathSync(file));
      if (target === ".." || target.startsWith(".." + sep) || resolve(payload, target) !== realpathSync(file)) {
        throw new Error(`Symlink escapes release: ${relative(payload, file)}`);
      }
    } else if (stat.isDirectory()) {
      validateLinks(file);
    }
  }
}

try {
  // Explicit runtime allowlist: do not package the project root or copied .env files.
  for (const name of required) {
    copy(join(standalone, name), join(payload, name), name === ".next");
  }
  copy(join(root, ".next", "static"), join(payload, ".next", "static"), true);
  copy(join(root, "public"), join(payload, "public"), true);
  validateLinks(payload);
  const result = spawnSync("tar", ["-czf", temporaryArchive, "-C", payload, "."], {
    stdio: "inherit",
    env: { ...process.env, COPYFILE_DISABLE: "1" },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`tar failed: ${result.status}`);
  renameSync(temporaryArchive, archive);
  console.log(`Release: ${relative(root, archive)}`);
} finally {
  rmSync(staging, { recursive: true, force: true });
}
