🌐 **Language / Idioma:** **English** | [Português (PT-BR)](modelagem_banco_de_dados.pt-BR.md)

# 🏛️ SQLite Database Modeling (results.db)

The database uses SQLite 3 with persistence in the local file `./data/results.db` (mapped as a volume in the Docker container).

---

## 1. Main Tables Schema

### Table `editais`
Stores the exams registered in the Exam Notices Hub:
```sql
CREATE TABLE editais (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    titulo TEXT NOT NULL,
    cargo TEXT DEFAULT '',
    banca TEXT DEFAULT '',
    ano INTEGER DEFAULT 2026,
    interessado TEXT DEFAULT 'Ambos',
    status TEXT DEFAULT 'Em Andamento',
    arquivo_nome TEXT NOT NULL,
    arquivo_path TEXT NOT NULL,
    link_oficial TEXT DEFAULT '',
    total_paginas INTEGER DEFAULT 0,
    observacoes TEXT DEFAULT '',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Table `edital_cronograma`
Stores events and critical dates extracted from exam notices:
```sql
CREATE TABLE edital_cronograma (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    edital_id INTEGER NOT NULL,
    evento TEXT NOT NULL,
    data_inicio TEXT,
    data_fim TEXT,
    data_limite TEXT,
    status TEXT DEFAULT 'Previsto',
    observacao TEXT DEFAULT '',
    ordem INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (edital_id) REFERENCES editais (id) ON DELETE CASCADE
);
```

### Table `edital_verticalizado`
Stores the syllabus grid and study progress:
```sql
CREATE TABLE edital_verticalizado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    edital_id INTEGER NOT NULL,
    disciplina TEXT NOT NULL,
    topico TEXT NOT NULL,
    subtopico TEXT DEFAULT '',
    peso REAL DEFAULT 1.0,
    questoes_previstas INTEGER DEFAULT 0,
    teoria_concluida INTEGER DEFAULT 0,
    resumo_concluido INTEGER DEFAULT 0,
    questoes_concluidas INTEGER DEFAULT 0,
    revisao_1 INTEGER DEFAULT 0,
    revisao_2 INTEGER DEFAULT 0,
    revisao_3 INTEGER DEFAULT 0,
    observacao TEXT DEFAULT '',
    ordem INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (edital_id) REFERENCES editais (id) ON DELETE CASCADE
);
```

### Table `edital_documentos`
Stores attached documents, amendments, and announcements linked to each exam:
```sql
CREATE TABLE edital_documentos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    edital_id INTEGER NOT NULL,
    titulo TEXT NOT NULL,
    tipo TEXT DEFAULT 'Retificação',
    arquivo_nome TEXT NOT NULL,
    arquivo_path TEXT NOT NULL,
    data_publicacao TEXT DEFAULT '',
    url_origem TEXT DEFAULT '',
    processado INTEGER DEFAULT 0,
    resumo TEXT DEFAULT '',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (edital_id) REFERENCES editais (id) ON DELETE CASCADE
);
```
