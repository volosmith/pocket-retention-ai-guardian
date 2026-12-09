/**
 * Pocket Analytics — Zero-dependency Animated & Accessible SVG Chart Engine
 * Supports hover tooltips, keyboard focus navigation, and ARIA labels.
 */

window.PocketCharts = (() => {
  const tooltipEl = () => document.getElementById("chart-tooltip");

  function showTooltip(evt, title, rows) {
    const el = tooltipEl();
    if (!el) return;
    el.innerHTML =
      `<div class="tooltip-title">${escapeHtml(title)}</div>` +
      rows
        .map(
          ([k, v]) =>
            `<div class="tooltip-row"><span>${escapeHtml(k)}</span><strong>${escapeHtml(v)}</strong></div>`
        )
        .join("");
    el.classList.add("visible");

    let x = 20, y = 20;
    if (evt && typeof evt.clientX === "number" && evt.clientX > 0) {
      x = evt.clientX + 14;
      y = evt.clientY - 12;
    } else if (evt && evt.target) {
      const rect = evt.target.getBoundingClientRect();
      x = rect.left + rect.width / 2;
      y = rect.top - 10;
    }
    const maxW = window.innerWidth - 295;
    const maxH = window.innerHeight - 130;
    el.style.left = `${Math.max(12, Math.min(x, maxW))}px`;
    el.style.top = `${Math.max(12, Math.min(y, maxH))}px`;
  }

  function hideTooltip() {
    const el = tooltipEl();
    if (el) el.classList.remove("visible");
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function attachInteractive(container, items) {
    container.querySelectorAll("[data-tip-idx]").forEach((node) => {
      const idx = Number(node.getAttribute("data-tip-idx"));
      const item = items[idx];
      if (!item) return;
      node.addEventListener("mousemove", (e) => showTooltip(e, item.title, item.rows));
      node.addEventListener("mouseenter", (e) => showTooltip(e, item.title, item.rows));
      node.addEventListener("focus", (e) => showTooltip(e, item.title, item.rows));
      node.addEventListener("mouseleave", hideTooltip);
      node.addEventListener("blur", hideTooltip);
    });
  }

  /**
   * 1. Customer Retention & Churn Funnel
   */
  function renderFunnelChart(container, stages) {
    if (!container) return;
    const maxVal = Math.max(...stages.map((s) => s.users), 1);
    const width = 640;
    const rowH = 50;
    const padL = 225;
    const padR = 95;
    const barMaxW = width - padL - padR;
    const height = stages.length * rowH + 22;

    const palette = (stage) => {
      if (stage.delta < 0) {
        return stage.stage.includes("тех.") ? "#f43f5e" : "#f59e0b";
      }
      if (stage.stage.includes("Успішний")) return "#10b981";
      return "#06b6d4";
    };

    const tips = stages.map((s) => ({
      title: s.stage,
      rows: [
        ["Користувачів", `${s.users}`],
        ["Частка / Конверсія", `${(s.rate * 100).toFixed(1)}%`],
        ["Дельта", s.delta ? `${s.delta}` : "Етап бази"],
        ["Коментар", s.note],
      ],
    }));

    const barsSvg = stages
      .map((s, i) => {
        const y = 12 + i * rowH;
        const w = Math.max(8, (s.users / maxVal) * barMaxW);
        const color = palette(s);
        const labelText = s.stage.length > 32 ? s.stage.slice(0, 31) + "…" : s.stage;
        const valText = `${s.users} (${(s.rate * 100).toFixed(1)}%)`;
        return `
          <g class="chart-bar-rect" tabindex="0" role="listitem" data-tip-idx="${i}"
             aria-label="${escapeHtml(s.stage)}: ${s.users} користувачів, ${(s.rate * 100).toFixed(1)}%">
            <text x="${padL - 12}" y="${y + 22}" text-anchor="end" fill="var(--text-secondary)" font-size="12.5" font-weight="600">${escapeHtml(labelText)}</text>
            <rect x="${padL}" y="${y + 6}" width="${barMaxW}" height="24" rx="6" fill="rgba(148,163,184,0.08)" />
            <rect x="${padL}" y="${y + 6}" width="${w}" height="24" rx="6" fill="${color}" fill-opacity="0.9">
              <animate attributeName="width" from="0" to="${w}" dur="0.65s" fill="freeze" calcMode="spline" keySplines="0.16 1 0.3 1" />
            </rect>
            <text x="${padL + w + 10}" y="${y + 22}" fill="var(--text-primary)" font-family="var(--font-mono)" font-size="12" font-weight="700">${escapeHtml(valText)}</text>
          </g>`;
      })
      .join("");

    container.innerHTML = `
      <svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="list" aria-label="Воронка конверсії та втрат Pocket">
        ${barsSvg}
      </svg>`;
    attachInteractive(container, tips);
  }

  /**
   * 2. Cancel Reasons Breakdown
   */
  function renderCancelReasonsChart(container, reasons) {
    if (!container) return;
    const width = 560;
    const rowH = 36;
    const padL = 195;
    const padR = 78;
    const barMaxW = width - padL - padR;
    const maxVal = Math.max(...reasons.map((r) => r.count), 1);
    const height = reasons.length * rowH + 16;

    const tips = reasons.map((r) => ({
      title: r.label,
      rows: [
        ["Скасувань", `${r.count} з ${r.total}`],
        ["Частка", `${(r.pct * 100).toFixed(1)}%`],
        ["Категорія", r.isTech ? "Технічна проблема" : "Нетехнічна причина"],
      ],
    }));

    const svgRows = reasons
      .map((r, i) => {
        const y = 8 + i * rowH;
        const w = Math.max(6, (r.count / maxVal) * barMaxW);
        const color = r.isTech ? "#f43f5e" : r.key === "price" ? "#f59e0b" : "#6366f1";
        return `
          <g class="chart-bar-rect" tabindex="0" role="listitem" data-tip-idx="${i}"
             aria-label="${escapeHtml(r.label)}: ${r.count} (${(r.pct * 100).toFixed(1)}%)">
            <text x="${padL - 10}" y="${y + 18}" text-anchor="end" fill="var(--text-secondary)" font-size="12" font-weight="${r.isTech ? 700 : 500}">${escapeHtml(r.label)}</text>
            <rect x="${padL}" y="${y + 4}" width="${barMaxW}" height="18" rx="5" fill="rgba(148,163,184,0.08)" />
            <rect x="${padL}" y="${y + 4}" width="${w}" height="18" rx="5" fill="${color}">
              <animate attributeName="width" from="0" to="${w}" dur="0.55s" fill="freeze" />
            </rect>
            <text x="${padL + w + 8}" y="${y + 17}" fill="var(--text-primary)" font-family="var(--font-mono)" font-size="11.5" font-weight="700">${r.count} (${(r.pct * 100).toFixed(1)}%)</text>
          </g>`;
      })
      .join("");

    container.innerHTML = `
      <svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="list" aria-label="Причини скасування підписки">
        ${svgRows}
      </svg>`;
    attachInteractive(container, tips);
  }

  /**
   * 3. Tech Factors Impact on First Renewal Rate (with Baseline dashed line)
   */
  function renderTechImpactChart(container, factors, baselinePct) {
    if (!container) return;
    const width = 640;
    const rowH = 46;
    const padL = 220;
    const padR = 115;
    const barMaxW = width - padL - padR;
    const height = factors.length * rowH + 34;
    const baseX = padL + (baselinePct / 100) * barMaxW;

    const tips = factors.map((f) => ({
      title: f.label,
      rows: [
        ["First Renewal", `${f.rate.toFixed(1)}% (${f.renewed}/${f.paid})`],
        ["Скасування", `${f.cancelRate.toFixed(1)}%`],
        ["Відхилення vs Норма", `${f.delta >= 0 ? "+" : ""}${f.delta.toFixed(1)} п.п.`],
      ],
    }));

    const rowsSvg = factors
      .map((f, i) => {
        const y = 24 + i * rowH;
        const w = Math.max(8, (f.rate / 100) * barMaxW);
        const color = f.rate >= 75 ? "#10b981" : f.rate >= 65 ? "#06b6d4" : f.rate >= 52 ? "#f59e0b" : "#f43f5e";
        const deltaStr = f.delta === 0 ? "Норма" : `${f.delta.toFixed(1)} п.п.`;
        return `
          <g class="chart-bar-rect" tabindex="0" role="listitem" data-tip-idx="${i}"
             aria-label="${escapeHtml(f.label)}: First Renewal ${f.rate.toFixed(1)}%, відхилення ${deltaStr}">
            <text x="${padL - 12}" y="${y + 20}" text-anchor="end" fill="var(--text-secondary)" font-size="12.5" font-weight="600">${escapeHtml(f.label)}</text>
            <rect x="${padL}" y="${y + 5}" width="${barMaxW}" height="22" rx="6" fill="rgba(148,163,184,0.08)" />
            <rect x="${padL}" y="${y + 5}" width="${w}" height="22" rx="6" fill="${color}">
              <animate attributeName="width" from="0" to="${w}" dur="0.6s" fill="freeze" />
            </rect>
            <text x="${padL + w + 8}" y="${y + 20}" fill="var(--text-primary)" font-family="var(--font-mono)" font-size="12" font-weight="700">${f.rate.toFixed(1)}%</text>
            <text x="${width - 6}" y="${y + 20}" text-anchor="end" fill="${f.delta < 0 ? "#f43f5e" : "#10b981"}" font-family="var(--font-mono)" font-size="11.5" font-weight="700">${deltaStr}</text>
          </g>`;
      })
      .join("");

    container.innerHTML = `
      <svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="list" aria-label="Вплив технічних проблем на First Renewal Rate">
        <line x1="${baseX}" y1="18" x2="${baseX}" y2="${height - 6}" stroke="#06b6d4" stroke-dasharray="4 4" stroke-width="1.5" />
        <text x="${baseX}" y="12" text-anchor="middle" fill="#06b6d4" font-family="var(--font-mono)" font-size="11" font-weight="700">Baseline ${baselinePct.toFixed(1)}%</text>
        ${rowsSvg}
      </svg>`;
    attachInteractive(container, tips);
  }

  /**
   * 4. AI Insights Confounding Dual-Axis Combo Chart (Bars: Renewal %, Line: sync_failed %)
   */
  function renderAiConfoundingChart(container, groups) {
    if (!container) return;
    const width = 560;
    const height = 270;
    const padL = 48;
    const padR = 48;
    const padT = 30;
    const padB = 56;
    const chartW = width - padL - padR;
    const chartH = height - padT - padB;
    const step = chartW / groups.length;
    const barW = Math.min(72, step * 0.46);

    const tips = groups.map((g) => ({
      title: g.label,
      rows: [
        ["First Renewal", `${g.renewalRate.toFixed(1)}% (${g.renewed}/${g.paid})`],
        ["Частка sync_failed", `${g.syncFailRate.toFixed(1)}%`],
        ["Сер. транзакцій", `${g.avgTxns.toFixed(1)}`],
      ],
    }));

    // Grid lines
    const gridSvg = [0, 25, 50, 75, 100]
      .map((val) => {
        const y = padT + chartH - (val / 100) * chartH;
        return `
          <line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="rgba(148,163,184,0.12)" />
          <text x="${padL - 8}" y="${y + 4}" text-anchor="end" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5">${val}%</text>`;
      })
      .join("");

    // Bars (Renewal %)
    const barsSvg = groups
      .map((g, i) => {
        const cx = padL + step * i + step / 2;
        const h = (g.renewalRate / 100) * chartH;
        const y = padT + chartH - h;
        const color = i === 0 ? "#6366f1" : "#10b981";
        return `
          <g class="chart-bar-rect" tabindex="0" role="listitem" data-tip-idx="${i}"
             aria-label="${escapeHtml(g.label)}: Renewal ${g.renewalRate.toFixed(1)}%, sync_failed ${g.syncFailRate.toFixed(1)}%">
            <rect x="${cx - barW / 2}" y="${y}" width="${barW}" height="${h}" rx="7" fill="${color}" fill-opacity="0.88" />
            <text x="${cx}" y="${y - 7}" text-anchor="middle" fill="var(--text-primary)" font-family="var(--font-mono)" font-size="12" font-weight="700">${g.renewalRate.toFixed(1)}%</text>
            <text x="${cx}" y="${padT + chartH + 20}" text-anchor="middle" fill="var(--text-secondary)" font-size="11.5" font-weight="600">${escapeHtml(g.label)}</text>
            <text x="${cx}" y="${padT + chartH + 36}" text-anchor="middle" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5">n=${g.paid}</text>
          </g>`;
      })
      .join("");

    // Sync failed line (scaled 0..40% on right axis for clear visual contrast)
    const maxSync = 40;
    const pts = groups.map((g, i) => {
      const cx = padL + step * i + step / 2;
      const sy = padT + chartH - (Math.min(g.syncFailRate, maxSync) / maxSync) * chartH;
      return { cx, sy, val: g.syncFailRate };
    });

    const polyPoints = pts.map((p) => `${p.cx},${p.sy}`).join(" ");
    const dotsSvg = pts
      .map(
        (p, i) => `
        <circle cx="${p.cx}" cy="${p.sy}" r="6" fill="#f43f5e" stroke="#ffffff" stroke-width="2" data-tip-idx="${i}" />
        <text x="${p.cx}" y="${p.sy - 12}" text-anchor="middle" fill="#f43f5e" font-family="var(--font-mono)" font-size="11.5" font-weight="700">sync ${p.val.toFixed(1)}%</text>`
      )
      .join("");

    container.innerHTML = `
      <svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="list" aria-label="Аналіз AI Insights та змішування із sync_failed">
        ${gridSvg}
        ${barsSvg}
        <polyline points="${polyPoints}" fill="none" stroke="#f43f5e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
        ${dotsSvg}
      </svg>`;
    attachInteractive(container, tips);
  }

  /**
   * 5. Live Cohort Segment Bars (Country / Goal / Bank)
   */
  function renderSegmentChart(container, items, baselinePct) {
    if (!container) return;
    if (!items.length) {
      container.innerHTML = `<p class="card-desc">Немає платних користувачів за обраними фільтрами.</p>`;
      return;
    }
    const width = 560;
    const rowH = 38;
    const padL = 165;
    const padR = 88;
    const barMaxW = width - padL - padR;
    const height = items.length * rowH + 26;
    const baseX = padL + (baselinePct / 100) * barMaxW;

    const tips = items.map((it) => ({
      title: it.label,
      rows: [
        ["First Renewal", `${it.rate.toFixed(1)}% (${it.renewed}/${it.paid})`],
        ["Усього юзерів", `${it.total}`],
        ["З техпроблемами", `${it.techRate.toFixed(1)}%`],
      ],
    }));

    const rowsSvg = items
      .map((it, i) => {
        const y = 18 + i * rowH;
        const w = Math.max(6, (it.rate / 100) * barMaxW);
        const color = it.rate >= 75 ? "#10b981" : it.rate >= 68 ? "#06b6d4" : "#f43f5e";
        return `
          <g class="chart-bar-rect" tabindex="0" role="listitem" data-tip-idx="${i}"
             aria-label="${escapeHtml(it.label)}: ${it.rate.toFixed(1)}%">
            <text x="${padL - 10}" y="${y + 18}" text-anchor="end" fill="var(--text-secondary)" font-size="12" font-weight="600">${escapeHtml(it.label)}</text>
            <rect x="${padL}" y="${y + 4}" width="${barMaxW}" height="18" rx="5" fill="rgba(148,163,184,0.08)" />
            <rect x="${padL}" y="${y + 4}" width="${w}" height="18" rx="5" fill="${color}" />
            <text x="${padL + w + 8}" y="${y + 17}" fill="var(--text-primary)" font-family="var(--font-mono)" font-size="11.5" font-weight="700">${it.rate.toFixed(1)}% (n=${it.paid})</text>
          </g>`;
      })
      .join("");

    container.innerHTML = `
      <svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="list" aria-label="Утримання за сегментами">
        <line x1="${baseX}" y1="12" x2="${baseX}" y2="${height - 4}" stroke="var(--text-muted)" stroke-dasharray="3 3" stroke-width="1.2" />
        ${rowsSvg}
      </svg>`;
    attachInteractive(container, tips);
  }

  /**
   * 6. Unit Economics AI Budget Gauge (Semi-circle)
   */
  function renderBudgetGauge(container, budgetPct, totalAiUsd, limitUsd) {
    if (!container) return;
    const clamped = Math.min(budgetPct, 150);
    const ratio = clamped / 150;
    const radius = 92;
    const cx = 135;
    const cy = 118;
    const circumference = Math.PI * radius;
    const dashOffset = circumference * (1 - ratio);

    const isOver = budgetPct > 100;
    const color = isOver ? "#f43f5e" : budgetPct > 75 ? "#f59e0b" : "#10b981";
    const statusText = isOver ? "ПЕРЕВИЩЕННЯ ЛІМІТУ" : "У МЕЖАХ БЮДЖЕТУ";

    container.innerHTML = `
      <svg class="chart-svg" viewBox="0 0 270 152" role="img" aria-label="Використання AI-бюджету: ${budgetPct.toFixed(1)}% від ліміту">
        <path d="M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}"
              fill="none" stroke="rgba(148,163,184,0.16)" stroke-width="18" stroke-linecap="round" />
        <path d="M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}"
              fill="none" stroke="${color}" stroke-width="18" stroke-linecap="round"
              stroke-dasharray="${circumference}" stroke-dashoffset="${dashOffset}"
              style="transition: stroke-dashoffset 0.55s cubic-bezier(0.16, 1, 0.3, 1), stroke 0.3s ease;" />
        <text x="${cx}" y="${cy - 22}" text-anchor="middle" fill="var(--text-primary)" font-family="var(--font-mono)" font-size="28" font-weight="800">${budgetPct.toFixed(1)}%</text>
        <text x="${cx}" y="${cy - 2}" text-anchor="middle" fill="${color}" font-size="11" font-weight="700" letter-spacing="0.04em">${statusText}</text>
        <text x="${cx}" y="${cy + 22}" text-anchor="middle" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="11">$${totalAiUsd.toFixed(4)} / $${limitUsd.toFixed(4)} ліміт</text>
      </svg>`;
  }

  /**
   * 7. Scenario Comparison (Budget % vs 100% Cap)
   */
  function renderScenarioCompareChart(container, scenarios) {
    if (!container) return;
    const width = 560;
    const rowH = 44;
    const padL = 205;
    const padR = 72;
    const barMaxW = width - padL - padR;
    const maxPct = Math.max(175, ...scenarios.map((s) => s.budgetPct + 10));
    const height = scenarios.length * rowH + 30;
    const capX = padL + (100 / maxPct) * barMaxW;

    const tips = scenarios.map((s) => ({
      title: s.label,
      rows: [
        ["Вартість фічі/юзера", `$${s.featureCost.toFixed(4)}/міс`],
        ["% AI-бюджету (з $0.06)", `${s.budgetPct.toFixed(1)}%`],
        ["Break-even Renewal", `+${s.breakEvenPp.toFixed(2)} п.п.`],
        ["Статус", s.budgetPct <= 100 ? "PASS" : "FAIL (>100%)"],
      ],
    }));

    const rowsSvg = scenarios
      .map((s, i) => {
        const y = 20 + i * rowH;
        const w = Math.max(8, (s.budgetPct / maxPct) * barMaxW);
        const color = s.budgetPct > 100 ? "#f43f5e" : s.isCurrent ? "#10b981" : "#06b6d4";
        return `
          <g class="chart-bar-rect" tabindex="0" role="listitem" data-tip-idx="${i}"
             aria-label="${escapeHtml(s.label)}: ${s.budgetPct.toFixed(1)}% AI-бюджету">
            <text x="${padL - 10}" y="${y + 19}" text-anchor="end" fill="var(--text-secondary)" font-size="12" font-weight="${s.isCurrent ? 700 : 500}">${escapeHtml(s.label)}</text>
            <rect x="${padL}" y="${y + 4}" width="${barMaxW}" height="20" rx="6" fill="rgba(148,163,184,0.08)" />
            <rect x="${padL}" y="${y + 4}" width="${w}" height="20" rx="6" fill="${color}" />
            <text x="${padL + w + 8}" y="${y + 18}" fill="${s.budgetPct > 100 ? "#f43f5e" : "var(--text-primary)"}" font-family="var(--font-mono)" font-size="11.5" font-weight="700">${s.budgetPct.toFixed(1)}%</text>
          </g>`;
      })
      .join("");

    container.innerHTML = `
      <svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="list" aria-label="Порівняння AI-сценаріїв щодо ліміту бюджету">
        <line x1="${capX}" y1="14" x2="${capX}" y2="${height - 4}" stroke="#f43f5e" stroke-dasharray="4 4" stroke-width="1.6" />
        <text x="${capX}" y="10" text-anchor="middle" fill="#f43f5e" font-family="var(--font-mono)" font-size="10.5" font-weight="700">Ліміт 100%</text>
        ${rowsSvg}
      </svg>`;
    attachInteractive(container, tips);
  }

  /**
   * 8. Simplex Pricing Optimization Bar Chart
   */
  function renderPricingSimplexChart(container, models) {
    if (!container) return;
    const width = 620;
    const rowH = 42;
    const padL = 245;
    const padR = 95;
    const barMaxW = width - padL - padR;
    const maxProfit = Math.max(...models.map((m) => m.monthly_profit), 1);
    const height = models.length * rowH + 16;

    const tips = models.map((m) => ({
      title: m.name,
      rows: [
        ["ARPU", `$${m.arpu.toFixed(2)}/міс`],
        ["Платна база", `${m.users.toLocaleString("uk-UA")} юзерів`],
        ["Маржа / юзера", `$${m.margin_per_user.toFixed(2)}`],
        ["Чистий прибуток", `$${Math.round(m.monthly_profit).toLocaleString("uk-UA")}/міс`],
        ["Обмеження", m.status],
      ],
    }));

    const rowsSvg = models
      .map((m, i) => {
        const y = 8 + i * rowH;
        const w = Math.max(10, (m.monthly_profit / maxProfit) * barMaxW);
        const isOpt = m.status.includes("OPTIMAL");
        const isFail = m.status.includes("FAIL");
        const color = isFail ? "#f43f5e" : isOpt ? "#10b981" : "#6366f1";
        const shortName = m.name.length > 35 ? m.name.slice(0, 34) + "…" : m.name;
        return `
          <g class="chart-bar-rect" tabindex="0" role="listitem" data-tip-idx="${i}"
             aria-label="${escapeHtml(m.name)}: прибуток $${Math.round(m.monthly_profit)} на місяць">
            <text x="${padL - 10}" y="${y + 19}" text-anchor="end" fill="var(--text-secondary)" font-size="11.8" font-weight="${isOpt ? 700 : 500}">${escapeHtml(shortName)}</text>
            <rect x="${padL}" y="${y + 4}" width="${barMaxW}" height="20" rx="6" fill="rgba(148,163,184,0.08)" />
            <rect x="${padL}" y="${y + 4}" width="${w}" height="20" rx="6" fill="${color}" />
            <text x="${padL + w + 8}" y="${y + 18}" fill="var(--text-primary)" font-family="var(--font-mono)" font-size="11.5" font-weight="700">$${Math.round(m.monthly_profit).toLocaleString("uk-UA")}</text>
          </g>`;
      })
      .join("");

    container.innerHTML = `
      <svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="list" aria-label="Симплекс-оптимізація ціноутворення">
        ${rowsSvg}
      </svg>`;
    attachInteractive(container, tips);
  }

  return {
    renderFunnelChart,
    renderCancelReasonsChart,
    renderTechImpactChart,
    renderAiConfoundingChart,
    renderSegmentChart,
    renderBudgetGauge,
    renderScenarioCompareChart,
    renderPricingSimplexChart,
  };
})();
