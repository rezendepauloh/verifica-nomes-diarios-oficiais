# -*- coding: utf-8 -*-
"""
Helper universal de testes para o Verificador de Diários Oficiais.
Garante mocks seguros e transparentes de dependências de terceiros (dotenv, pdfplumber, bs4, streamlit, pandas, requests)
permitindo que a suíte inteira rode com 100% de confiabilidade e isolamento tanto no host local
quanto dentro do contêiner Docker.
"""

import importlib.util
import sys
import types
from unittest.mock import MagicMock

def _is_installed(pkg_name: str) -> bool:
    """Verifica se um pacote está instalado sem emitir avisos de import estático para o LSP da IDE."""
    if pkg_name in sys.modules and getattr(sys.modules[pkg_name], "__spec__", None) is None:
        return False
    try:
        return importlib.util.find_spec(pkg_name) is not None
    except (ValueError, ModuleNotFoundError):
        return False

# 0. Mock seguro de requests (e urllib3) para execução offline/sandbox
if _is_installed("requests"):
    import requests
else:
    mock_requests = types.ModuleType("requests")
    mock_exceptions = types.ModuleType("requests.exceptions")

    class RequestException(Exception):
        pass

    class Timeout(RequestException):
        pass

    class ConnectionError(RequestException):
        pass

    class HTTPError(RequestException):
        pass

    class SSLError(RequestException):
        pass

    mock_exceptions.RequestException = RequestException
    mock_exceptions.Timeout = Timeout
    mock_exceptions.ConnectionError = ConnectionError
    mock_exceptions.HTTPError = HTTPError
    mock_exceptions.SSLError = SSLError

    mock_requests.exceptions = mock_exceptions
    mock_requests.RequestException = RequestException
    mock_requests.Timeout = Timeout
    mock_requests.ConnectionError = ConnectionError
    mock_requests.HTTPError = HTTPError
    mock_requests.SSLError = SSLError
    mock_requests.get = MagicMock()
    mock_requests.post = MagicMock()
    mock_requests.head = MagicMock()
    mock_requests.request = MagicMock()
    mock_requests.Session = MagicMock
    mock_requests.Response = MagicMock

    sys.modules["requests"] = mock_requests
    sys.modules["requests.exceptions"] = mock_exceptions

if not _is_installed("urllib3"):
    mock_urllib3 = types.ModuleType("urllib3")
    mock_urllib3_exceptions = types.ModuleType("urllib3.exceptions")
    mock_urllib3_exceptions.InsecureRequestWarning = Warning
    mock_urllib3.exceptions = mock_urllib3_exceptions
    mock_urllib3.disable_warnings = MagicMock()
    sys.modules["urllib3"] = mock_urllib3
    sys.modules["urllib3.exceptions"] = mock_urllib3_exceptions

# 1. Mock seguro de python-dotenv
if _is_installed("dotenv"):
    import dotenv
else:
    mock_dotenv = types.ModuleType("dotenv")
    mock_dotenv.load_dotenv = MagicMock(return_value=True)
    mock_dotenv.dotenv_values = MagicMock(return_value={})
    sys.modules["dotenv"] = mock_dotenv

# 2. Mock seguro de pdfplumber
if _is_installed("pdfplumber"):
    import pdfplumber
else:
    mock_pdfplumber = types.ModuleType("pdfplumber")
    mock_pdf_doc = MagicMock()
    mock_page = MagicMock()
    mock_page.extract_text = MagicMock(return_value="Texto de edital simulado")
    mock_pdf_doc.pages = [mock_page]
    mock_pdf_doc.__enter__ = MagicMock(return_value=mock_pdf_doc)
    mock_pdf_doc.__exit__ = MagicMock(return_value=None)
    mock_pdfplumber.open = MagicMock(return_value=mock_pdf_doc)
    sys.modules["pdfplumber"] = mock_pdfplumber

# 3. Mock seguro de BeautifulSoup4
if _is_installed("bs4"):
    import bs4
else:
    mock_bs4 = types.ModuleType("bs4")
    class MockBeautifulSoup:
        def __init__(self, markup="", features="html.parser", attrs=None, *args, **kwargs):
            self._text = str(markup)
            self._attrs = dict(attrs or {})

        def __getitem__(self, key):
            return self._attrs[key]

        def get(self, key, default=None):
            return self._attrs.get(key, default)

        def __str__(self):
            return self._text

        def get_text(self, separator=" ", strip=False, *args, **kwargs):
            import re
            text = re.sub(r"<[^>]+>", separator, self._text)
            text = re.sub(r"\s+", " ", text)
            return text.strip() if strip else text

        def find(self, name=None, attrs=None, href=None, class_=None, *args, **kwargs):
            results = self.find_all(name=name, attrs=attrs, href=href, class_=class_, *args, **kwargs)
            return results[0] if results else None

        def find_all(self, name=None, attrs=None, href=None, class_=None, *args, **kwargs):
            import re
            results = []
            if class_:
                pattern = re.compile(
                    rf'<([a-zA-Z0-9]+)[^>]*\bclass=["\'][^"\']*\b{re.escape(str(class_))}\b[^"\']*["\'][^>]*>(.*?)</\1>',
                    re.DOTALL | re.IGNORECASE,
                )
                for m in pattern.finditer(self._text):
                    results.append(MockBeautifulSoup(m.group(2)))
                return results
            if name == "a" or href is not None:
                a_pattern = re.compile(
                    r'<a\b([^>]*)>(.*?)</a>',
                    re.DOTALL | re.IGNORECASE,
                )
                for m in a_pattern.finditer(self._text):
                    attr_str, inner = m.group(1), m.group(2)
                    href_m = re.search(r'\bhref=["\']([^"\']+)["\']', attr_str, re.IGNORECASE)
                    href_val = href_m.group(1) if href_m else None
                    if href is True and not href_val:
                        continue
                    if callable(href) and not href(href_val):
                        continue
                    if isinstance(href, str) and href_val != href:
                        continue
                    tag_attrs = {"href": href_val} if href_val is not None else {}
                    results.append(MockBeautifulSoup(inner, attrs=tag_attrs))
                return results
            if isinstance(name, str):
                tag_pattern = re.compile(
                    rf'<{re.escape(name)}\b[^>]*>(.*?)</{re.escape(name)}>',
                    re.DOTALL | re.IGNORECASE,
                )
                for m in tag_pattern.finditer(self._text):
                    results.append(MockBeautifulSoup(m.group(1)))
                return results
            return results
    mock_bs4.BeautifulSoup = MockBeautifulSoup
    sys.modules["bs4"] = mock_bs4

# 4. Mock seguro de Streamlit
if _is_installed("streamlit"):
    import streamlit as st
else:
    mock_st = types.ModuleType("streamlit")
    mock_st.session_state = {}
    mock_st.query_params = {}

    def _decorator_helper(*args, **kwargs):
        if len(args) == 1 and callable(args[0]) and not kwargs:
            return args[0]
        return lambda fn: fn

    mock_st.dialog = _decorator_helper
    mock_st.cache_data = _decorator_helper
    mock_st.cache_resource = _decorator_helper
    mock_st.radio = MagicMock(return_value="dashboard")
    mock_st.button = MagicMock(return_value=False)
    mock_st.selectbox = MagicMock(return_value="Todos")
    mock_st.markdown = MagicMock()
    mock_st.toast = MagicMock()
    mock_st.info = MagicMock()
    mock_st.success = MagicMock()
    mock_st.warning = MagicMock()
    mock_st.error = MagicMock()
    mock_st.columns = MagicMock(side_effect=lambda spec: [MagicMock() for _ in range(len(spec) if isinstance(spec, list) else int(spec))])
    mock_st.tabs = MagicMock(side_effect=lambda tabs: [MagicMock() for _ in range(len(tabs))])
    mock_st.rerun = MagicMock()

    mock_sidebar = MagicMock()
    mock_sidebar.selectbox = MagicMock(return_value=10)
    mock_sidebar.checkbox = MagicMock(return_value=True)
    mock_sidebar.markdown = MagicMock()
    mock_sidebar.caption = MagicMock()
    mock_st.sidebar = mock_sidebar

    mock_comp = types.ModuleType("streamlit.components")
    mock_comp_v1 = types.ModuleType("streamlit.components.v1")
    mock_comp_v1.html = MagicMock()
    mock_comp.v1 = mock_comp_v1
    mock_st.components = mock_comp

    sys.modules["streamlit"] = mock_st
    sys.modules["streamlit.components"] = mock_comp
    sys.modules["streamlit.components.v1"] = mock_comp_v1

# 5. Mock seguro de Pandas
if _is_installed("pandas"):
    import pandas as pd
else:
    mock_pd = types.ModuleType("pandas")

    class MockDataFrame:
        def __init__(self, data=None, columns=None, *args, **kwargs):
            if isinstance(data, list) and len(data) > 0 and isinstance(data[0], (list, tuple)):
                cols = list(columns) if columns else [f"col_{i}" for i in range(len(data[0]))]
                self.data = {cols[i]: [row[i] for row in data] for i in range(len(cols))}
                self.columns = cols
            elif isinstance(data, dict):
                self.data = dict(data)
                self.columns = columns or list(self.data.keys())
            else:
                self.data = {}
                self.columns = columns or []
            self.empty = len(self.data) == 0

        def sort_values(self, *args, **kwargs):
            return self

        def copy(self):
            return MockDataFrame(data=dict(self.data), columns=list(self.columns))

    mock_pd.DataFrame = MockDataFrame
    mock_pd.to_datetime = MagicMock(side_effect=lambda x, **kw: x)
    mock_pd.isna = lambda x: x is None or str(x).strip().lower() in ["none", "nan", ""]
    sys.modules["pandas"] = mock_pd
