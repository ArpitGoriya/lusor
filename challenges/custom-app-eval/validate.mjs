import { spawnSync } from "node:child_process";
import {
  closeSync,
  lstatSync,
  openSync,
  readdirSync,
  readFileSync,
  readSync,
} from "node:fs";
import { extname, join, relative, resolve } from "node:path";

export const VALID_TRAPS = new Set([
  "stale_ref",
  "overlay_modal",
  "duplicate_label",
  "price_parsing",
  "disabled_control",
  "scroll_pagination",
]);

const DISALLOWED_DIRS = new Set([
  "node_modules",
  "__pycache__",
  ".git",
  ".venv",
  "venv",
]);

const DISALLOWED_LOCKFILES = new Set([
  "package-lock.json",
  "yarn.lock",
  "pnpm-lock.yaml",
  "bun.lock",
  "bun.lockb",
  "poetry.lock",
  "pipfile.lock",
  "uv.lock",
  "cargo.lock",
  "composer.lock",
  "gemfile.lock",
]);

const BINARY_EXTENSIONS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".bmp",
  ".ico",
  ".svgz",
  ".pdf",
  ".zip",
  ".tar",
  ".gz",
  ".tgz",
  ".bz2",
  ".xz",
  ".7z",
  ".rar",
  ".exe",
  ".dll",
  ".so",
  ".dylib",
  ".bin",
  ".wasm",
  ".pyc",
  ".pyo",
  ".pyd",
  ".apk",
  ".ipa",
  ".jar",
  ".class",
  ".mp4",
  ".mov",
  ".avi",
  ".mp3",
  ".wav",
  ".ogg",
  ".ttf",
  ".otf",
  ".woff",
  ".woff2",
  ".db",
  ".sqlite",
  ".sqlite3",
]);

const TEST_TIMEOUT_MS = 30_000;

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function hasNullByte(filePath) {
  const fd = openSync(filePath, "r");
  try {
    const buffer = Buffer.alloc(8192);
    const bytesRead = readSync(fd, buffer, 0, buffer.length, 0);
    for (let i = 0; i < bytesRead; i += 1) {
      if (buffer[i] === 0) return true;
    }
    return false;
  } finally {
    closeSync(fd);
  }
}

function scanDirectoryHygiene(rootDir) {
  const errors = [];

  function walk(currentDir) {
    let entries;
    try {
      entries = readdirSync(currentDir);
    } catch (err) {
      errors.push(`cannot read directory ${relative(rootDir, currentDir) || "."}: ${err.message}`);
      return;
    }

    entries.sort();
    for (const name of entries) {
      const fullPath = join(currentDir, name);
      const relPath = relative(rootDir, fullPath);
      let stat;
      try {
        stat = lstatSync(fullPath);
      } catch (err) {
        errors.push(`cannot stat ${relPath}: ${err.message}`);
        continue;
      }

      if (stat.isSymbolicLink()) {
        errors.push(`symlinks are not allowed: ${relPath}`);
        continue;
      }

      const lowerName = name.toLowerCase();
      if (stat.isDirectory()) {
        if (DISALLOWED_DIRS.has(lowerName)) {
          errors.push(`disallowed directory: ${relPath}`);
          continue;
        }
        walk(fullPath);
        continue;
      }

      if (!stat.isFile()) {
        errors.push(`non-regular file is not allowed: ${relPath}`);
        continue;
      }

      if (DISALLOWED_LOCKFILES.has(lowerName)) {
        errors.push(`lockfile is not allowed: ${relPath}`);
        continue;
      }

      const ext = extname(lowerName);
      if (lowerName === ".ds_store" || BINARY_EXTENSIONS.has(ext) || hasNullByte(fullPath)) {
        errors.push(`binary file is not allowed: ${relPath}`);
      }
    }
  }

  walk(rootDir);
  return errors;
}

export function validateScreensSchema(data) {
  const errors = [];

  if (!isPlainObject(data)) {
    return ["screens.json root must be a JSON object"];
  }

  if (typeof data.app !== "string" || data.app.trim().length === 0) {
    errors.push('screens.json "app" must be a non-empty string');
  }

  if (!Array.isArray(data.traps)) {
    errors.push('screens.json "traps" must be an array of trap names');
  } else {
    const distinct = new Set();
    data.traps.forEach((trap, idx) => {
      if (typeof trap !== "string") {
        errors.push(`traps[${idx}] must be a string`);
      } else if (!VALID_TRAPS.has(trap)) {
        errors.push(
          `traps[${idx}] "${trap}" is invalid; allowed values: ${Array.from(VALID_TRAPS).join(", ")}`
        );
      } else if (distinct.has(trap)) {
        errors.push(`traps[${idx}] "${trap}" is duplicated`);
      } else {
        distinct.add(trap);
      }
    });

    if (distinct.size < 2) {
      errors.push(
        `screens.json "traps" must contain at least 2 distinct valid trap types (found ${distinct.size})`
      );
    }
  }

  if (data.device !== undefined) {
    if (!isPlainObject(data.device)) {
      errors.push('screens.json "device" must be an object when present');
    } else {
      if (
        typeof data.device.width !== "number" ||
        !Number.isFinite(data.device.width) ||
        data.device.width <= 0
      ) {
        errors.push('screens.json "device.width" must be a positive number');
      }
      if (
        typeof data.device.height !== "number" ||
        !Number.isFinite(data.device.height) ||
        data.device.height <= 0
      ) {
        errors.push('screens.json "device.height" must be a positive number');
      }
      if (
        data.device.platform !== undefined &&
        (typeof data.device.platform !== "string" || data.device.platform.trim().length === 0)
      ) {
        errors.push('screens.json "device.platform" must be a non-empty string when present');
      }
    }
  }

  if (!Array.isArray(data.screens)) {
    errors.push('screens.json "screens" must be an array');
    return errors;
  }

  if (data.screens.length < 4) {
    errors.push(`screens.json "screens" must contain at least 4 screens (found ${data.screens.length})`);
  }

  let prevSeq = 0;
  data.screens.forEach((screen, screenIdx) => {
    const prefix = `screens[${screenIdx}]`;
    if (!isPlainObject(screen)) {
      errors.push(`${prefix} must be an object`);
      return;
    }

    if (!Number.isInteger(screen.seq) || screen.seq < 1) {
      errors.push(`${prefix}.seq must be a positive integer`);
    } else {
      if (screen.seq <= prevSeq) {
        errors.push(`${prefix}.seq (${screen.seq}) must be strictly greater than previous seq (${prevSeq})`);
      }
      prevSeq = screen.seq;
    }

    if (typeof screen.name !== "string" || screen.name.trim().length === 0) {
      errors.push(`${prefix}.name must be a non-empty string`);
    }

    if (!Array.isArray(screen.elements) || screen.elements.length === 0) {
      errors.push(`${prefix}.elements must be a non-empty array`);
      return;
    }

    screen.elements.forEach((el, elIdx) => {
      const elPrefix = `${prefix}.elements[${elIdx}]`;
      if (!isPlainObject(el)) {
        errors.push(`${elPrefix} must be an object`);
        return;
      }

      const expectedRef = `e${elIdx}`;
      if (el.ref !== expectedRef) {
        errors.push(`${elPrefix}.ref must be "${expectedRef}", got ${JSON.stringify(el.ref)}`);
      }

      if (typeof el.text !== "string") {
        errors.push(`${elPrefix}.text must be a string`);
      }
      if (typeof el.desc !== "string") {
        errors.push(`${elPrefix}.desc must be a string`);
      }
      if (typeof el.res !== "string") {
        errors.push(`${elPrefix}.res must be a string`);
      }

      if (!Array.isArray(el.bounds) || el.bounds.length !== 4) {
        errors.push(`${elPrefix}.bounds must be a 4-number array [l, t, r, b]`);
      } else {
        const [l, t, r, b] = el.bounds;
        const allNumbers = el.bounds.every(
          (val) => typeof val === "number" && Number.isFinite(val)
        );
        if (!allNumbers) {
          errors.push(`${elPrefix}.bounds entries must all be finite numbers`);
        } else if (l < 0 || t < 0 || r <= l || b <= t) {
          errors.push(
            `${elPrefix}.bounds [${l}, ${t}, ${r}, ${b}] must satisfy l >= 0, t >= 0, r > l, and b > t`
          );
        }
      }

      if (typeof el.clickable !== "boolean") {
        errors.push(`${elPrefix}.clickable must be a boolean`);
      }
      if (typeof el.enabled !== "boolean") {
        errors.push(`${elPrefix}.enabled must be a boolean`);
      }
    });
  });

  return errors;
}

function loadJsonFile(filePath) {
  let raw;
  try {
    raw = readFileSync(filePath, "utf8");
  } catch (err) {
    return { data: null, error: `could not read ${filePath}: ${err.message}` };
  }
  try {
    return { data: JSON.parse(raw), error: null };
  } catch (err) {
    return { data: null, error: `invalid JSON in ${filePath}: ${err.message}` };
  }
}

function isRegularFile(filePath) {
  try {
    return lstatSync(filePath).isFile();
  } catch {
    return false;
  }
}

function runSubprocessTest(label, command, args, cwd) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    timeout: TEST_TIMEOUT_MS,
    env: {
      ...process.env,
      PYTHONDONTWRITEBYTECODE: "1",
    },
  });

  if (result.error) {
    return {
      ok: false,
      message: `${label} failed to run (${command}): ${result.error.message}`,
      output: "",
    };
  }

  const combined = [result.stdout?.trim(), result.stderr?.trim()]
    .filter(Boolean)
    .join("\n");

  if (result.status !== 0) {
    const detail = result.signal
      ? `terminated by signal ${result.signal}`
      : `exited with status ${result.status}`;
    return {
      ok: false,
      message: `${label} ${detail}`,
      output: combined,
    };
  }

  return { ok: true, message: `${label} exited 0`, output: combined };
}

function printUsage() {
  console.log(
    "Usage: node challenges/custom-app-eval/validate.mjs [--schema-only] <submission-dir-or-screens-json>"
  );
}

function parseArgs(argv) {
  let schemaOnly = false;
  const positional = [];

  for (const arg of argv) {
    if (arg === "--schema-only") {
      schemaOnly = true;
    } else if (arg === "-h" || arg === "--help") {
      return { help: true, schemaOnly: false, target: null, error: null };
    } else if (arg.startsWith("-")) {
      return { help: false, schemaOnly, target: null, error: `unknown flag: ${arg}` };
    } else {
      positional.push(arg);
    }
  }

  if (positional.length !== 1) {
    return {
      help: false,
      schemaOnly,
      target: null,
      error: "expected exactly one path to a submission directory (or screens.json with --schema-only)",
    };
  }

  return { help: false, schemaOnly, target: positional[0], error: null };
}

function main() {
  const parsed = parseArgs(process.argv.slice(2));
  if (parsed.help) {
    printUsage();
    process.exit(0);
  }
  if (parsed.error) {
    console.error(`FAIL: ${parsed.error}`);
    printUsage();
    process.exit(1);
  }

  const targetPath = resolve(parsed.target);
  let targetStat;
  try {
    targetStat = lstatSync(targetPath);
  } catch {
    console.error(`FAIL: path does not exist: ${parsed.target}`);
    process.exit(1);
  }

  if (targetStat.isSymbolicLink()) {
    console.error(`FAIL: target path must not be a symlink: ${parsed.target}`);
    process.exit(1);
  }

  if (targetStat.isFile()) {
    if (!parsed.schemaOnly) {
      console.error(
        "FAIL: pass a submission directory for full validation, or pass --schema-only to validate a screens.json file"
      );
      process.exit(1);
    }
    const { data, error } = loadJsonFile(targetPath);
    if (error) {
      console.error(`FAIL: ${error}`);
      process.exit(1);
    }
    const schemaErrors = validateScreensSchema(data);
    if (schemaErrors.length > 0) {
      console.error("FAIL: screens.json schema validation");
      for (const err of schemaErrors) console.error(`  - ${err}`);
      process.exit(1);
    }
    console.log("PASS: screens.json schema");
    console.log("SKIP: test execution (--schema-only)");
    console.log("ALL CHECKS PASSED");
    process.exit(0);
  }

  if (!targetStat.isDirectory()) {
    console.error(`FAIL: path is not a directory: ${parsed.target}`);
    process.exit(1);
  }

  const failures = [];

  const hygieneErrors = scanDirectoryHygiene(targetPath);
  if (hygieneErrors.length > 0) {
    failures.push(...hygieneErrors);
  } else {
    console.log("PASS: directory hygiene (no node_modules, lockfiles, symlinks, or binaries)");
  }

  const screensPath = join(targetPath, "screens.json");
  if (!isRegularFile(screensPath)) {
    failures.push("missing required file: screens.json");
  } else {
    const { data, error } = loadJsonFile(screensPath);
    if (error) {
      failures.push(error);
    } else {
      const schemaErrors = validateScreensSchema(data);
      if (schemaErrors.length > 0) {
        failures.push(...schemaErrors);
      } else {
        console.log(
          `PASS: screens.json schema (${data.screens.length} screens, traps: ${data.traps.join(", ")})`
        );
      }
    }
  }

  const hasSolutionJs = isRegularFile(join(targetPath, "solution.mjs"));
  const hasTestJs = isRegularFile(join(targetPath, "test.mjs"));
  const hasSolutionPy = isRegularFile(join(targetPath, "solution.py"));
  const hasTestPy = isRegularFile(join(targetPath, "test.py"));
  const notesPath = join(targetPath, "NOTES.md");

  if (!parsed.schemaOnly) {
    if (!isRegularFile(notesPath)) {
      failures.push("missing required file: NOTES.md");
    } else if (readFileSync(notesPath, "utf8").trim().length === 0) {
      failures.push("NOTES.md must not be empty");
    }

    if (hasSolutionJs && !hasTestJs) {
      failures.push("found solution.mjs without matching test.mjs");
    }
    if (hasTestJs && !hasSolutionJs) {
      failures.push("found test.mjs without matching solution.mjs");
    }
    if (hasSolutionPy && !hasTestPy) {
      failures.push("found solution.py without matching test.py");
    }
    if (hasTestPy && !hasSolutionPy) {
      failures.push("found test.py without matching solution.py");
    }

    const hasJsPair = hasSolutionJs && hasTestJs;
    const hasPyPair = hasSolutionPy && hasTestPy;
    if (!hasJsPair && !hasPyPair) {
      failures.push(
        "submission must include solution.mjs + test.mjs or solution.py + test.py"
      );
    }
  }

  if (failures.length > 0) {
    console.error(`FAIL: ${parsed.target}`);
    for (const reason of failures) {
      console.error(`  - ${reason}`);
    }
    process.exit(1);
  }

  if (parsed.schemaOnly) {
    console.log("SKIP: test execution (--schema-only)");
    console.log("ALL CHECKS PASSED");
    process.exit(0);
  }

  console.log("PASS: required submission files");

  const testRuns = [];
  if (hasSolutionJs && hasTestJs) {
    testRuns.push(
      runSubprocessTest("test.mjs", process.execPath, [join(targetPath, "test.mjs")], targetPath)
    );
  }
  if (hasSolutionPy && hasTestPy) {
    testRuns.push(
      runSubprocessTest("test.py", "python3", ["-B", join(targetPath, "test.py")], targetPath)
    );
  }

  let testsPassed = true;
  for (const run of testRuns) {
    if (run.ok) {
      console.log(`PASS: ${run.message}`);
    } else {
      testsPassed = false;
      console.error(`FAIL: ${run.message}`);
      if (run.output) {
        for (const line of run.output.split("\n")) {
          console.error(`  ${line}`);
        }
      }
    }
  }

  if (!testsPassed) {
    process.exit(1);
  }

  console.log("ALL CHECKS PASSED");
}

main();
