import { DATASETS } from '../data/datasets';
import { withBase } from './paths';

const PYODIDE_BASE_URL = 'https://cdn.jsdelivr.net/pyodide/v0.27.7/full/';

export interface PyTestCaseResult {
  name: string;
  passed: boolean;
  error?: string;
}

export interface PyExecutionResult {
  stdout: string;
  stderr: string;
  testResults: PyTestCaseResult[];
  allPassed: boolean;
  runtimeError?: string;
}

interface PyodideInstance {
  loadPackage: (packages: string | string[]) => Promise<void>;
  runPythonAsync: (code: string) => Promise<unknown>;
  FS: {
    mkdirTree: (path: string) => void;
    writeFile: (path: string, data: Uint8Array) => void;
  };
}

let pyodidePromise: Promise<PyodideInstance> | null = null;
const mountedDatasets = new Set<string>();

async function getPyodide(): Promise<PyodideInstance> {
  if (!pyodidePromise) {
    pyodidePromise = (async () => {
      const pyodideModuleUrl = `${PYODIDE_BASE_URL}pyodide.mjs`;
      const mod = (await import(/* @vite-ignore */ pyodideModuleUrl)) as {
        loadPyodide: (opts: { indexURL: string }) => Promise<PyodideInstance>;
      };
      return mod.loadPyodide({ indexURL: PYODIDE_BASE_URL });
    })();
  }
  return pyodidePromise;
}

function detectPackages(code: string): string[] {
  const pkgs: string[] = [];
  if (/\bpandas\b/.test(code)) pkgs.push('pandas');
  if (/\bpolars\b/.test(code)) pkgs.push('polars');
  if (/\bpyarrow\b/.test(code) || /\bread_parquet\b/.test(code)) pkgs.push('pyarrow');
  return [...new Set(pkgs)];
}

async function ensurePythonDatasets(pyodide: PyodideInstance, datasetIds: string[]): Promise<void> {
  if (datasetIds.length === 0) return;
  pyodide.FS.mkdirTree('/data');

  await Promise.all(
    datasetIds.map(async (id) => {
      if (mountedDatasets.has(id)) return;
      const spec = DATASETS[id];
      if (!spec) throw new Error(`Unknown dataset identifier: ${id}`);
      const resp = await fetch(withBase(`/data/${spec.fileName}`));
      if (!resp.ok) {
        throw new Error(`Failed to fetch dataset ${spec.fileName} (${resp.status})`);
      }
      const bytes = new Uint8Array(await resp.arrayBuffer());
      pyodide.FS.writeFile(`/data/${spec.fileName}`, bytes);
      mountedDatasets.add(id);
    })
  );
}

export async function runPythonCode(
  userCode: string,
  testCode: string | undefined,
  datasetIds: string[] = []
): Promise<PyExecutionResult> {
  const pyodide = await getPyodide();
  const combinedSource = `${userCode}\n${testCode ?? ''}`;
  const packages = detectPackages(combinedSource);
  if (packages.length > 0) {
    await pyodide.loadPackage(packages);
  }
  await ensurePythonDatasets(pyodide, datasetIds);

  const userLiteral = JSON.stringify(userCode);
  const testsLiteral = JSON.stringify(testCode ?? '');

  const harness = `
import io
import json
import contextlib
import traceback

_stdout_buf = io.StringIO()
_stderr_buf = io.StringIO()
_user_src = ${userLiteral}
_tests_src = ${testsLiteral}
_ns = {"__name__": "__main__"}
_runtime_error = None
_test_results = []

with contextlib.redirect_stdout(_stdout_buf), contextlib.redirect_stderr(_stderr_buf):
    try:
        exec(compile(_user_src, "<solution.py>", "exec"), _ns, _ns)
        if _tests_src.strip():
            exec(compile(_tests_src, "<tests.py>", "exec"), _ns, _ns)
            _test_funcs = [
                (name, obj)
                for name, obj in list(_ns.items())
                if name.startswith("test_") and callable(obj)
            ]
            for _name, _fn in _test_funcs:
                try:
                    _fn()
                    _test_results.append({"name": _name, "passed": True})
                except Exception as _exc:
                    _tb = traceback.format_exception_only(type(_exc), _exc)
                    _msg = "".join(_tb).strip()
                    _test_results.append({"name": _name, "passed": False, "error": _msg})
    except Exception:
        _runtime_error = traceback.format_exc().strip()

json.dumps({
    "stdout": _stdout_buf.getvalue(),
    "stderr": _stderr_buf.getvalue(),
    "testResults": _test_results,
    "runtimeError": _runtime_error,
})
`;

  const rawJson = String(await pyodide.runPythonAsync(harness));
  const parsed = JSON.parse(rawJson) as {
    stdout: string;
    stderr: string;
    testResults: PyTestCaseResult[];
    runtimeError?: string | null;
  };

  const allPassed =
    !parsed.runtimeError &&
    parsed.testResults.length > 0 &&
    parsed.testResults.every((t) => t.passed);

  return {
    stdout: parsed.stdout,
    stderr: parsed.stderr,
    testResults: parsed.testResults,
    allPassed,
    runtimeError: parsed.runtimeError ?? undefined,
  };
}
