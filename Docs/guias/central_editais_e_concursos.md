🌐 **Language / Idioma:** **English** | [Português (PT-BR)](central_editais_e_concursos.pt-BR.md)

# 📖 Exam Notices Hub & Contest Planning Guide

The **Exam Notices Hub** is the system module dedicated to centralizing, structuring, and tracking public exams for **Paulo** and **Kamila**.

---

## 1. Registering Exams and Uploading PDFs

### Steps:
1. Open the **`📚 Editais & Concursos`** tab.
2. In the sidebar, click the blue **`➕ Novo Edital (Upload)`** button.
3. Fill in the details:
   - **Title / Exam Agency**: E.g., `UFMS`, `CGU`, `TJMS`.
   - **Target Position**: E.g., `Professor Visitante - INBIO`, `Auditor Federal`.
   - **Exam Board**: E.g., `FAPEC`, `Cebraspe`, `FGV`.
   - **Year**: E.g., `2026`.
   - **Candidate**: `Paulo`, `Kamila`, or `Ambos`.
   - **Official Exam / Notices Page Link**: URL where amendments and announcements are published.
   - **Direct Registration Link (Optional)**: Direct URL to the candidate registration platform.
   - **Notice Files (.pdf)**: Allows uploading **multiple PDFs at once** (the 1st file will be the master general notice, and the others will be linked as area-specific notices / annexes).
4. **Auto-Discovery of Positions**: The system analyzes the main PDF and lists the positions detected in the document so you can choose your focus.
5. Click **`💾 Salvar e Processar Edital`**. The extractor automatically analyzes the date schedule and subjects.

---

## 2. Editing Registered Exams (`✏️ Editar Concurso`)

If you need to update information for an already-registered exam (such as links, position, exam board, or status):
1. Select the desired exam in the sidebar menu.
2. Click the **`✏️ Editar Concurso`** button (available in the sidebar menu and above the detail cards).
3. Adjust the desired fields and click **`💾 Salvar Alterações`**.

---

## 3. Navigating Internal Sub-Tabs

When an exam is selected, the application provides 4 integrated sub-tabs:

### 📅 1. Schedule & Deadlines
- Modern interactive table rendered in native HTML with a dark theme.
- **Real-Time Status Calculation**:
  - ⚪ `Concluído`: Deadlines that have already passed.
  - 🟢 `Em Andamento`: Periods that are active today.
  - ⚡ `Hoje`: Point-in-time events ending on the current date.
  - 🔵 `Previsto`: Future dates.
- **Table Features**:
  - Dynamic column sorting (ascending/descending with chronological parsing).
  - Free column resizing (drag the column border).
  - Shortcut buttons **`[+ Adicionar]`**, **`[Início]`**, and **`[Fim]`** to create individual events directly in Google Calendar web with a single click.
- **Exclusive Sidebar Menu**:
  - **`📅 Exportar (.ics Google)`** button to download the event calendar formatted in RFC-5545 standard for importing into the "Concursos" calendar.
  - **`🔄 Reextrair Localmente`** button if you want to force re-extraction from the base file.

### 🎯 2. Verticalized Syllabus & Study Checklist
- Complete table of subjects, disciplines, and topics extracted from the syllabus annex.
- **Interactive Checklist**:
  - 📖 **Teoria** (checkbox)
  - 📝 **Resumo** (checkbox)
  - ❓ **Questões** (checkbox)
  - 🔁 **Rev 1** (1st review checkbox)
- **Real-Time Metric Cards**:
  - Total Topics for the position.
  - Theory Studied (% completed).
  - Questions Done (% practiced).
  - Summaries Completed.
- **Filter by Subject in Sidebar**: Select a specific subject (e.g., *Direito Constitucional*, *Auditoria Governamental*) to focus your studies without excessive scrolling.
- **CSV Export**: Button in the sidebar to download the formatted spreadsheet.

### 📖 3. Embedded PDF Reader
- High-fidelity viewer integrated into the interface without leaving the system.
- **Document Selector in Sidebar**:
  - Allows switching between the **Original Notice** and any **Amendment Notices / Announcements** attached to the exam.
  - The full title of the selected document is highlighted at the top of the page.
- **Maximize Window Mode (`⛶ Maximizar Janela`)**:
  - Floating button that expands the PDF to occupy 100% of the browser window (`100vw` and `100vh`), keeping the browser and tabs accessible.
  - Press **`ESC`** to restore the normal size instantly.

### ⚙️ 4. Actions & Reprocessing
- Exam maintenance center.
- Checking for exam board amendments, manual upload of addenda, and reprocessing with AI (Google Gemini).
