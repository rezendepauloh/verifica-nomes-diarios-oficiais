🌐 **Language / Idioma:** **English** | [Português (PT-BR)](estrutura_de_diretorios_slugs.pt-BR.md)

# 🏛️ Slugs & Exam Notices Uploads Structure

This document details the PDF file storage architectural standard adopted for the **Exam Notices Hub**.

---

## 1. Previous Problem
In the initial model, all PDF files (both original registered notices and amendment notices downloaded by exam board APIs) were placed in the root of `uploads/editais/`.  
As exams with multiple addenda and amendments were added (Notice 2, Announcement 1, Content Amendment, etc.), the folder became disorganized and prone to name collisions or accumulation of orphan files.

---

## 2. New Architecture with Per-Exam Subdirectories

Each exam now has its own folder inside `uploads/editais/`:

```text
uploads/
└── editais/
    ├── cgu_26_affc/                                                    # Exam Slug
    │   ├── 1793822239_Edital_CGU.pdf                                   # Original Notice
    │   └── Edital_no_2_Retificacao_do_subitem_6.2.4_...pdf             # Amendment with friendly name
    ├── tjms_analista_ti_2026/
    └── progep_ufms_2026/
```

---

## 3. Slug Resolution and Generation (`src/config.py`)

The `get_concurso_slug(titulo, ano, link_oficial)` function follows a priority policy:

1. **Exam Board Slug (Cebraspe / Exam URLs)**:
   - If the exam has a link like `https://www.cebraspe.org.br/concursos/cgu_26_affc`, the extracted slug is `cgu_26_affc`.
2. **Fallback Slug by Title and Year**:
   - Converts the title to accent-free ASCII, lowercase, replacing spaces and special characters with underscores (`_`), appending the year:
   - `"Técnico MPE MS"`, `2026` $\rightarrow$ `tecnico_mpe_ms_2026`.

---

## 4. Resilient Path Resolution (`resolve_pdf_path`)

To ensure compatibility both on the host and inside the Docker container:
1. Checks if the given path already exists as an absolute path in the filesystem.
2. Checks relative to the project root (`ROOT_DIR / path`).
3. Checks in the notices root (`EDITAIS_DIR / filename`).
4. **Recursive Search**: Executes `EDITAIS_DIR.glob("**/{filename}")` to locate the file in any existing exam subfolder.
