# -*- coding: utf-8 -*-
"""
Testes unitários para utilitários centrais (src/config.py e src/terminal.py).
"""
import os
import unittest
from pathlib import Path
from unittest.mock import patch

from src.config import (
    get_concurso_slug,
    get_system_timezone,
    get_monitored_names,
    check_scan_running,
)
from src import terminal


class TestConfigHelpers(unittest.TestCase):
    def test_get_concurso_slug_cebraspe_url(self):
        slug = get_concurso_slug(
            titulo="Concurso CGU",
            ano=2026,
            link_oficial="https://www.cebraspe.org.br/concursos/cgu_26_affc",
        )
        self.assertEqual(slug, "cgu_26_affc")

    def test_get_concurso_slug_fallback_normalizes_accents(self):
        slug = get_concurso_slug(titulo="Polícia Federal — Área TI", ano=2026, link_oficial="")
        self.assertEqual(slug, "policia_federal_area_ti_2026")

    def test_get_system_timezone_valid_and_fallback(self):
        with patch.dict(os.environ, {"TZ": "America/Sao_Paulo"}):
            tz = get_system_timezone()
            self.assertEqual(str(tz), "America/Sao_Paulo")

        with patch.dict(os.environ, {"TZ": "Timezone/Inexistente"}):
            tz = get_system_timezone()
            self.assertEqual(str(tz), "America/Campo_Grande")

    def test_get_monitored_names_env_fallback(self):
        with patch("src.database.db.get_active_monitored_names", return_value=[]):
            with patch.dict(os.environ, {"MONITOR_NAMES": "Ana Silva, João Souza"}):
                names = get_monitored_names()
                self.assertEqual(names, ["Ana Silva", "João Souza"])

    def test_check_scan_running_absent_lock(self):
        with patch("src.config.get_lock_file", return_value=Path("/tmp/nonexistent_diarios_lock_99999.lock")):
            self.assertFalse(check_scan_running())


class TestTerminalHelpers(unittest.TestCase):
    def test_terminal_output_helpers(self):
        with patch("builtins.print") as mock_print:
            terminal.log("Mensagem teste", symbol="OK", color=terminal.GREEN)
            terminal.print_header("Cabeçalho")
            terminal.print_section("Seção")
            terminal.print_box_row("Linha")
            self.assertGreaterEqual(mock_print.call_count, 5)
