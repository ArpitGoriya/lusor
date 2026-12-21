import json
import math
import os
import subprocess
import sys
from pathlib import Path

sys.dont_write_bytecode = True

VALID_TRAPS = (
    "stale_ref",
    "overlay_modal",
    "duplicate_label",
    "price_parsing",
    "disabled_control",
    "scroll_pagination",
)
VALID_TRAPS_SET = set(VALID_TRAPS)

DISALLOWED_DIRS = {
    "node_modules",
    "__pycache__",
    ".git",
    ".venv",
    "venv",
}

DISALLOWED_LOCKFILES = {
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
}

BINARY_EXTENSIONS = {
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
}

TEST_TIMEOUT_SECONDS = 30


def is_strict_int(value):
    return isinstance(value, int) and not isinstance(value, bool)


def is_finite_number(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)


def has_null_byte(file_path):
    with open(file_path, "rb") as handle:
        chunk = handle.read(8192)
    return b"\x00" in chunk


def scan_directory_hygiene(root_dir):
    errors = []

    def walk(current_dir):
        try:
            entries = sorted(os.listdir(current_dir))
        except OSError as err:
            rel = os.path.relpath(current_dir, root_dir)
            errors.append(f"cannot read directory {rel}: {err}")
            return

        for name in entries:
            full_path = os.path.join(current_dir, name)
            rel_path = os.path.relpath(full_path, root_dir)

            if os.path.islink(full_path):
                errors.append(f"symlinks are not allowed: {rel_path}")
                continue

            lower_name = name.lower()
            if os.path.isdir(full_path):
                if lower_name in DISALLOWED_DIRS:
                    errors.append(f"disallowed directory: {rel_path}")
                    continue
                walk(full_path)
                continue

            if not os.path.isfile(full_path):
                errors.append(f"non-regular file is not allowed: {rel_path}")
                continue

            if lower_name in DISALLOWED_LOCKFILES:
                errors.append(f"lockfile is not allowed: {rel_path}")
                continue

            ext = Path(lower_name).suffix
            if lower_name == ".ds_store" or ext in BINARY_EXTENSIONS or has_null_byte(full_path):
                errors.append(f"binary file is not allowed: {rel_path}")

    walk(str(root_dir))
    return errors


def validate_screens_schema(data):
    errors = []

    if not isinstance(data, dict):
        return ["screens.json root must be a JSON object"]

    app = data.get("app")
    if not isinstance(app, str) or len(app.strip()) == 0:
        errors.append('screens.json "app" must be a non-empty string')

    traps = data.get("traps")
    if not isinstance(traps, list):
        errors.append('screens.json "traps" must be an array of trap names')
    else:
        distinct = set()
        for idx, trap in enumerate(traps):
            if not isinstance(trap, str):
                errors.append(f"traps[{idx}] must be a string")
            elif trap not in VALID_TRAPS_SET:
                allowed = ", ".join(VALID_TRAPS)
                errors.append(f'traps[{idx}] "{trap}" is invalid; allowed values: {allowed}')
            elif trap in distinct:
                errors.append(f'traps[{idx}] "{trap}" is duplicated')
            else:
                distinct.add(trap)

        if len(distinct) < 2:
            errors.append(
                f'screens.json "traps" must contain at least 2 distinct valid trap types (found {len(distinct)})'
            )

    if "device" in data:
        device = data["device"]
        if not isinstance(device, dict):
            errors.append('screens.json "device" must be an object when present')
        else:
            width = device.get("width")
            height = device.get("height")
            if not is_finite_number(width) or width <= 0:
                errors.append('screens.json "device.width" must be a positive number')
            if not is_finite_number(height) or height <= 0:
                errors.append('screens.json "device.height" must be a positive number')
            if "platform" in device:
                platform = device["platform"]
                if not isinstance(platform, str) or len(platform.strip()) == 0:
                    errors.append('screens.json "device.platform" must be a non-empty string when present')

    screens = data.get("screens")
    if not isinstance(screens, list):
        errors.append('screens.json "screens" must be an array')
        return errors

    if len(screens) < 4:
        errors.append(f'screens.json "screens" must contain at least 4 screens (found {len(screens)})')

    prev_seq = 0
    for screen_idx, screen in enumerate(screens):
        prefix = f"screens[{screen_idx}]"
        if not isinstance(screen, dict):
            errors.append(f"{prefix} must be an object")
            continue

        seq = screen.get("seq")
        if not is_strict_int(seq) or seq < 1:
            errors.append(f"{prefix}.seq must be a positive integer")
        else:
            if seq <= prev_seq:
                errors.append(
                    f"{prefix}.seq ({seq}) must be strictly greater than previous seq ({prev_seq})"
                )
            prev_seq = seq

        name = screen.get("name")
        if not isinstance(name, str) or len(name.strip()) == 0:
            errors.append(f"{prefix}.name must be a non-empty string")

        elements = screen.get("elements")
        if not isinstance(elements, list) or len(elements) == 0:
            errors.append(f"{prefix}.elements must be a non-empty array")
            continue

        for el_idx, el in enumerate(elements):
            el_prefix = f"{prefix}.elements[{el_idx}]"
            if not isinstance(el, dict):
                errors.append(f"{el_prefix} must be an object")
                continue

            expected_ref = f"e{el_idx}"
            if el.get("ref") != expected_ref:
                errors.append(f'{el_prefix}.ref must be "{expected_ref}", got {el.get("ref")!r}')

            if not isinstance(el.get("text"), str):
                errors.append(f"{el_prefix}.text must be a string")
            if not isinstance(el.get("desc"), str):
                errors.append(f"{el_prefix}.desc must be a string")
            if not isinstance(el.get("res"), str):
                errors.append(f"{el_prefix}.res must be a string")

            bounds = el.get("bounds")
            if not isinstance(bounds, list) or len(bounds) != 4:
                errors.append(f"{el_prefix}.bounds must be a 4-number array [l, t, r, b]")
            else:
                if not all(is_finite_number(val) for val in bounds):
                    errors.append(f"{el_prefix}.bounds entries must all be finite numbers")
                else:
                    left, top, right, bottom = bounds
                    if left < 0 or top < 0 or right <= left or bottom <= top:
                        errors.append(
                            f"{el_prefix}.bounds [{left}, {top}, {right}, {bottom}] must satisfy l >= 0, t >= 0, r > l, and b > t"
                        )

            if not isinstance(el.get("clickable"), bool):
                errors.append(f"{el_prefix}.clickable must be a boolean")
            if not isinstance(el.get("enabled"), bool):
                errors.append(f"{el_prefix}.enabled must be a boolean")

    return errors


def load_json_file(file_path):
    try:
        raw = Path(file_path).read_text(encoding="utf-8")
    except OSError as err:
        return None, f"could not read {file_path}: {err}"
    try:
        return json.loads(raw), None
    except json.JSONDecodeError as err:
        return None, f"invalid JSON in {file_path}: {err}"


def is_regular_file(file_path):
    path = Path(file_path)
    return path.exists() and not path.is_symlink() and path.is_file()


def run_subprocess_test(label, cmd, cwd):
    env = dict(os.environ)
    env["PYTHONDONTWRITEBYTECODE"] = "1"
    try:
        result = subprocess.run(
            cmd,
            cwd=str(cwd),
            env=env,
            capture_output=True,
            text=True,
            timeout=TEST_TIMEOUT_SECONDS,
            check=False,
        )
    except OSError as err:
        return False, f"{label} failed to run ({cmd[0]}): {err}", ""
    except subprocess.TimeoutExpired:
        return False, f"{label} timed out after {TEST_TIMEOUT_SECONDS}s", ""

    output = "\n".join(
        part for part in (result.stdout.strip(), result.stderr.strip()) if part
    )
    if result.returncode != 0:
        return False, f"{label} exited with status {result.returncode}", output
    return True, f"{label} exited 0", output


def print_usage():
    print(
        "Usage: python3 challenges/custom-app-eval/validate.py [--schema-only] <submission-dir-or-screens-json>"
    )


def parse_args(argv):
    schema_only = False
    positional = []

    for arg in argv:
        if arg == "--schema-only":
            schema_only = True
        elif arg in ("-h", "--help"):
            return True, False, None, None
        elif arg.startswith("-"):
            return False, schema_only, None, f"unknown flag: {arg}"
        else:
            positional.append(arg)

    if len(positional) != 1:
        return (
            False,
            schema_only,
            None,
            "expected exactly one path to a submission directory (or screens.json with --schema-only)",
        )

    return False, schema_only, positional[0], None


def main():
    show_help, schema_only, target_arg, parse_error = parse_args(sys.argv[1:])
    if show_help:
        print_usage()
        sys.exit(0)
    if parse_error is not None:
        print(f"FAIL: {parse_error}", file=sys.stderr)
        print_usage()
        sys.exit(1)

    target_path = Path(target_arg).resolve()
    raw_path = Path(target_arg)
    if not raw_path.exists() and not raw_path.is_symlink():
        print(f"FAIL: path does not exist: {target_arg}", file=sys.stderr)
        sys.exit(1)
    if raw_path.is_symlink():
        print(f"FAIL: target path must not be a symlink: {target_arg}", file=sys.stderr)
        sys.exit(1)

    if target_path.is_file():
        if not schema_only:
            print(
                "FAIL: pass a submission directory for full validation, or pass --schema-only to validate a screens.json file",
                file=sys.stderr,
            )
            sys.exit(1)
        data, err = load_json_file(target_path)
        if err is not None:
            print(f"FAIL: {err}", file=sys.stderr)
            sys.exit(1)
        schema_errors = validate_screens_schema(data)
        if schema_errors:
            print("FAIL: screens.json schema validation", file=sys.stderr)
            for reason in schema_errors:
                print(f"  - {reason}", file=sys.stderr)
            sys.exit(1)
        print("PASS: screens.json schema")
        print("SKIP: test execution (--schema-only)")
        print("ALL CHECKS PASSED")
        sys.exit(0)

    if not target_path.is_dir():
        print(f"FAIL: path is not a directory: {target_arg}", file=sys.stderr)
        sys.exit(1)

    failures = []

    hygiene_errors = scan_directory_hygiene(target_path)
    if hygiene_errors:
        failures.extend(hygiene_errors)
    else:
        print("PASS: directory hygiene (no node_modules, lockfiles, symlinks, or binaries)")

    screens_path = target_path / "screens.json"
    if not is_regular_file(screens_path):
        failures.append("missing required file: screens.json")
    else:
        data, err = load_json_file(screens_path)
        if err is not None:
            failures.append(err)
        else:
            schema_errors = validate_screens_schema(data)
            if schema_errors:
                failures.extend(schema_errors)
            else:
                traps_summary = ", ".join(data["traps"])
                print(
                    f"PASS: screens.json schema ({len(data['screens'])} screens, traps: {traps_summary})"
                )

    has_solution_js = is_regular_file(target_path / "solution.mjs")
    has_test_js = is_regular_file(target_path / "test.mjs")
    has_solution_py = is_regular_file(target_path / "solution.py")
    has_test_py = is_regular_file(target_path / "test.py")
    notes_path = target_path / "NOTES.md"

    if not schema_only:
        if not is_regular_file(notes_path):
            failures.append("missing required file: NOTES.md")
        elif len(notes_path.read_text(encoding="utf-8").strip()) == 0:
            failures.append("NOTES.md must not be empty")

        if has_solution_js and not has_test_js:
            failures.append("found solution.mjs without matching test.mjs")
        if has_test_js and not has_solution_js:
            failures.append("found test.mjs without matching solution.mjs")
        if has_solution_py and not has_test_py:
            failures.append("found solution.py without matching test.py")
        if has_test_py and not has_solution_py:
            failures.append("found test.py without matching solution.py")

        has_js_pair = has_solution_js and has_test_js
        has_py_pair = has_solution_py and has_test_py
        if not has_js_pair and not has_py_pair:
            failures.append(
                "submission must include solution.mjs + test.mjs or solution.py + test.py"
            )

    if failures:
        print(f"FAIL: {target_arg}", file=sys.stderr)
        for reason in failures:
            print(f"  - {reason}", file=sys.stderr)
        sys.exit(1)

    if schema_only:
        print("SKIP: test execution (--schema-only)")
        print("ALL CHECKS PASSED")
        sys.exit(0)

    print("PASS: required submission files")

    test_runs = []
    if has_solution_js and has_test_js:
        test_runs.append(
            run_subprocess_test("test.mjs", ["node", str(target_path / "test.mjs")], target_path)
        )
    if has_solution_py and has_test_py:
        test_runs.append(
            run_subprocess_test(
                "test.py", [sys.executable, "-B", str(target_path / "test.py")], target_path
            )
        )

    tests_passed = True
    for ok, message, output in test_runs:
        if ok:
            print(f"PASS: {message}")
        else:
            tests_passed = False
            print(f"FAIL: {message}", file=sys.stderr)
            if output:
                for line in output.splitlines():
                    print(f"  {line}", file=sys.stderr)

    if not tests_passed:
        sys.exit(1)

    print("ALL CHECKS PASSED")


if __name__ == "__main__":
    main()
