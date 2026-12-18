(() => {
  const root = document.documentElement;
  const themeBtn = document.getElementById("toggle-theme");
  const searchInput = document.getElementById("search-input");
  const severityFilter = document.getElementById("severity-filter");
  const statusFilter = document.getElementById("status-filter");
  const tbody = document.getElementById("findings-body");
  const drawer = document.getElementById("drawer");
  const drawerContent = document.getElementById("drawer-content");
  const closeDrawerBtn = document.getElementById("close-drawer");
  const exportCsvBtn = document.getElementById("export-csv");
  const validatorForm = document.getElementById("validator-form");
  const csvInput = document.getElementById("csv-file-input");
  const csvReport = document.getElementById("csv-report");

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i;
  const DNI_RE = /^(?:\d{7,8}|\d{1,2}\.\d{3}\.\d{3})$/;

  const PII_WEIGHTS = {
    sensitive: 1.0,
    direct: 0.75,
    quasi: 0.35
  };

  const EVIDENCE = {
    "clientes_crm.csv": {
      owner: "CRM / Ventas",
      risk: "Exposición directa de PII (DNI, email) en exports compartidos.",
      fix: "Aplicar hash SHA-256 con salt o tokenización antes de exportar y restringir permisos del bucket."
    },
    "pagos_export.csv": {
      owner: "Billing / Finanzas",
      risk: "Inconsistencia contable por importes negativos y filas duplicadas.",
      fix: "Agregar validación de esquema en ingesta, clave idempotente y alerta en conciliación diaria."
    },
    "logs_auth.parquet": {
      owner: "SRE / Seguridad",
      risk: "Retención de logs superior a la política definida en entorno staging.",
      fix: "Configurar ciclo de vida automático a 90 días y anonimizar IPs internas."
    }
  };

  // Cambio de tema light / dark
  themeBtn?.addEventListener("click", () => {
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    themeBtn.textContent = next === "dark" ? "Tema claro" : "Tema oscuro";
  });

  // Buscador y filtros combinados
  function applyFilters() {
    if (!tbody) return;
    const q = (searchInput?.value || "").trim().toLowerCase();
    const sev = severityFilter?.value || "";
    const status = statusFilter?.value || "";

    for (const row of tbody.querySelectorAll("tr")) {
      const text = row.textContent.toLowerCase();
      const rowSev = row.dataset.severity || "";
      const rowStatus = row.dataset.status || "";

      const matchText = !q || text.includes(q);
      const matchSev = !sev || rowSev === sev;
      const matchStatus = !status || rowStatus === status;

      row.hidden = !(matchText && matchSev && matchStatus);
    }
  }

  searchInput?.addEventListener("input", applyFilters);
  severityFilter?.addEventListener("change", applyFilters);
  statusFilter?.addEventListener("change", applyFilters);

  // Abrir drawer al hacer clic en una fila (excepto checkbox)
  tbody?.addEventListener("click", (e) => {
    if (e.target.closest(".row-check")) return;
    const row = e.target.closest("tr");
    if (!row) return;

    const cells = row.querySelectorAll("td");
    const dataset = cells[1]?.textContent.trim() || "Dataset";
    const finding = cells[2]?.textContent.trim() || "";
    const standard = cells[3]?.textContent.trim() || "";
    const severity = cells[4]?.textContent.trim() || "";
    const status = cells[5]?.textContent.trim() || "";
    const meta = EVIDENCE[dataset] || {
      owner: "Equipo de Datos",
      risk: "Hallazgo pendiente de clasificación detallada.",
      fix: "Documentar evidencia, responsable y fecha objetivo de mitigación."
    };

    drawerContent.innerHTML = `
      <p class="eyebrow">Activo auditado</p>
      <h3 style="margin:4px 0 12px">${escapeHtml(dataset)}</h3>
      <p><strong>Hallazgo:</strong> ${escapeHtml(finding)}</p>
      <p><strong>Norma:</strong> ${escapeHtml(standard)}</p>
      <p><strong>Severidad / Estado:</strong> ${escapeHtml(severity)} · ${escapeHtml(status)}</p>
      <p><strong>Área responsable:</strong> ${escapeHtml(meta.owner)}</p>
      <hr style="border:0;border-top:1px solid var(--border);margin:16px 0">
      <p><strong>Impacto:</strong> ${escapeHtml(meta.risk)}</p>
      <p><strong>Plan de remediación:</strong> ${escapeHtml(meta.fix)}</p>
    `;
    drawer?.classList.add("is-open");
  });

  function closeDrawer() {
    drawer?.classList.remove("is-open");
  }

  closeDrawerBtn?.addEventListener("click", closeDrawer);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeDrawer();
  });

  // Exportar CSV de filas seleccionadas o visibles
  exportCsvBtn?.addEventListener("click", () => {
    if (!tbody) return;
    const rows = [...tbody.querySelectorAll("tr")].filter((r) => !r.hidden);
    const checked = rows.filter((r) => r.querySelector(".row-check")?.checked);
    const targetRows = checked.length ? checked : rows;

    const headers = ["activo", "hallazgo", "norma", "severidad", "estado"];
    const lines = [headers.join(",")];

    for (const row of targetRows) {
      const cells = row.querySelectorAll("td");
      const values = [1, 2, 3, 4, 5].map((idx) => csvCell(cells[idx]?.textContent.trim() || ""));
      lines.push(values.join(","));
    }

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "auditshield-hallazgos.csv";
    a.click();
    URL.revokeObjectURL(url);
  });

  // Feedback del formulario de validación rápida
  validatorForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    const isValid = validatorForm.checkValidity();
    validatorForm.reportValidity();
    if (!isValid) return;

    const [nameInput, emailInput, daysInput] = validatorForm.querySelectorAll("input");
    const days = Number(daysInput.value);
    const policyNote = days > 180
      ? "Alerta: retención por encima del umbral recomendado (180 días)."
      : "Retención dentro del margen configurado.";

    drawerContent.innerHTML = `
      <p class="eyebrow">Resultado de pre-validación</p>
      <h3 style="margin:4px 0 12px">${escapeHtml(nameInput.value.trim())}</h3>
      <p><strong>Responsable:</strong> ${escapeHtml(emailInput.value.trim())}</p>
      <p><strong>Retención:</strong> ${days} días</p>
      <p class="muted">${escapeHtml(policyNote)}</p>
    `;
    drawer?.classList.add("is-open");
  });

  // Parser y auditoría local de CSV
  function detectDelimiter(headerLine) {
    const commas = (headerLine.match(/,/g) || []).length;
    const semis = (headerLine.match(/;/g) || []).length;
    return semis > commas ? ";" : ",";
  }

  function parseCsv(text) {
    const clean = text.replace(/^\uFEFF/, "");
    const firstLine = clean.split(/\r?\n/, 1)[0] || "";
    const delimiter = detectDelimiter(firstLine);

    const rows = [];
    let row = [];
    let cell = "";
    let inQuotes = false;

    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      const next = clean[i + 1];

      if (ch === '"' && inQuotes && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === delimiter && !inQuotes) {
        row.push(cell.trim());
        cell = "";
      } else if ((ch === "\n" || ch === "\r") && !inQuotes) {
        if (ch === "\r" && next === "\n") i++;
        row.push(cell.trim());
        if (row.some((v) => v !== "")) rows.push(row);
        row = [];
        cell = "";
      } else {
        cell += ch;
      }
    }
    if (cell.length || row.length) {
      row.push(cell.trim());
      if (row.some((v) => v !== "")) rows.push(row);
    }
    return { delimiter, rows };
  }

  function scoreBatch({ piiHits, emptyCells, totalCells, malformedRows }) {
    const rawPii = piiHits.reduce(
      (acc, item) => acc + (PII_WEIGHTS[item.level] ?? 0.5) * item.exposedRatio * 45,
      0
    );
    const piiScore = Math.min(70, rawPii);

    const emptyRatio = emptyCells / Math.max(1, totalCells);
    const emptyScore = Math.min(20, emptyRatio * 40);

    const structureScore = Math.min(10, malformedRows * 3);

    return Math.min(100, Math.round(piiScore + emptyScore + structureScore));
  }

  function auditCsvRows(rows) {
    if (!rows.length) return null;
    const headers = rows[0].map((h, i) => h || `columna_${i + 1}`);
    const dataRows = rows.slice(1);
    const colCount = headers.length;

    let emptyCells = 0;
    let malformedRows = 0;
    const piiHits = [];

    for (const r of dataRows) {
      if (r.length !== colCount) malformedRows++;
    }

    const colStats = headers.map((name, colIdx) => {
      let nonEmpty = 0;
      let emails = 0;
      let dnis = 0;
      let empty = 0;

      for (const r of dataRows) {
        const val = (r[colIdx] ?? "").trim();
        if (!val) {
          empty++;
          emptyCells++;
          continue;
        }
        nonEmpty++;
        if (EMAIL_RE.test(val)) emails++;
        if (DNI_RE.test(val)) dnis++;
      }

      const flags = [];
      const emailRatio = nonEmpty ? emails / nonEmpty : 0;
      const dniRatio = nonEmpty ? dnis / nonEmpty : 0;

      if (emailRatio >= 0.4) {
        flags.push("Email/PII");
        piiHits.push({ level: "direct", exposedRatio: emailRatio });
      }
      if (dniRatio >= 0.4) {
        flags.push("DNI/PII");
        piiHits.push({ level: "direct", exposedRatio: dniRatio });
      }
      if (empty > 0) flags.push(`${empty} vacías`);

      return { name, empty, emails, dnis, flags };
    });

    const piiCols = colStats.filter((c) => {
      const denom = Math.max(1, dataRows.length - c.empty);
      return c.emails / denom >= 0.4 || c.dnis / denom >= 0.4;
    });

    const totalCells = Math.max(1, dataRows.length * colCount);
    const riskScore = scoreBatch({ piiHits, emptyCells, totalCells, malformedRows });

    return {
      rowCount: dataRows.length,
      colCount,
      emptyCells,
      malformedRows,
      piiCols,
      riskScore,
      colStats
    };
  }

  csvInput?.addEventListener("change", async () => {
    const file = csvInput.files?.[0];
    if (!file || !csvReport) return;

    const text = await file.text();
    const { delimiter, rows } = parseCsv(text);
    const report = auditCsvRows(rows);

    if (!report) {
      csvReport.hidden = false;
      csvReport.innerHTML = `<p class="muted">El archivo <strong>${escapeHtml(file.name)}</strong> está vacío o no tiene filas legibles.</p>`;
      return;
    }

    const severityLabel = report.riskScore >= 60 ? "Crítico / Alto" : report.riskScore >= 30 ? "Medio" : "Bajo";
    const colChips = report.colStats
      .map((c) => {
        const badge = c.flags.length ? ` — ${c.flags.join(", ")}` : " — OK";
        return `<span class="tag">${escapeHtml(c.name)}${escapeHtml(badge)}</span>`;
      })
      .join("");

    csvReport.hidden = false;
    csvReport.innerHTML = `
      <div class="panel-head" style="margin-bottom:0">
        <div>
          <strong>Resultado: ${escapeHtml(file.name)}</strong>
          <div class="muted">Separador detectado: <code>${escapeHtml(delimiter)}</code> · Riesgo estimado: <strong>${severityLabel}</strong> · Filas desalineadas: <strong>${report.malformedRows}</strong></div>
        </div>
      </div>
      <div class="csv-metrics">
        <div class="csv-metric"><span class="muted">Filas de datos</span><strong>${report.rowCount}</strong></div>
        <div class="csv-metric"><span class="muted">Columnas</span><strong>${report.colCount}</strong></div>
        <div class="csv-metric"><span class="muted">Celdas vacías</span><strong>${report.emptyCells}</strong></div>
        <div class="csv-metric"><span class="muted">Risk Score lote</span><strong>${report.riskScore} / 100</strong></div>
      </div>
      <div class="csv-cols">${colChips}</div>
    `;
  });

  function csvCell(value) {
    return `"${value.replaceAll('"', '""')}"`;
  }

  function escapeHtml(value) {
    return value
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }
})();