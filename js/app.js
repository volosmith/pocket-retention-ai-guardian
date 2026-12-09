/**
 * Pocket — Retention Analytics & AI Data Guardian Interactive Dashboard
 * Main Application Controller (State, Cross-Filters, Unit Economics, Guardian Demo, Sandbox)
 */

(() => {
  const DATA = window.POCKET_DATA;
  if (!DATA) {
    console.error("POCKET_DATA bundle not found.");
    return;
  }

  const TECH_CANCEL_REASONS = new Set([
    "missing_transactions",
    "wrong_spending_categories",
    "duplicate_expenses",
    "bank_connection_unreliable",
    "incorrect_balance",
  ]);

  const CANCEL_LABELS = {
    price: "Ціна (price)",
    no_answer: "Без відповіді (no_answer)",
    missing_transactions: "Зниклі транзакції (Tech)",
    not_enough_value: "Недостатня цінність",
    not_using_enough: "Мало користуюсь",
    wrong_spending_categories: "Помилки категорій (Tech)",
    duplicate_expenses: "Дублікати витрат (Tech)",
    bank_connection_unreliable: "Нестабільний банк (Tech)",
    switched_to_bank_app: "Перейшов у банк-додаток",
    incorrect_balance: "Невірний баланс (Tech)",
    incorrect_insights: "Невірні інсайти",
  };

  // Application State
  const state = {
    activeTab: "summary",
    users: DATA.users.map((u) => ({ ...u })),
    addedUsersCount: 0,
    filters: {
      country: "ALL",
      goal: "ALL",
      bank: "ALL",
    },
    aiStratification: "all", // 'all' | 'gte10'
    ue: {
      callsPerMonth: 4,
      model: "lite", // 'lite' | 'pro'
      renewalLiftPp: 5.0,
      price: 9.99,
      paidBase: 5223,
    },
    selectedTestCaseId: DATA.test_cases[3]?.user_id || "U0006", // Default to U0006 (Duplicate + Sync Fail)
    guardianActionLog: [],
  };

  // DOM Helpers
  const $ = (id) => document.getElementById(id);

  function announce(msg) {
    const live = $("a11y-live");
    if (live) {
      live.textContent = "";
      requestAnimationFrame(() => {
        live.textContent = msg;
      });
    }
  }

  function showToast(msg) {
    const container = $("toast-container");
    if (!container) return;
    const t = document.createElement("div");
    t.className = "toast";
    t.setAttribute("role", "status");
    t.textContent = msg;
    container.appendChild(t);
    announce(msg);
    setTimeout(() => {
      t.style.opacity = "0";
      t.style.transform = "translateY(8px)";
      setTimeout(() => t.remove(), 220);
    }, 3400);
  }

  // Theme Management
  function initTheme() {
    const saved = localStorage.getItem("pocket-theme") || "dark";
    document.documentElement.setAttribute("data-theme", saved);
    updateThemeBtn(saved);

    $("theme-toggle")?.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme") || "dark";
      const next = current === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem("pocket-theme", next);
      updateThemeBtn(next);
      announce(`Увімкнено ${next === "dark" ? "темну" : "світлу"} тему`);
    });
  }

  function updateThemeBtn(theme) {
    const btn = $("theme-toggle");
    if (!btn) return;
    btn.setAttribute("aria-pressed", String(theme === "light"));
    btn.innerHTML = theme === "dark" ? "☀️ Світла тема" : "🌙 Темна тема";
  }

  // Accessible Tabs (Arrow Keys + Home/End)
  function initTabs() {
    const tabBtns = Array.from(document.querySelectorAll('[role="tab"]'));
    tabBtns.forEach((btn, idx) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
      btn.addEventListener("keydown", (e) => {
        let targetIdx = null;
        if (e.key === "ArrowRight") targetIdx = (idx + 1) % tabBtns.length;
        else if (e.key === "ArrowLeft") targetIdx = (idx - 1 + tabBtns.length) % tabBtns.length;
        else if (e.key === "Home") targetIdx = 0;
        else if (e.key === "End") targetIdx = tabBtns.length - 1;
        if (targetIdx !== null) {
          e.preventDefault();
          tabBtns[targetIdx].focus();
          switchTab(tabBtns[targetIdx].dataset.tab);
        }
      });
    });
  }

  function switchTab(tabId) {
    state.activeTab = tabId;
    document.querySelectorAll('[role="tab"]').forEach((btn) => {
      const isSelected = btn.dataset.tab === tabId;
      btn.setAttribute("aria-selected", String(isSelected));
      btn.tabIndex = isSelected ? 0 : -1;
    });
    document.querySelectorAll('[role="tabpanel"]').forEach((panel) => {
      panel.classList.toggle("active", panel.id === `panel-${tabId}`);
    });
    renderActiveTab();
  }

  // Core Data Computations
  function getFilteredUsers() {
    return state.users.filter((u) => {
      if (state.filters.country !== "ALL" && u.country !== state.filters.country) return false;
      if (state.filters.goal !== "ALL" && u.onboarding_goal !== state.filters.goal) return false;
      if (state.filters.bank !== "ALL" && String(u.bank_connected) !== state.filters.bank) return false;
      return true;
    });
  }

  function computeCohortStats(users) {
    const total = users.length;
    const paidUsers = users.filter((u) => u.initial_payment === "paid");
    const trialFailed = users.filter((u) => u.initial_payment !== "paid");
    const paid = paidUsers.length;
    const renewed = paidUsers.filter((u) => u.first_renewal === "paid").length;
    const cancelledList = paidUsers.filter((u) => u.first_renewal === "cancelled");
    const cancelled = cancelledList.length;
    const renewalRate = paid > 0 ? (renewed / paid) * 100 : 0;

    // Tech cancellations
    const techCancels = cancelledList.filter((u) => TECH_CANCEL_REASONS.has(u.cancel_reason)).length;
    const techCancelShare = cancelled > 0 ? (techCancels / cancelled) * 100 : 0;

    // Funnel losses
    const nonRenewedPaid = paidUsers.filter((u) => u.first_renewal !== "paid");
    const lostWithTech = nonRenewedPaid.filter(
      (u) => u.sync_failed > 0 || u.duplicates > 0 || u.cat_corrected > 0
    ).length;
    const lostOther = nonRenewedPaid.length - lostWithTech;

    return {
      total,
      paidUsers,
      paid,
      trialFailed: trialFailed.length,
      renewed,
      cancelled,
      cancelledList,
      renewalRate,
      techCancels,
      techCancelShare,
      lostWithTech,
      lostOther,
    };
  }

  function updateHeaderChecksum() {
    const stats = computeCohortStats(state.users);
    const badge = $("header-checksum");
    if (badge) {
      const extra = state.addedUsersCount > 0 ? ` (+${state.addedUsersCount} sandbox)` : "";
      badge.innerHTML = `<span class="checksum-dot" aria-hidden="true"></span> ${stats.total} юзерів${extra} · ${stats.paid} платних · ${stats.cancelled} скасувань`;
    }
    const sbPill = $("sandbox-count-pill");
    if (sbPill) {
      sbPill.textContent = state.addedUsersCount > 0 ? `+${state.addedUsersCount}` : "Live";
    }
  }

  // =========================================================================
  // TAB 1: EXECUTIVE SUMMARY & FUNNEL
  // =========================================================================
  function renderSummaryTab() {
    const stats = computeCohortStats(state.users);
    const addedEvents = state.users
      .filter((u) => u.is_sandbox)
      .reduce(
        (acc, u) =>
          acc +
          Number(u.transactions || 0) +
          Number(u.sync_failed || 0) +
          Number(u.duplicates || 0) +
          Number(u.cat_corrected || 0) +
          Number(u.support_ticket || 0) +
          Number(u.ai_opens || 0),
        0
      );
    const eventsTotal = DATA.meta.checksums.total_events + addedEvents;

    $("kpi-total-users").textContent = stats.total.toLocaleString("uk-UA");
    $("kpi-total-sub").textContent =
      state.addedUsersCount > 0
        ? `База 400 + ${state.addedUsersCount} нових (Sandbox)`
        : `${eventsTotal.toLocaleString("uk-UA")} подій · 342 AI-інсайти`;

    $("kpi-paid-users").textContent = stats.paid.toLocaleString("uk-UA");
    $("kpi-paid-sub").textContent = `${((stats.paid / Math.max(stats.total, 1)) * 100).toFixed(1)}% конверсія з тріалу`;

    $("kpi-renewal-rate").textContent = `${stats.renewalRate.toFixed(1)}%`;
    $("kpi-renewal-sub").textContent = `${stats.renewed} із ${stats.paid} платних продовжили`;

    $("kpi-tech-churn").textContent = `${stats.techCancelShare.toFixed(1)}%`;
    $("kpi-tech-sub").textContent = `${stats.techCancels} із ${stats.cancelled} скасувань (вище за ціну 19.5%)`;

    // Dynamic Funnel
    const funnelStages = [
      {
        stage: "1. Усього реєстрацій (Тріал)",
        users: stats.total,
        delta: 0,
        rate: 1,
        note: "Усі користувачі вибірки",
      },
      {
        stage: "2. Втрати на старті (Trial failed)",
        users: stats.trialFailed,
        delta: -stats.trialFailed,
        rate: stats.total ? stats.trialFailed / stats.total : 0,
        note: "Неуспішна перша оплата (not_eligible)",
      },
      {
        stage: "3. Платні користувачі (Initial Paid)",
        users: stats.paid,
        delta: 0,
        rate: stats.total ? stats.paid / stats.total : 0,
        note: "База для першого продовження",
      },
      {
        stage: "4. Втрати через тех. збої (sync/dup/cat)",
        users: stats.lostWithTech,
        delta: -stats.lostWithTech,
        rate: stats.paid ? stats.lostWithTech / stats.paid : 0,
        note: "Головний драйвер відтоку (% від платних)",
      },
      {
        stage: "5. Інші втрати (ціна, no_answer, failed)",
        users: stats.lostOther,
        delta: -stats.lostOther,
        rate: stats.paid ? stats.lostOther / stats.paid : 0,
        note: "Ціна (19.5% скасувань) та ін. причини",
      },
      {
        stage: "6. Успішний First Renewal (Утримані)",
        users: stats.renewed,
        delta: 0,
        rate: stats.paid ? stats.renewed / stats.paid : 0,
        note: "Продовжили підписку (LTV +4 міс)",
      },
    ];
    window.PocketCharts.renderFunnelChart($("chart-funnel"), funnelStages);

    // Cancel reasons breakdown
    const counts = {};
    stats.cancelledList.forEach((u) => {
      const r = u.cancel_reason || "no_answer";
      counts[r] = (counts[r] || 0) + 1;
    });
    const reasons = Object.entries(counts)
      .map(([key, count]) => ({
        key,
        label: CANCEL_LABELS[key] || key,
        count,
        total: stats.cancelled,
        pct: stats.cancelled ? count / stats.cancelled : 0,
        isTech: TECH_CANCEL_REASONS.has(key),
      }))
      .sort((a, b) => b.count - a.count);

    window.PocketCharts.renderCancelReasonsChart($("chart-cancel-reasons"), reasons);
  }

  // =========================================================================
  // TAB 2: RETENTION & TECH ISSUES EXPLORER
  // =========================================================================
  function renderRetentionTab() {
    const filtered = getFilteredUsers();
    const stats = computeCohortStats(filtered);
    const paid = stats.paidUsers;

    $("explorer-cohort-summary").innerHTML = `Відфільтровано: <strong>${stats.total}</strong> юзерів (<strong>${stats.paid}</strong> платних) · First Renewal: <strong>${stats.renewalRate.toFixed(
      1
    )}%</strong>`;

    // 1. Tech Impact Factors
    const calcFactor = (label, fn) => {
      const subset = paid.filter(fn);
      const r = subset.filter((u) => u.first_renewal === "paid").length;
      const c = subset.filter((u) => u.first_renewal === "cancelled").length;
      return {
        label,
        paid: subset.length,
        renewed: r,
        rate: subset.length ? (r / subset.length) * 100 : 0,
        cancelRate: subset.length ? (c / subset.length) * 100 : 0,
      };
    };

    const clean = calcFactor("Без тех. проблем (sync/dup/cat = 0)", (u) => u.sync_failed === 0 && u.duplicates === 0 && u.cat_corrected === 0);
    const noSync = calcFactor("Без збоїв синхронізації (sync = 0)", (u) => u.sync_failed === 0);
    const catCorr = calcFactor("Правки категорій (cat > 0)", (u) => u.cat_corrected > 0);
    const support = calcFactor("Звернення в підтримку (ticket > 0)", (u) => u.support_ticket > 0);
    const syncFail = calcFactor("Збої синхронізації (sync > 0)", (u) => u.sync_failed > 0);
    const dup = calcFactor("Дублікати транзакцій (dup > 0)", (u) => u.duplicates > 0);

    const factors = [clean, noSync, catCorr, support, syncFail, dup].map((f) => ({
      ...f,
      delta: f.rate - clean.rate,
    }));

    window.PocketCharts.renderTechImpactChart($("chart-tech-impact"), factors, stats.renewalRate);

    // 2. AI Insights Confounding Chart
    const basePool = state.aiStratification === "gte10" ? paid.filter((u) => u.transactions >= 10) : paid;
    const calcAiGroup = (label, fn, pool = basePool) => {
      const sub = pool.filter(fn);
      const r = sub.filter((u) => u.first_renewal === "paid").length;
      const sf = sub.filter((u) => u.sync_failed > 0).length;
      const avgTx = sub.length ? sub.reduce((acc, u) => acc + u.transactions, 0) / sub.length : 0;
      return {
        label,
        paid: sub.length,
        renewed: r,
        renewalRate: sub.length ? (r / sub.length) * 100 : 0,
        syncFailRate: sub.length ? (sf / sub.length) * 100 : 0,
        avgTxns: avgTx,
      };
    };

    const isClean = (u) => u.sync_failed === 0 && u.duplicates === 0 && u.cat_corrected === 0;
    const aiGroups =
      state.aiStratification === "clean_vs_tech"
        ? [
            calcAiGroup("Чисті · 0 AI", (u) => isClean(u) && u.ai_opens === 0, paid),
            calcAiGroup("Чисті · 1+ AI", (u) => isClean(u) && u.ai_opens >= 1, paid),
            calcAiGroup("Техзбій · 0 AI", (u) => !isClean(u) && u.ai_opens === 0, paid),
            calcAiGroup("Техзбій · 1+ AI", (u) => !isClean(u) && u.ai_opens >= 1, paid),
          ]
        : state.aiStratification === "gte10"
        ? [
            calcAiGroup("0 AI (>=10 транз.)", (u) => u.ai_opens === 0),
            calcAiGroup("1+ AI (>=10 транз.)", (u) => u.ai_opens >= 1),
          ]
        : [
            calcAiGroup("0 AI відкриттів", (u) => u.ai_opens === 0),
            calcAiGroup("1 AI відкриття", (u) => u.ai_opens === 1),
            calcAiGroup("2+ AI відкриттів", (u) => u.ai_opens >= 2),
          ];

    window.PocketCharts.renderAiConfoundingChart($("chart-ai-confounding"), aiGroups);

    const diffRenewal =
      aiGroups.length >= 2
        ? aiGroups[aiGroups.length - 1].renewalRate - aiGroups[0].renewalRate
        : 0;
    const diffSync =
      aiGroups.length >= 2
        ? aiGroups[0].syncFailRate - aiGroups[aiGroups.length - 1].syncFailRate
        : 0;

    if (state.aiStratification === "clean_vs_tech") {
      const techDiff = aiGroups[3].renewalRate - aiGroups[2].renewalRate;
      $("ai-confounding-note").innerHTML = `<strong>Глибока стратифікація:</strong> серед юзерів із техпроблемами AI Insights дають лише <strong>${techDiff >= 0 ? "+" : ""}${techDiff.toFixed(1)} п.п.</strong>, а частка <code>thumbs_down</code> зростає у <strong>4.5×</strong> (з <strong>4.5%</strong> на чистих до <strong>20.3%</strong> на битих даних). Плюс <span class="term-tip" tabindex="0" data-term="survivorship">Survivorship Bias</span>: 47.4% відкриттів AI стаються після 14-го дня.`;
    } else {
      $("ai-confounding-note").innerHTML =
        state.aiStratification === "gte10"
          ? `<strong>Контроль >=10 транзакцій:</strong> розрив утримання становить <strong>+${diffRenewal.toFixed(
              1
            )} п.п.</strong>, але в групі 0 AI частка <span class="term-tip" tabindex="0" data-term="sync_failed">sync_failed</span> все одно вища на <strong>+${diffSync.toFixed(
              1
            )} п.п.</strong> — це доводить <span class="term-tip" tabindex="0" data-term="confounding">confounding</span>.`
          : `<strong>Усі платні користувачі:</strong> прямий розрив між 0 AI та 2+ AI становить <strong>+${diffRenewal.toFixed(
              1
            )} п.п.</strong>, проте червона лінія показує зворотну кореляцію зі збоями <span class="term-tip" tabindex="0" data-term="sync_failed">sync_failed</span> (на <strong>+${diffSync.toFixed(
              1
            )} п.п.</strong> вище у групі 0 AI).`;
    }

    // 3. Segment Breakdown (Country + Goal + Bank)
    const buildSegment = (key, labels) =>
      Object.entries(labels).map(([val, label]) => {
        const subAll = filtered.filter((u) => String(u[key]) === val);
        const subPaid = subAll.filter((u) => u.initial_payment === "paid");
        const r = subPaid.filter((u) => u.first_renewal === "paid").length;
        const tech = subPaid.filter((u) => u.sync_failed > 0 || u.duplicates > 0 || u.cat_corrected > 0).length;
        return {
          label,
          total: subAll.length,
          paid: subPaid.length,
          renewed: r,
          rate: subPaid.length ? (r / subPaid.length) * 100 : 0,
          techRate: subPaid.length ? (tech / subPaid.length) * 100 : 0,
        };
      }).filter((x) => x.paid > 0);

    const countrySegs = buildSegment("country", {
      ES: "Іспанія (ES)",
      UK: "Велика Британія (UK)",
      PL: "Польща (PL)",
      DE: "Німеччина (DE)",
    }).sort((a, b) => b.rate - a.rate);

    const goalSegs = buildSegment("onboarding_goal", {
      expense_tracking: "Expense Tracking",
      saving: "Saving",
      subscriptions: "Subscriptions",
      budgeting: "Budgeting",
    }).sort((a, b) => b.rate - a.rate);

    window.PocketCharts.renderSegmentChart($("chart-segments-country"), countrySegs, stats.renewalRate);
    window.PocketCharts.renderSegmentChart($("chart-segments-goal"), goalSegs, stats.renewalRate);
  }

  // =========================================================================
  // TAB 3: UNIT ECONOMICS SIMULATOR
  // =========================================================================
  function renderUnitEconomicsTab() {
    const cfg = DATA.unit_economics;
    const { callsPerMonth, model, renewalLiftPp, price, paidBase } = state.ue;

    const netRev = price * (1 - cfg.platform_fee_pct);
    const budgetLimitUser = netRev * cfg.ai_budget_limit_pct;
    const m = cfg.models[model];

    // AI Data Guardian token cost
    const costPerCall =
      (cfg.guardian_tokens.input / 1e6) * m.input_per_1m +
      (cfg.guardian_tokens.output / 1e6) * m.output_per_1m;
    const featureCostUser = costPerCall * callsPerMonth;
    const totalAiUser = cfg.current_ai_cost + featureCostUser;
    const budgetPct = (totalAiUser / budgetLimitUser) * 100;

    const baseMarginUser = netRev - cfg.other_var_cost - cfg.current_ai_cost;
    const ltv4m = baseMarginUser * cfg.additional_ltv_months;
    const breakEvenPp = (featureCostUser / ltv4m) * 100;

    // Expected ROI from simulated Renewal Lift
    const incrementalRenewals = paidBase * (renewalLiftPp / 100);
    const grossLtvGain = incrementalRenewals * ltv4m;
    const monthlyFeatureSpend = featureCostUser * paidBase;
    const netValueImpact = grossLtvGain - monthlyFeatureSpend;

    // Update UI readouts
    $("ue-calls-val").textContent = `${callsPerMonth} викл./міс`;
    $("ue-lift-val").textContent = `+${renewalLiftPp.toFixed(1)} п.п.`;
    $("ue-price-val").textContent = `$${price.toFixed(2)}`;

    $("ue-feature-cost").textContent = `$${featureCostUser.toFixed(4)}`;
    $("ue-feature-total").textContent = `$${monthlyFeatureSpend.toFixed(2)}/міс на ${paidBase.toLocaleString("uk-UA")} юзерів`;

    $("ue-ltv-val").textContent = `$${ltv4m.toFixed(2)}`;
    $("ue-margin-sub").textContent = `Маржа $${baseMarginUser.toFixed(2)}/міс × 4 міс`;

    $("ue-breakeven-val").textContent = `+${breakEvenPp.toFixed(2)} п.п.`;
    $("ue-breakeven-sub").textContent =
      breakEvenPp <= renewalLiftPp
        ? `Окупається у ${(renewalLiftPp / Math.max(breakEvenPp, 0.001)).toFixed(0)}× разів при +${renewalLiftPp.toFixed(1)} п.п.`
        : "Потрібен більший приріст renewal";

    $("ue-net-roi").textContent = `${netValueImpact >= 0 ? "+" : ""}$${Math.round(netValueImpact).toLocaleString("uk-UA")}`;
    $("ue-net-roi-sub").textContent = `+${Math.round(incrementalRenewals)} збережених продовжень / цикл`;

    // Render Gauge
    window.PocketCharts.renderBudgetGauge($("chart-budget-gauge"), budgetPct, totalAiUser, budgetLimitUser);

    // Scenario comparison
    const calcScenario = (label, tokens, calls, mdlKey, isCurrent = false) => {
      const mdl = cfg.models[mdlKey];
      const fCost =
        ((tokens.input / 1e6) * mdl.input_per_1m + (tokens.output / 1e6) * mdl.output_per_1m) * calls;
      const bPct = ((cfg.current_ai_cost + fCost) / budgetLimitUser) * 100;
      const be = (fCost / ltv4m) * 100;
      return { label, featureCost: fCost, budgetPct: bPct, breakEvenPp: be, isCurrent };
    };

    const scenarios = [
      calcScenario(`Обраний: Guardian (${m.name}, ${callsPerMonth}/міс)`, cfg.guardian_tokens, callsPerMonth, model, true),
      calcScenario("AI Data Guardian (Lite, 4/міс)", cfg.guardian_tokens, 4, "lite"),
      calcScenario("AI Data Guardian (Pro, 4/міс)", cfg.guardian_tokens, 4, "pro"),
      calcScenario("Daily AI Coach (Lite, 30/міс)", cfg.coach_tokens, 30, "lite"),
      calcScenario("Daily AI Coach (Pro, 30/міс)", cfg.coach_tokens, 30, "pro"),
    ];
    window.PocketCharts.renderScenarioCompareChart($("chart-ue-scenarios"), scenarios);

    // Simplex Pricing Models
    window.PocketCharts.renderPricingSimplexChart($("chart-pricing-simplex"), cfg.pricing_models);
  }

  // =========================================================================
  // TAB 4: AI DATA GUARDIAN INTERACTIVE DEMO
  // =========================================================================
  function renderGuardianTab() {
    const selector = $("testcase-selector");
    if (selector && !selector.children.length) {
      selector.innerHTML = DATA.test_cases
        .map((tc) => {
          const badgeTone =
            tc.first_renewal === "paid"
              ? "badge-emerald"
              : tc.first_renewal === "cancelled"
              ? "badge-danger"
              : "badge-amber";
          return `
            <button type="button" class="testcase-btn" data-uid="${tc.user_id}"
                    aria-pressed="${tc.user_id === state.selectedTestCaseId}">
              <div class="tc-id">
                <span>${tc.user_id} · ${tc.country}</span>
                <span class="badge ${badgeTone}">${tc.first_renewal}</span>
              </div>
              <div class="tc-name">${tc.scenario}</div>
            </button>`;
        })
        .join("");

      selector.querySelectorAll(".testcase-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.selectedTestCaseId = btn.dataset.uid;
          selector.querySelectorAll(".testcase-btn").forEach((b) => {
            b.setAttribute("aria-pressed", String(b.dataset.uid === state.selectedTestCaseId));
          });
          renderGuardianPipeline();
        });
      });
    }
    renderGuardianPipeline();
  }

  function renderGuardianPipeline() {
    const tc = DATA.test_cases.find((t) => t.user_id === state.selectedTestCaseId) || DATA.test_cases[0];
    const res = window.GuardianEngine.evaluate(tc);

    const container = $("guardian-pipeline-view");
    if (!container) return;

    const eventsHtml =
      tc.sample_events && tc.sample_events.length
        ? tc.sample_events
            .slice(0, 5)
            .map(
              (ev) => `
              <tr>
                <td class="num-col">${ev.date || "-"}</td>
                <td><code>${ev.type}</code></td>
                <td>${ev.merchant || ev.note || "-"}</td>
                <td class="num-col">${ev.amount_usd != null ? "$" + Number(ev.amount_usd).toFixed(2) : "-"}</td>
                <td>${ev.severity ? `<span class="badge ${ev.severity === "high" ? "badge-danger" : "badge-amber"}">${ev.severity}</span>` : "—"}</td>
              </tr>`
            )
            .join("")
        : `<tr><td colspan="5">Аномальних подій у журналі не зафіксовано.</td></tr>`;

    container.innerHTML = `
      <div class="pipeline-grid">
        <!-- Stage 1: Input -->
        <article class="pipeline-stage stage-active">
          <div class="stage-step">Етап 1 · Input Telemetry</div>
          <h3 class="stage-title">${res.input.userId} (${res.input.country} · ${res.input.goal})</h3>
          <div class="kv-list">
            <div class="kv-item"><span>Статус підписки</span><span class="kv-val">${res.input.renewal}</span></div>
            <div class="kv-item"><span>Транзакцій (14 дн.)</span><span class="kv-val">${res.input.transactions}</span></div>
            <div class="kv-item"><span>Збої банку (sync_failed)</span><span class="kv-val" style="color:${res.input.syncFailed > 0 ? "var(--accent-danger)" : "var(--accent-primary)"}">${res.input.syncFailed}</span></div>
            <div class="kv-item"><span>Дублікати (duplicates)</span><span class="kv-val" style="color:${res.input.duplicates > 0 ? "var(--accent-danger)" : "var(--accent-primary)"}">${res.input.duplicates}</span></div>
            <div class="kv-item"><span>Правки категорій / Тікети</span><span class="kv-val">${res.input.catCorrected} / ${res.input.supportTickets}</span></div>
            <div class="kv-item"><span>Прогноз ризику відтоку</span><span class="kv-val"><span class="badge ${res.risk.level === "HIGH" ? "badge-danger" : res.risk.level === "MEDIUM" ? "badge-amber" : "badge-emerald"}">${res.risk.score}% (${res.risk.level})</span></span></div>
          </div>
        </article>

        <!-- Stage 2: Pre-check Gate -->
        <article class="pipeline-stage ${res.precheck.completenessStatus.tone === "danger" ? "stage-danger" : res.precheck.completenessStatus.tone === "amber" ? "stage-warn" : "stage-active"}">
          <div class="stage-step">Етап 2 · Pre-check Gate (>=90%)</div>
          <h3 class="stage-title">Валідація якості даних</h3>
          <div class="kv-list">
            <div class="kv-item">
              <span>Повнота даних AI</span>
              <span class="badge badge-${res.precheck.completenessStatus.tone}">${res.precheck.completenessStatus.badge}</span>
            </div>
            <div class="kv-item">
              <span>Детектор дублікатів</span>
              <span class="badge badge-${res.precheck.duplicateCheck.tone}">${res.precheck.duplicateCheck.badge}</span>
            </div>
            <div class="kv-item">
              <span>Діагностика банку</span>
              <span class="badge badge-${res.precheck.syncCheck.tone}">${res.precheck.syncCheck.badge}</span>
            </div>
            <div class="kv-item">
              <span>Автонавчання категорій</span>
              <span class="badge badge-${res.precheck.catCheck.tone}">${res.precheck.catCheck.badge}</span>
            </div>
          </div>
          <p class="card-desc" style="margin-top:12px;">${res.precheck.completenessStatus.detail}</p>
        </article>

        <!-- Stage 3: AI Output & Interactive Guardrails -->
        <article class="pipeline-stage ${res.output.stageTone}">
          <div class="stage-step">Етап 3 · AI Output & Guardrails</div>
          <h3 class="stage-title">${res.output.priorityAction}</h3>
          <div class="kv-list">
            <div class="kv-item"><span>Вартість виклику (Lite)</span><span class="kv-val">$${res.output.apiCost.toFixed(6)}</span></div>
            <div class="kv-item"><span>Очікуваний вплив</span><span class="kv-val" style="font-size:0.78rem;">${res.output.expectedImpact}</span></div>
          </div>

          <div class="mobile-preview" aria-label="Попередній перегляд інтерфейсу Pocket">
            <div class="mobile-preview-head">
              <span>🛡️ Pocket AI Data Guardian</span>
              <span>No auto-delete</span>
            </div>
            <p class="mobile-preview-msg">${res.output.uiMessage}</p>
            <div class="mobile-actions">
              <button type="button" class="btn btn-primary btn-sm" id="btn-guardian-confirm">✓ ${res.output.primaryBtnLabel}</button>
              <button type="button" class="btn btn-danger btn-sm" id="btn-guardian-undo">↩ Відмінити</button>
            </div>
          </div>
        </article>
      </div>

      <div class="card" style="padding:16px 20px;">
        <h4 class="card-title" style="font-size:0.95rem; margin-bottom:10px;">Реальні події користувача ${tc.user_id} із Data #1.b</h4>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Дата</th><th>Тип події</th><th>Мерчант / Примітка</th><th class="num-col">Сума</th><th>Severity</th></tr>
            </thead>
            <tbody>${eventsHtml}</tbody>
          </table>
        </div>
      </div>
    `;

    $("btn-guardian-confirm")?.addEventListener("click", () => {
      logGuardianAction(tc.user_id, `Підтверджено в 1 клік: ${res.output.priorityAction}`);
      showToast(`Дію для ${tc.user_id} підтверджено в 1 клік — баланс захищено!`);
    });
    $("btn-guardian-undo")?.addEventListener("click", () => {
      logGuardianAction(tc.user_id, "Миттєвий відкат (Undo) — вихідний стан збережено");
      showToast(`Відкат для ${tc.user_id} виконано миттєво. Дані не змінено.`);
    });
  }

  function logGuardianAction(userId, actionText) {
    const ts = new Date().toLocaleTimeString("uk-UA");
    state.guardianActionLog.unshift(`[${ts}] ${userId}: ${actionText}`);
    state.guardianActionLog = state.guardianActionLog.slice(0, 6);
    const logEl = $("guardian-action-log");
    if (logEl) {
      logEl.innerHTML = state.guardianActionLog
        .map((line) => `<div class="kv-item"><span>${line}</span></div>`)
        .join("");
    }
  }

  // =========================================================================
  // TAB 5: NEW USER SANDBOX (HR / TECH VERIFICATION)
  // =========================================================================
  function initSandbox() {
    // Live preview whenever form changes
    const form = $("sandbox-form");
    if (form) {
      form.addEventListener("input", renderSandboxPreview);
      form.addEventListener("change", renderSandboxPreview);
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const nextId = `U${String(state.users.length + 1).padStart(4, "0")}`;
        const newUser = window.NewUserSandbox.readFormUser(nextId);
        state.users.push(newUser);
        state.addedUsersCount += 1;
        updateHeaderChecksum();
        renderSandboxDiff();
        renderSandboxPreview();
        showToast(`Додано користувача ${nextId} до живого датасету (${state.users.length} усього)!`);
      });
    }

    // Preset buttons
    document.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.NewUserSandbox.applyPreset(btn.dataset.preset);
        renderSandboxPreview();
        showToast(`Застосовано пресет: ${btn.textContent.trim()}`);
      });
    });

    // Synthetic batch 10 users
    $("btn-generate-batch")?.addEventListener("click", () => {
      const batch = window.NewUserSandbox.generateSyntheticBatch(state.users.length, 10);
      state.users.push(...batch);
      state.addedUsersCount += batch.length;
      updateHeaderChecksum();
      renderSandboxDiff();
      renderSandboxPreview();
      showToast(`Згенеровано +10 синтетичних користувачів! Усього в базі: ${state.users.length}`);
    });

    // Reset to baseline 400
    $("btn-reset-baseline")?.addEventListener("click", () => {
      state.users = DATA.users.map((u) => ({ ...u }));
      state.addedUsersCount = 0;
      updateHeaderChecksum();
      renderSandboxDiff();
      renderSandboxPreview();
      showToast("Дані скинуто до еталонної бази (400 користувачів).");
    });

    // CSV Template Download
    $("btn-download-csv")?.addEventListener("click", () => {
      window.NewUserSandbox.downloadCsvTemplate();
      showToast("Завантажено шаблон pocket-new-users-template.csv");
    });

    // File Upload (CSV / JSON)
    const fileInput = $("sandbox-file-input");
    const dropzone = $("sandbox-dropzone");
    const handleFiles = (files) => {
      const file = files && files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const imported = window.NewUserSandbox.parseUploadedFile(
            String(reader.result || ""),
            file.name,
            state.users.length
          );
          state.users.push(...imported);
          state.addedUsersCount += imported.length;
          updateHeaderChecksum();
          renderSandboxDiff();
          renderSandboxPreview();
          showToast(`Імпортовано ${imported.length} нових користувачів із ${file.name}!`);
        } catch (err) {
          showToast(`Помилка імпорту: ${err.message}`);
        }
      };
      reader.readAsText(file);
    };

    fileInput?.addEventListener("change", (e) => handleFiles(e.target.files));
    dropzone?.addEventListener("click", () => fileInput?.click());
    dropzone?.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        fileInput?.click();
      }
    });
    dropzone?.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzone.classList.add("dragover");
    });
    dropzone?.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
    dropzone?.addEventListener("drop", (e) => {
      e.preventDefault();
      dropzone.classList.remove("dragover");
      handleFiles(e.dataTransfer.files);
    });
  }

  function renderSandboxPreview() {
    const nextId = `U${String(state.users.length + 1).padStart(4, "0")}`;
    const draft = window.NewUserSandbox.readFormUser(nextId);
    const res = window.GuardianEngine.evaluate(draft);

    const el = $("sandbox-live-result");
    if (!el) return;
    const toneClass =
      res.risk.level === "HIGH"
        ? "badge-danger"
        : res.risk.level === "MEDIUM"
        ? "badge-amber"
        : "badge-emerald";

    el.innerHTML = `
      <div class="kv-list" style="margin-bottom:14px;">
        <div class="kv-item">
          <span>Прогнозний ID</span>
          <span class="kv-val">${nextId}</span>
        </div>
        <div class="kv-item">
          <span>Ймовірність відтоку (Churn Risk)</span>
          <span class="badge ${toneClass}">${res.risk.score}% · ${res.risk.levelLabel}</span>
        </div>
        <div class="kv-item">
          <span>Прогноз First Renewal</span>
          <span class="kv-val">${res.risk.predictedRenewal}%</span>
        </div>
        <div class="kv-item">
          <span>Пріоритетна дія AI Data Guardian</span>
          <span class="kv-val">${res.output.priorityAction}</span>
        </div>
      </div>
      <div style="margin-bottom:12px;">
        <div class="filter-label" style="margin-bottom:6px;">Ключові фактори скорингу:</div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;">
          ${res.risk.drivers.map((d) => `<span class="badge badge-indigo">${d}</span>`).join("")}
        </div>
      </div>
      <div class="mobile-preview">
        <div class="mobile-preview-head">
          <span>🛡️ Live AI Guardian Output для ${nextId}</span>
          <span>$${res.output.apiCost.toFixed(6)} / викл.</span>
        </div>
        <p class="mobile-preview-msg" style="margin-bottom:0;">${res.output.uiMessage}</p>
      </div>
    `;
  }

  function renderSandboxDiff() {
    const baseStats = computeCohortStats(DATA.users);
    const liveStats = computeCohortStats(state.users);
    const diffRenewal = liveStats.renewalRate - baseStats.renewalRate;
    const diffTech = liveStats.techCancelShare - baseStats.techCancelShare;

    const el = $("sandbox-cohort-diff");
    if (!el) return;
    el.innerHTML = `
      <div class="kv-list">
        <div class="kv-item">
          <span>Усього користувачів</span>
          <span class="kv-val">${baseStats.total} → <strong>${liveStats.total}</strong> (+${liveStats.total - baseStats.total})</span>
        </div>
        <div class="kv-item">
          <span>Платних користувачів</span>
          <span class="kv-val">${baseStats.paid} → <strong>${liveStats.paid}</strong></span>
        </div>
        <div class="kv-item">
          <span>First Renewal Rate</span>
          <span class="kv-val">${baseStats.renewalRate.toFixed(1)}% → <strong>${liveStats.renewalRate.toFixed(1)}%</strong> (${diffRenewal >= 0 ? "+" : ""}${diffRenewal.toFixed(2)} п.п.)</span>
        </div>
        <div class="kv-item">
          <span>Частка техскасувань</span>
          <span class="kv-val">${baseStats.techCancelShare.toFixed(1)}% → <strong>${liveStats.techCancelShare.toFixed(1)}%</strong> (${diffTech >= 0 ? "+" : ""}${diffTech.toFixed(2)} п.п.)</span>
        </div>
      </div>
    `;
  }

  // Bind Filter & Simulator Controls
  function initControls() {
    $("filter-country")?.addEventListener("change", (e) => {
      state.filters.country = e.target.value;
      renderRetentionTab();
      announce(`Фільтр країни: ${e.target.value}`);
    });
    $("filter-goal")?.addEventListener("change", (e) => {
      state.filters.goal = e.target.value;
      renderRetentionTab();
      announce(`Фільтр цілі: ${e.target.value}`);
    });
    $("filter-bank")?.addEventListener("change", (e) => {
      state.filters.bank = e.target.value;
      renderRetentionTab();
      announce(`Фільтр банку оновлено`);
    });
    $("btn-reset-filters")?.addEventListener("click", () => {
      state.filters = { country: "ALL", goal: "ALL", bank: "ALL" };
      $("filter-country").value = "ALL";
      $("filter-goal").value = "ALL";
      $("filter-bank").value = "ALL";
      renderRetentionTab();
      showToast("Фільтри сегментів скинуто.");
    });

    // AI Stratification toggle
    document.querySelectorAll("[data-ai-strat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.aiStratification = btn.dataset.aiStrat;
        document.querySelectorAll("[data-ai-strat]").forEach((b) => {
          b.setAttribute("aria-pressed", String(b.dataset.aiStrat === state.aiStratification));
        });
        renderRetentionTab();
      });
    });

    // Unit Economics Sliders
    $("ue-calls")?.addEventListener("input", (e) => {
      state.ue.callsPerMonth = Number(e.target.value);
      renderUnitEconomicsTab();
    });
    $("ue-lift")?.addEventListener("input", (e) => {
      state.ue.renewalLiftPp = Number(e.target.value);
      renderUnitEconomicsTab();
    });
    $("ue-price")?.addEventListener("input", (e) => {
      state.ue.price = Number(e.target.value);
      renderUnitEconomicsTab();
    });
    document.querySelectorAll("[data-ue-model]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.ue.model = btn.dataset.ueModel;
        document.querySelectorAll("[data-ue-model]").forEach((b) => {
          b.setAttribute("aria-pressed", String(b.dataset.ueModel === state.ue.model));
        });
        renderUnitEconomicsTab();
      });
    });
  }

  function renderActiveTab() {
    if (state.activeTab === "summary") renderSummaryTab();
    else if (state.activeTab === "retention") renderRetentionTab();
    else if (state.activeTab === "economics") renderUnitEconomicsTab();
    else if (state.activeTab === "guardian") renderGuardianTab();
    else if (state.activeTab === "sandbox") {
      renderSandboxPreview();
      renderSandboxDiff();
    }
  }

  // Bootstrap
  document.addEventListener("DOMContentLoaded", () => {
    initTheme();
    initTabs();
    initControls();
    initSandbox();
    window.PocketGlossary?.init();
    updateHeaderChecksum();
    renderSummaryTab();
  });
})();
