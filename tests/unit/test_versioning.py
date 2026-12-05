import re
import subprocess
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[2]
SEMVER_RE = re.compile(r"^\d+\.\d+\.\d+$")


def test_version_file_exists_and_is_semver():
    version_file = ROOT_DIR / "VERSION"
    assert version_file.exists(), "Arquivo VERSION não encontrado na raiz do projeto."
    version = version_file.read_text(encoding="utf-8").strip()
    assert SEMVER_RE.match(version), (
        f"VERSION deve seguir o formato SemVer X.Y.Z, encontrado: {version!r}"
    )


def test_language_manifests_synced_with_version():
    version = (ROOT_DIR / "VERSION").read_text(encoding="utf-8").strip()
    pyproject = ROOT_DIR / "pyproject.toml"
    if pyproject.exists():
        content = pyproject.read_text(encoding="utf-8")
        match = re.search(r'^version\s*=\s*"([^"]+)"', content, re.MULTILINE)
        assert match, "Campo version não encontrado em pyproject.toml."
        assert match.group(1) == version, (
            f"pyproject.toml ({match.group(1)}) dessincronizado com VERSION ({version})."
        )


def test_functional_changes_require_version_bump():
    result = subprocess.run(
        ["git", "status", "--porcelain"],
        cwd=ROOT_DIR,
        capture_output=True,
        text=True,
        check=False,
    )
    if result.returncode != 0:
        return

    changed_files = [
        line[3:].strip().split(" -> ")[-1]
        for line in result.stdout.splitlines()
        if line.strip()
    ]
    if not changed_files:
        return

    functional_changes = [
        f
        for f in changed_files
        if f.startswith("src/") or f in {"app.py", "Dockerfile", "docker-compose.yml", "docker-compose.server.yml"}
    ]
    if functional_changes:
        assert "VERSION" in changed_files, (
            "Alterações funcionais detectadas no working tree sem atualização em VERSION: "
            + ", ".join(functional_changes)
        )
