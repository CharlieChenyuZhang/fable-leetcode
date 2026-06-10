/**
 * Harness program sources written into the judge's temp directory.
 *
 * Each harness runs next to solution.js / solution.py and testcases.json
 * (written by src/lib/judge/index.ts) and appends one NDJSON record per
 * event to results.ndjson, flushing/fsyncing after every line so that a
 * later hang still leaves earlier results readable by the parent.
 *
 * Record shapes (one JSON object per line):
 *   { "type": "compile_error", "error": string }   — solution failed to load
 *   { "type": "loaded" }                            — solution loaded OK
 *   { "type": "test", "index": number, "status": TestStatus,
 *     "actual": string | null, "stdout": string,
 *     "error": string | null, "timeMs": number }
 *
 * The comparison semantics (exact / unordered / float) are implemented
 * IDENTICALLY in both harnesses — keep them in sync when editing.
 *
 * Both sources use String.raw so that escape sequences like "\n" inside the
 * harness code are emitted literally. Do not introduce backticks or "${"
 * into the harness sources.
 */

export const JS_HARNESS: string = String.raw`"use strict";
/* FableCode judge harness (Node). See src/lib/judge/harnesses.ts. */
var fs = require("fs");
var path = require("path");
var performance = require("perf_hooks").performance;

var CAP = 10000;

var config = JSON.parse(fs.readFileSync(path.join(__dirname, "testcases.json"), "utf8"));
var fd = fs.openSync(path.join(__dirname, "results.ndjson"), "a");

function truncate(s) {
  return s.length > CAP ? s.slice(0, CAP) : s;
}

function emit(record) {
  fs.writeSync(fd, JSON.stringify(record) + "\n");
  try { fs.fsyncSync(fd); } catch (e) { /* best effort */ }
}

/* ---- comparison: keep in sync with the Python harness ---- */

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function deepEqual(a, b, floatMode) {
  if (typeof a === "number" && typeof b === "number") {
    if (floatMode) return Math.abs(a - b) < 1e-6;
    return a === b; /* note: -0 === 0 is true */
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) {
      if (!deepEqual(a[i], b[i], floatMode)) return false;
    }
    return true;
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    var ka = Object.keys(a);
    var kb = Object.keys(b);
    if (ka.length !== kb.length) return false;
    for (var j = 0; j < ka.length; j++) {
      var k = ka[j];
      if (!Object.prototype.hasOwnProperty.call(b, k)) return false;
      if (!deepEqual(a[k], b[k], floatMode)) return false;
    }
    return true;
  }
  return a === b;
}

/* Canonicalize for "unordered": sort every array (recursively) by the JSON
 * encoding of its canonicalized elements; object keys are sorted so the
 * encoding is deterministic. */
function canonicalize(v) {
  if (Array.isArray(v)) {
    var items = v.map(canonicalize);
    items.sort(function (x, y) {
      var sx = JSON.stringify(x);
      var sy = JSON.stringify(y);
      if (sx < sy) return -1;
      if (sx > sy) return 1;
      return 0;
    });
    return items;
  }
  if (isPlainObject(v)) {
    var out = {};
    var keys = Object.keys(v).sort();
    for (var i = 0; i < keys.length; i++) out[keys[i]] = canonicalize(v[keys[i]]);
    return out;
  }
  return v;
}

function compare(actual, expected, judgeType) {
  if (judgeType === "unordered") {
    return deepEqual(canonicalize(actual), canonicalize(expected), false);
  }
  return deepEqual(actual, expected, judgeType === "float");
}

/* ---- load the solution; any failure here is a COMPILE_ERROR ---- */

var fn = null;
try {
  var mod = require(path.join(__dirname, "solution.js"));
  fn = mod[config.functionName];
  if (typeof fn !== "function") {
    throw new TypeError("Function '" + config.functionName + "' was not found in your code");
  }
} catch (err) {
  emit({ type: "compile_error", error: truncate(String(err && err.stack ? err.stack : err)) });
  process.exit(0);
}
emit({ type: "loaded" });

/* ---- per-test stdout capture (console.log goes through stdout.write) ---- */

var stdoutBuf = "";
var capturing = false;
var realWrite = process.stdout.write.bind(process.stdout);
process.stdout.write = function (chunk, encoding, callback) {
  if (!capturing) return realWrite(chunk, encoding, callback);
  try {
    var s = typeof chunk === "string" ? chunk : Buffer.from(chunk).toString("utf8");
    if (stdoutBuf.length < CAP) stdoutBuf = truncate(stdoutBuf + s);
  } catch (e) { /* ignore */ }
  if (typeof encoding === "function") encoding();
  else if (typeof callback === "function") callback();
  return true;
};

/* ---- run every test, one NDJSON record per completed test ---- */

for (var t = 0; t < config.tests.length; t++) {
  var test = config.tests[t];
  var args = null;
  var expected = null;
  try {
    args = JSON.parse(test.input);
    expected = JSON.parse(test.expected);
    if (!Array.isArray(args)) throw new TypeError("test input is not an array of arguments");
  } catch (parseErr) {
    emit({ type: "test", index: t, status: "runtime_error", actual: null, stdout: "",
           error: truncate("Bad test case: " + String(parseErr)), timeMs: 0 });
    continue;
  }

  stdoutBuf = "";
  capturing = true;
  var result;
  var errorMsg = null;
  var start = performance.now();
  try {
    result = fn.apply(null, args);
  } catch (runErr) {
    errorMsg = String(runErr && runErr.stack ? runErr.stack : runErr);
  }
  var timeMs = performance.now() - start;
  capturing = false;
  var stdout = stdoutBuf;

  var record;
  if (timeMs > config.timeLimitMs) {
    /* Completed, but over the per-test limit: still a TLE. */
    record = { type: "test", index: t, status: "time_limit_exceeded", actual: null,
               stdout: stdout, error: null, timeMs: timeMs };
  } else if (errorMsg !== null) {
    record = { type: "test", index: t, status: "runtime_error", actual: null,
               stdout: stdout, error: truncate(errorMsg), timeMs: timeMs };
  } else {
    /* Normalize via a JSON round-trip: undefined -> null, -0 -> 0, drops
     * undefined object values, NaN/Infinity -> null. */
    /* compare() recurses too and can overflow on structures that survive the
     * JSON round-trip, so it must stay inside the try — an escape would kill
     * the whole harness mid-run. */
    try {
      var actualJson = result === undefined ? "null" : JSON.stringify(result);
      if (actualJson === undefined) actualJson = "null";
      var normalized = JSON.parse(actualJson);
      var ok = compare(normalized, expected, config.judgeType);
      record = { type: "test", index: t, status: ok ? "passed" : "wrong_answer",
                 actual: truncate(actualJson), stdout: stdout, error: null, timeMs: timeMs };
    } catch (serErr) {
      record = { type: "test", index: t, status: "runtime_error", actual: null,
                 stdout: stdout,
                 error: truncate("Failed to judge the returned value: " + String(serErr)),
                 timeMs: timeMs };
    }
  }
  emit(record);
}
process.exit(0);
`;

export const PY_HARNESS: string = String.raw`"""FableCode judge harness (Python). See src/lib/judge/harnesses.ts."""
import io
import json
import os
import sys
import time
import traceback

CAP = 10000
BASE = os.path.dirname(os.path.abspath(__file__))

with open(os.path.join(BASE, "testcases.json"), "r", encoding="utf-8") as f:
    config = json.load(f)

results_file = open(os.path.join(BASE, "results.ndjson"), "a", encoding="utf-8")


def truncate(s):
    return s[:CAP] if len(s) > CAP else s


def emit(record):
    results_file.write(json.dumps(record) + "\n")
    results_file.flush()
    try:
        os.fsync(results_file.fileno())
    except OSError:
        pass


# ---- comparison: keep in sync with the Node harness ----


def _is_number(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def deep_equal(a, b, float_mode):
    if _is_number(a) and _is_number(b):
        if float_mode:
            return abs(a - b) < 1e-6
        return a == b  # note: -0.0 == 0.0 is True
    if isinstance(a, bool) and isinstance(b, bool):
        return a == b
    if isinstance(a, bool) or isinstance(b, bool):
        return False  # a bool never equals a plain number (matches JS)
    if isinstance(a, list) and isinstance(b, list):
        if len(a) != len(b):
            return False
        return all(deep_equal(x, y, float_mode) for x, y in zip(a, b))
    if isinstance(a, dict) and isinstance(b, dict):
        if set(a.keys()) != set(b.keys()):
            return False
        return all(deep_equal(a[k], b[k], float_mode) for k in a)
    if type(a) is not type(b):
        return False
    return a == b


def _sort_key(v):
    return json.dumps(v, sort_keys=True, default=str)


def canonicalize(v):
    # For "unordered": sort every list (recursively) by the JSON encoding of
    # its canonicalized elements; dict keys sorted for determinism.
    if isinstance(v, list):
        items = [canonicalize(x) for x in v]
        items.sort(key=_sort_key)
        return items
    if isinstance(v, dict):
        return {k: canonicalize(v[k]) for k in sorted(v.keys())}
    return v


def compare(actual, expected, judge_type):
    if judge_type == "unordered":
        return deep_equal(canonicalize(actual), canonicalize(expected), False)
    return deep_equal(actual, expected, judge_type == "float")


# ---- load the solution; any failure here is a COMPILE_ERROR ----

fn = None
try:
    if BASE not in sys.path:
        sys.path.insert(0, BASE)
    import solution
    fn = getattr(solution, config["functionName"], None)
    if not callable(fn):
        raise AttributeError(
            "Function '" + config["functionName"] + "' was not found in your code"
        )
except BaseException:
    emit({"type": "compile_error", "error": truncate(traceback.format_exc())})
    results_file.close()
    sys.exit(0)

emit({"type": "loaded"})


class CappedWriter(io.TextIOBase):
    """stdout replacement that keeps at most CAP characters."""

    def __init__(self):
        self.parts = []
        self.size = 0

    def writable(self):
        return True

    def write(self, s):
        s = str(s)
        if self.size < CAP:
            take = s[: CAP - self.size]
            self.parts.append(take)
            self.size += len(take)
        return len(s)

    def getvalue(self):
        return "".join(self.parts)


# ---- run every test, one NDJSON record per completed test ----

for i, test in enumerate(config["tests"]):
    try:
        args = json.loads(test["input"])
        expected = json.loads(test["expected"])
        if not isinstance(args, list):
            raise TypeError("test input is not an array of arguments")
    except Exception as exc:
        emit({
            "type": "test", "index": i, "status": "runtime_error",
            "actual": None, "stdout": "",
            "error": truncate("Bad test case: " + str(exc)), "timeMs": 0,
        })
        continue

    writer = CappedWriter()
    old_stdout = sys.stdout
    sys.stdout = writer
    error_msg = None
    result = None
    start = time.perf_counter()
    try:
        result = fn(*args)
    except BaseException:
        error_msg = traceback.format_exc()
    finally:
        sys.stdout = old_stdout
    time_ms = (time.perf_counter() - start) * 1000.0
    stdout_text = writer.getvalue()

    if time_ms > config["timeLimitMs"]:
        # Completed, but over the per-test limit: still a TLE.
        record = {
            "type": "test", "index": i, "status": "time_limit_exceeded",
            "actual": None, "stdout": stdout_text, "error": None, "timeMs": time_ms,
        }
    elif error_msg is not None:
        record = {
            "type": "test", "index": i, "status": "runtime_error",
            "actual": None, "stdout": stdout_text,
            "error": truncate(error_msg), "timeMs": time_ms,
        }
    else:
        # Normalize via a JSON round-trip (tuples -> lists, etc.). allow_nan
        # is off because "NaN"/"Infinity" is not valid JSON — non-finite
        # returns become a runtime_error, keeping the actual value parseable.
        # compare() recurses and can hit the recursion limit on structures
        # that survive the round-trip, so it must stay inside the try — an
        # escape would kill the whole harness mid-run.
        try:
            actual_json = json.dumps(result, allow_nan=False)
            normalized = json.loads(actual_json)
            ok = compare(normalized, expected, config["judgeType"])
            record = {
                "type": "test", "index": i,
                "status": "passed" if ok else "wrong_answer",
                "actual": truncate(actual_json), "stdout": stdout_text,
                "error": None, "timeMs": time_ms,
            }
        except Exception as exc:
            record = {
                "type": "test", "index": i, "status": "runtime_error",
                "actual": None, "stdout": stdout_text,
                "error": truncate("Failed to judge the returned value: " + str(exc)),
                "timeMs": time_ms,
            }
    emit(record)

results_file.close()
sys.exit(0)
`;
