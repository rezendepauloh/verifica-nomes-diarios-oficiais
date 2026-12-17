# -*- coding: utf-8 -*-
"""
Barreira Automática de Documentação ("Docs as Code").
Garante sincronia contínua entre código-fonte, testes, .env-example e documentação (README.md, AGENTS.md, Docs/).
"""
import ast
import re
import unittest
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
DOCS_DIR = ROOT_DIR / "Docs"
README_PATH = ROOT_DIR / "README.md"
AGENTS_PATH = ROOT_DIR / "AGENTS.md"
TESTS_DOC_PATH = DOCS_DIR / "testes" / "suite_de_testes_automatizados.md"
ENV_EXAMPLE_PATH = ROOT_DIR / ".env-example"
CLI_SCRIPT_PATH = ROOT_DIR / "00-iniciar.sh"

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
        """Todo arquivo .md em Docs/ deve estar indexado no respectivo índice (EN e PT-BR)."""
        docs_readme_en = (DOCS_DIR / "README.md").read_text(encoding="utf-8")
        docs_readme_pt = (DOCS_DIR / "README.pt-BR.md").read_text(encoding="utf-8")
        root_readme_en = README_PATH.read_text(encoding="utf-8")
        root_readme_pt = (ROOT_DIR / "README.pt-BR.md").read_text(encoding="utf-8")

        orphans_in_docs_readme = []
        orphans_in_root_readme = []

        for md_file in sorted(DOCS_DIR.rglob("*.md")):
            if md_file in (DOCS_DIR / "README.md", DOCS_DIR / "README.pt-BR.md"):
                continue
            rel_from_docs = md_file.relative_to(DOCS_DIR).as_posix()
            rel_from_root = md_file.relative_to(ROOT_DIR).as_posix()

            if md_file.name.endswith(".pt-BR.md"):
                if rel_from_docs not in docs_readme_pt:
                    orphans_in_docs_readme.append(rel_from_docs)
                if rel_from_root not in root_readme_pt:
                    orphans_in_root_readme.append(rel_from_root)
            else:
                if rel_from_docs not in docs_readme_en:
                    orphans_in_docs_readme.append(rel_from_docs)
                if rel_from_root not in root_readme_en:
                    orphans_in_root_readme.append(rel_from_root)

        self.assertEqual(
            orphans_in_docs_readme,
            [],
            f"Arquivos órfãos (ausentes em Docs/README*.md): {orphans_in_docs_readme}",
        )
        self.assertEqual(
            orphans_in_root_readme,
            [],
            f"Arquivos órfãos (ausentes em README*.md): {orphans_in_root_readme}",
        )

    def test_bilingual_docs_pairs_and_script(self):
        """Todo arquivo .md em inglês (README.md e Docs/) deve ter seu par .pt-BR.md e vice-versa."""
        import subprocess

        script_path = ROOT_DIR / "scripts" / "check-docs-i18n.sh"
        self.assertTrue(script_path.exists(), "Script scripts/check-docs-i18n.sh não encontrado.")
        result = subprocess.run(
            ["bash", str(script_path)],
            cwd=str(ROOT_DIR),
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(
            result.returncode,
            0,
            f"scripts/check-docs-i18n.sh falhou:\n{result.stdout}\n{result.stderr}",
        )

    def test_no_broken_relative_markdown_links(self):
        """Nenhum link Markdown relativo em README*.md, AGENTS.md ou Docs/**/*.md pode estar quebrado."""
        md_files = [README_PATH, ROOT_DIR / "README.pt-BR.md", AGENTS_PATH] + sorted(DOCS_DIR.rglob("*.md"))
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

    @staticmethod
    def _python_symbol_exists(py_path: Path, symbol: str) -> bool:
        """Valida via AST se um símbolo (função, classe, Classe.metodo ou constante) existe em um arquivo .py."""
        tree = ast.parse(py_path.read_text(encoding="utf-8"), filename=str(py_path))
        parts = symbol.split(".")

        def _find_in_body(body, target_name: str):
            for node in body:
                if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
                    if node.name == target_name:
                        return node
                elif isinstance(node, ast.Assign):
                    for t in node.targets:
                        if isinstance(t, ast.Name) and t.id == target_name:
                            return node
                elif isinstance(node, ast.AnnAssign):
                    if isinstance(node.target, ast.Name) and node.target.id == target_name:
                        return node
            return None

        current_body = tree.body
        for idx, part in enumerate(parts):
            found = _find_in_body(current_body, part)
            if found is None:
                return False
            if idx < len(parts) - 1:
                if not hasattr(found, "body"):
                    return False
                current_body = found.body
        return True

    @staticmethod
    def _generic_symbol_exists(file_path: Path, symbol: str) -> bool:
        """Valida via regex se um símbolo existe em scripts Bash, Rust ou outras linguagens."""
        content = file_path.read_text(encoding="utf-8")
        esc = re.escape(symbol)
        if file_path.suffix == ".sh":
            pattern = rf"(?:^\s*(?:function\s+)?{esc}\s*\(\)|^\s*{esc}=)"
        else:
            pattern = rf"\b(?:fn|struct|enum|trait|const|type|def|class|function)\s+{esc}\b"
        return re.search(pattern, content, flags=re.MULTILINE) is not None

    def test_doc_ref_markers_point_to_existing_files_and_symbols(self):
        """Toda marcação <!-- doc-ref: caminho/arquivo::simbolo --> nos Markdowns deve apontar para arquivo e símbolo reais."""
        md_files = [README_PATH, AGENTS_PATH] + sorted(DOCS_DIR.rglob("*.md"))
        doc_ref_pattern = re.compile(r"<!--\s*doc-ref:\s*([^\s>]+)\s*-->")
        broken_refs = []
        total_refs = 0

        for md_file in md_files:
            content = _strip_fenced_code_blocks(md_file.read_text(encoding="utf-8"))
            content = re.sub(r"`[^`\n]+`", "", content)
            for match in doc_ref_pattern.finditer(content):
                total_refs += 1
                ref = match.group(1).strip()
                if "::" in ref:
                    rel_path_str, symbol = ref.split("::", 1)
                else:
                    rel_path_str, symbol = ref, None

                target_file = ROOT_DIR / rel_path_str
                if not target_file.exists():
                    broken_refs.append(f"{md_file.relative_to(ROOT_DIR)} -> arquivo ausente: {rel_path_str}")
                    continue

                if symbol:
                    if target_file.suffix == ".py":
                        exists = self._python_symbol_exists(target_file, symbol)
                    else:
                        exists = self._generic_symbol_exists(target_file, symbol)
                    if not exists:
                        broken_refs.append(f"{md_file.relative_to(ROOT_DIR)} -> símbolo ausente: {ref}")

        self.assertGreater(total_refs, 0, "Nenhuma marcação <!-- doc-ref: ... --> encontrada na documentação.")
        self.assertEqual(
            broken_refs,
            [],
            "Referências doc-ref quebradas encontradas:\n" + "\n".join(broken_refs),
        )

    def test_cli_flags_documented_in_readme(self):
        """Toda flag CLI (--flag) do orquestrador 00-iniciar.sh deve estar documentada no README.md."""
        self.assertTrue(CLI_SCRIPT_PATH.exists(), "00-iniciar.sh não encontrado na raiz.")
        cli_text = CLI_SCRIPT_PATH.read_text(encoding="utf-8")
        readme_text = README_PATH.read_text(encoding="utf-8")

        # Extrai flags --nome declaradas nos padrões de case do CLI (ex: --start|-s|--run))
        case_flags = set()
        for line in cli_text.splitlines():
            stripped = line.strip()
            if stripped.startswith("--") and stripped.endswith(")"):
                for token in stripped[:-1].split("|"):
                    token = token.strip()
                    if token.startswith("--"):
                        case_flags.add(token)

        missing_flags = sorted(flag for flag in case_flags if flag not in readme_text)
        self.assertEqual(
            missing_flags,
            [],
            f"Flags CLI de 00-iniciar.sh ausentes no README.md: {missing_flags}",
        )
