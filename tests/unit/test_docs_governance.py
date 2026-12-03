# -*- coding: utf-8 -*-
"""
Barreira Automática de Documentação ("Docs as Code").
Garante sincronia contínua entre código-fonte, testes, .env-example e documentação (README.md, AGENTS.md, Docs/).
"""
import re
import unittest
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
DOCS_DIR = ROOT_DIR / "Docs"
README_PATH = ROOT_DIR / "README.md"
AGENTS_PATH = ROOT_DIR / "AGENTS.md"
TESTS_DOC_PATH = DOCS_DIR / "testes" / "suite_de_testes_automatizados.md"
ENV_EXAMPLE_PATH = ROOT_DIR / ".env-example"

# Variáveis de ambiente de sistema/bibliotecas que não pertencem ao .env-example
IGNORED_ENV_VARS = {
    "REQUESTS_CA_BUNDLE",
    "SSL_CERT_FILE",
}

# Diretórios runtime / gitignored ignorados na validação de links relativos
IGNORED_LINK_PREFIXES = (
    "data/",
    "uploads/",
    "logs/",
    "static/",
)


def _strip_fenced_code_blocks(markdown_text: str) -> str:
    """Remove blocos de código cercados por crases (``` ... ```) antes de extrair links."""
    return re.sub(r"```.*?```", "", markdown_text, flags=re.DOTALL)


class TestDocsGovernance(unittest.TestCase):
    def test_all_docs_have_valid_h1_title(self):
        """Todo arquivo .md em Docs/ deve começar com um título '# H1' válido."""
        missing_h1 = []
        for md_file in sorted(DOCS_DIR.rglob("*.md")):
            content = md_file.read_text(encoding="utf-8")
            stripped = _strip_fenced_code_blocks(content)
            has_h1 = any(re.match(r"^#\s+\S+", line) for line in stripped.splitlines())
            if not has_h1:
                missing_h1.append(str(md_file.relative_to(ROOT_DIR)))

        self.assertEqual(
            missing_h1,
            [],
            f"Arquivos em Docs/ sem título '# H1' válido: {missing_h1}",
        )

    def test_no_orphan_docs(self):
        """Todo arquivo .md em Docs/ (exceto Docs/README.md) deve estar indexado em Docs/README.md e README.md."""
        docs_readme = (DOCS_DIR / "README.md").read_text(encoding="utf-8")
        root_readme = README_PATH.read_text(encoding="utf-8")

        orphans_in_docs_readme = []
        orphans_in_root_readme = []

        for md_file in sorted(DOCS_DIR.rglob("*.md")):
            if md_file == DOCS_DIR / "README.md":
                continue
            rel_from_docs = md_file.relative_to(DOCS_DIR).as_posix()
            rel_from_root = md_file.relative_to(ROOT_DIR).as_posix()

            if rel_from_docs not in docs_readme:
                orphans_in_docs_readme.append(rel_from_docs)
            if rel_from_root not in root_readme:
                orphans_in_root_readme.append(rel_from_root)

        self.assertEqual(
            orphans_in_docs_readme,
            [],
            f"Arquivos órfãos (ausentes em Docs/README.md): {orphans_in_docs_readme}",
        )
        self.assertEqual(
            orphans_in_root_readme,
            [],
            f"Arquivos órfãos (ausentes em README.md): {orphans_in_root_readme}",
        )

    def test_no_broken_relative_markdown_links(self):
        """Nenhum link Markdown relativo em README.md, AGENTS.md ou Docs/**/*.md pode estar quebrado."""
        md_files = [README_PATH, AGENTS_PATH] + sorted(DOCS_DIR.rglob("*.md"))
        link_pattern = re.compile(r"!?\[[^\]]*\]\(([^)]+)\)")
        broken_links = []

        for md_file in md_files:
            content = _strip_fenced_code_blocks(md_file.read_text(encoding="utf-8"))
            for match in link_pattern.finditer(content):
                raw_target = match.group(1).strip()
                # Ignora links externos, mailto, âncoras internas ou file://
                if raw_target.startswith(("http://", "https://", "mailto:", "#", "file://")):
                    continue
                # Remove âncora (#...) e título opcional
                target_path_str = raw_target.split("#", 1)[0].split(" ", 1)[0].strip()
                if not target_path_str:
                    continue
                if target_path_str.startswith(IGNORED_LINK_PREFIXES):
                    continue

                resolved = (md_file.parent / target_path_str).resolve()
                if not resolved.exists():
                    broken_links.append(
                        f"{md_file.relative_to(ROOT_DIR)} -> {raw_target}"
                    )

        self.assertEqual(
            broken_links,
            [],
            f"Links Markdown relativos quebrados encontrados:\n" + "\n".join(broken_links),
        )

    def test_code_modules_and_tests_are_documented(self):
        """Todos os módulos de src/, scripts principais e arquivos de teste devem estar documentados."""
        combined_docs = "\n".join([
            README_PATH.read_text(encoding="utf-8"),
            AGENTS_PATH.read_text(encoding="utf-8"),
            TESTS_DOC_PATH.read_text(encoding="utf-8"),
        ])

        missing_items = []

        # 1. Módulos Python em src/ (exceto __init__.py)
        for py_file in sorted((ROOT_DIR / "src").rglob("*.py")):
            if py_file.name == "__init__.py":
                continue
            if py_file.name not in combined_docs:
                missing_items.append(py_file.relative_to(ROOT_DIR).as_posix())

        # 2. Arquivos de teste em tests/unit e tests/integration
        for folder in ("unit", "integration"):
            for test_file in sorted((ROOT_DIR / "tests" / folder).glob("test_*.py")):
                if test_file.name not in combined_docs:
                    missing_items.append(test_file.relative_to(ROOT_DIR).as_posix())

        # 3. Scripts e orquestradores na raiz
        for root_item in (
            "app.py",
            "00-iniciar.sh",
            "00-iniciar.cmd",
            "Dockerfile",
            "docker-compose.yml",
            "docker-compose.server.yml",
        ):
            if (ROOT_DIR / root_item).exists() and root_item not in combined_docs:
                missing_items.append(root_item)

        self.assertEqual(
            missing_items,
            [],
            f"Módulos/scripts/testes não listados na documentação principal: {missing_items}",
        )

    def test_all_env_vars_documented_in_env_example(self):
        """Toda variável de ambiente lida em src/ ou app.py deve estar documentada em .env-example."""
        self.assertTrue(ENV_EXAMPLE_PATH.exists(), ".env-example não encontrado na raiz do repositório.")
        env_example_text = ENV_EXAMPLE_PATH.read_text(encoding="utf-8")

        # Extrai chaves definidas (ativas ou comentadas) no .env-example
        documented_vars = set(
            re.findall(r"^\s*#?\s*([A-Z][A-Z0-9_]+)\s*=", env_example_text, flags=re.MULTILINE)
        )

        # Extrai variáveis lidas no código via os.getenv / os.environ.get / source_env.get
        env_read_pattern = re.compile(
            r"""(?:os\.getenv|os\.environ\.get|source_env\.get)\(\s*["']([A-Z][A-Z0-9_]+)["']"""
        )
        code_files = [ROOT_DIR / "app.py"] + sorted((ROOT_DIR / "src").rglob("*.py"))
        missing_vars = set()

        for py_file in code_files:
            content = py_file.read_text(encoding="utf-8")
            for var_name in env_read_pattern.findall(content):
                if var_name in IGNORED_ENV_VARS:
                    continue
                if var_name not in documented_vars:
                    missing_vars.add(var_name)

        self.assertEqual(
            sorted(missing_vars),
            [],
            f"Variáveis de ambiente lidas no código mas ausentes em .env-example: {sorted(missing_vars)}",
        )
