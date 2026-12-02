import json
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

LAB_ROOT = Path(__file__).resolve().parent.parent
SOLUTION_DIR = LAB_ROOT / "solution"
STARTER_DIR = LAB_ROOT / "starter"


def _find_cached_plugin_dir() -> str | None:
    cache_root = Path("/opt/tf-cache")
    if cache_root.exists() and (cache_root / "registry.terraform.io").exists():
        return str(cache_root)
    return None


def run_tf(cwd: Path, *args: str, use_cache: bool = True) -> subprocess.CompletedProcess[str]:
    env = os.environ.copy()
    if use_cache:
        env.setdefault("TF_PLUGIN_CACHE_DIR", "/opt/tf-cache")
    else:
        env.pop("TF_PLUGIN_CACHE_DIR", None)
    return subprocess.run(
        ["terraform", f"-chdir={cwd}", *args],
        capture_output=True,
        text=True,
        env=env,
        check=False,
    )


def plan_to_json(src_dir: Path) -> dict:
    with tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp) / "tf"
        shutil.copytree(src_dir, work, ignore=shutil.ignore_patterns(".terraform", "tfplan", ".terraform.lock.hcl"))
        init_args = ["init", "-input=false"]
        plugin_dir = _find_cached_plugin_dir()
        if plugin_dir:
            init_args.append(f"-plugin-dir={plugin_dir}")

        init_res = run_tf(work, *init_args, use_cache=(plugin_dir is None))
        assert init_res.returncode == 0, f"terraform init failed:\n{init_res.stderr}"

        val_res = run_tf(work, "validate")
        assert val_res.returncode == 0, f"terraform validate failed:\n{val_res.stderr}"

        plan_file = work / "tfplan"
        plan_res = run_tf(work, "plan", "-input=false", f"-out={plan_file}")
        assert plan_res.returncode == 0, f"terraform plan failed:\n{plan_res.stderr}"

        show_res = run_tf(work, "show", "-json", str(plan_file))
        assert show_res.returncode == 0, f"terraform show failed:\n{show_res.stderr}"
        return json.loads(show_res.stdout)


def extract_planned_resources(plan: dict) -> dict[str, list[dict]]:
    by_type: dict[str, list[dict]] = {}
    for change in plan.get("resource_changes", []):
        rtype = change["type"]
        after = change.get("change", {}).get("after") or {}
        by_type.setdefault(rtype, []).append(after)
    return by_type


def test_solution_fmt_validate_and_security_plan() -> None:
    fmt_res = run_tf(SOLUTION_DIR, "fmt", "-check", "-recursive")
    assert fmt_res.returncode == 0, f"terraform fmt check failed:\n{fmt_res.stdout}{fmt_res.stderr}"

    plan = plan_to_json(SOLUTION_DIR)
    res_map = extract_planned_resources(plan)

    expected_types = {
        "aws_kms_key",
        "aws_s3_bucket",
        "aws_s3_bucket_versioning",
        "aws_s3_bucket_server_side_encryption_configuration",
        "aws_s3_bucket_public_access_block",
        "aws_s3_bucket_lifecycle_configuration",
        "aws_iam_role",
        "aws_iam_policy",
        "aws_iam_role_policy_attachment",
    }
    missing = expected_types - set(res_map.keys())
    assert not missing, f"Missing planned resources: {sorted(missing)}"

    # Verify KMS rotation and S3 hardening flags
    assert res_map["aws_kms_key"][0]["enable_key_rotation"] is True
    pab = res_map["aws_s3_bucket_public_access_block"][0]
    for flag in ("block_public_acls", "block_public_policy", "ignore_public_acls", "restrict_public_buckets"):
        assert pab[flag] is True, f"Public access block {flag} must be true"

    versioning_cfg = res_map["aws_s3_bucket_versioning"][0]["versioning_configuration"][0]
    assert versioning_cfg["status"] == "Enabled"

    lifecycle_rules = res_map["aws_s3_bucket_lifecycle_configuration"][0]["rule"]
    assert lifecycle_rules[0]["status"] == "Enabled"
    assert lifecycle_rules[0]["abort_incomplete_multipart_upload"][0]["days_after_initiation"] == 7

    # Inspect configured IAM policy document statements (because S3/KMS ARNs resolve after apply)
    cfg_resources = plan.get("configuration", {}).get("root_module", {}).get("resources", [])
    perm_docs = [
        r for r in cfg_resources
        if r.get("mode") == "data"
        and r.get("type") == "aws_iam_policy_document"
        and r.get("name") == "lake_ingestor_permissions"
    ]
    assert len(perm_docs) == 1
    statements = perm_docs[0]["expressions"]["statement"]
    assert len(statements) == 3
    all_actions: list[str] = []
    for stmt in statements:
        actions = stmt["actions"]["constant_value"]
        assert "s3:*" not in actions and "*" not in actions, f"Overbroad IAM action: {actions}"
        all_actions.extend(actions)
    assert "s3:GetObject" in all_actions and "s3:PutObject" in all_actions and "kms:GenerateDataKey" in all_actions


def test_starter_fails_security_and_hardening_checks() -> None:
    plan = plan_to_json(STARTER_DIR)
    res_map = extract_planned_resources(plan)
    assert "aws_s3_bucket_public_access_block" not in res_map
    assert "aws_s3_bucket_lifecycle_configuration" not in res_map
    iam_doc = json.loads(res_map["aws_iam_policy"][0]["policy"])
    assert any(s.get("Action") == "s3:*" and s.get("Resource") == "*" for s in iam_doc["Statement"])
