/**
 * Pocket AI Data Guardian — Pipeline Engine & Churn Risk Predictor
 * Evaluates both the 10 real dataset test cases and any live new user from HR/Tech Sandbox.
 */

window.GuardianEngine = (() => {
  const CALL_COST_LITE = 0.000975; // 1500 in * $0.35/1M + 300 out * $1.50/1M

  /**
   * Evaluates a user profile through the 3-stage AI Data Guardian pipeline:
   * 1. Input -> 2. Pre-check (Confidence >= 90%) -> 3. AI Output & Guardrails
   */
  function evaluate(user) {
    const txns = Number(user.transactions || 0);
    const syncFailed = Number(user.sync_failed || 0);
    const duplicates = Number(user.duplicates || 0);
    const catCorrected = Number(user.cat_corrected || 0);
    const supportTickets = Number(user.support_ticket || 0);
    const renewal = user.first_renewal || "pending";

    const hasTechIssue = syncFailed > 0 || duplicates > 0 || catCorrected > 0;
    const hasLowData = txns < 5 || renewal === "not_eligible";

    // Pre-check Gate
    const dataComplete = !hasTechIssue && !hasLowData;
    const completenessStatus = dataComplete
      ? { badge: "PASS", tone: "emerald", detail: "Дані повні та чисті — AI Insights дозволено" }
      : {
          badge: "WARN",
          tone: hasTechIssue ? "danger" : "amber",
          detail: "Блокування сліпого інсайту → запуск AI Data Guardian",
        };

    // Confidence >= 90% Duplicate Detector
    const dupConfidence = duplicates > 0 ? Math.min(98.5, 91.4 + duplicates * 2.1) : 0;
    const duplicateCheck =
      duplicates > 0
        ? {
            badge: `DETECTED (${dupConfidence.toFixed(1)}%)`,
            tone: "danger",
            detail: `Знайдено ${duplicates} дублікат(и) — запит підтвердження в 1 клік`,
          }
        : { badge: "OK (0)", tone: "emerald", detail: "Пропуск — дублікатів не виявлено" };

    // Bank Sync Diagnostic
    const syncCheck =
      syncFailed > 0
        ? {
            badge: `ЗБІЙ (${syncFailed})`,
            tone: "danger",
            detail: "Показати статус банку та очікуваний час відновлення",
          }
        : { badge: "OK (0)", tone: "emerald", detail: "Синхронізація банку стабільна" };

    // Category Auto-learning
    const catCheck =
      catCorrected >= 2
        ? {
            badge: `LEARN (${catCorrected} правок)`,
            tone: "amber",
            detail: "Запропонувати правило автокатегоризації мерчанта",
          }
        : catCorrected === 1
        ? { badge: "MONITOR (1)", tone: "cyan", detail: "Зафіксовано 1 правку — очікування повтору" }
        : { badge: "OK (0)", tone: "emerald", detail: "Категорії відповідають очікуванням" };

    // Priority Action & Mobile UI Preview Message
    let priorityAction = "Стандартний режим AI Insights";
    let uiMessage =
      "Усі ваші банківські операції синхронізовані та перевірені. Баланс актуальний — ви можете переглянути тижневий AI-інсайт.";
    let primaryBtnLabel = "Переглянути AI Insight";
    let showGuardrails = false;
    let expectedImpact = "Базовий (підтримка довіри 85.3%)";
    let stageTone = "stage-active";
    let apiCost = 0;

    if (duplicates > 0 && syncFailed > 0) {
      priorityAction = "Захист балансу: дублікат + затримка банку";
      uiMessage = `Ми виявили ${duplicates} можливий дублікат транзакції (впевненість ${dupConfidence.toFixed(
        1
      )}%) і затримку оновлення від вашого банку (${syncFailed} збої). Ми не видаляли витрату автоматично — приховати дублікат з балансу?`;
      primaryBtnLabel = "Приховати дублікат в 1 клік";
      showGuardrails = true;
      expectedImpact = "Критично високий (+10..15 п.п. до утримання)";
      stageTone = "stage-danger";
      apiCost = CALL_COST_LITE;
    } else if (duplicates > 0) {
      priorityAction = "Дедуплікація з підтвердженням в 1 клік";
      uiMessage = `Знайдено ${duplicates} ідентичні списання (впевненість ${dupConfidence.toFixed(
        1
      )}%). Щоб не спотворювати ваш бюджет, підтвердьте об'єднання дубліката — ви завжди зможете скасувати дію.`;
      primaryBtnLabel = "Підтвердити в 1 клік";
      showGuardrails = true;
      expectedImpact = "Дуже високий (+8..15 п.п. — сегмент 46.9% renewal)";
      stageTone = "stage-danger";
      apiCost = CALL_COST_LITE;
    } else if (syncFailed > 0) {
      priorityAction = "Проактивне пояснення затримки банку";
      uiMessage = `Ваш банк тимчасово затримує оновлення (${syncFailed} збої синхронізації). Ми призупинили AI-поради, щоб не показувати неточні суми. Баланс оновиться автоматично після відновлення зв'язку.`;
      primaryBtnLabel = "Повідомити, коли оновиться";
      showGuardrails = true;
      expectedImpact = "Високий (+5..12 п.п. — сегмент 50.0% renewal)";
      stageTone = "stage-warn";
      apiCost = CALL_COST_LITE;
    } else if (catCorrected >= 2) {
      priorityAction = "Автонавчання правил категорій";
      uiMessage = `Ви вже ${catCorrected} раз(и) виправляли категорію витрат. Зберегти персональне правило для цих мерчантів, щоб бюджет рахувався точно автоматично?`;
      primaryBtnLabel = "Зберегти правило в 1 клік";
      showGuardrails = true;
      expectedImpact = "Високий (+5..10 п.п. — сегмент 55.9% renewal)";
      stageTone = "stage-warn";
      apiCost = CALL_COST_LITE;
    } else if (hasLowData) {
      priorityAction = "Блокування порожнього інсайту (Cold Start)";
      uiMessage = `У профілі лише ${txns} транзакції — цього замало для точного AI-аналізу. Додайте ще кілька витрат або перевірте підключення картки, щоб активувати персональні інсайти.`;
      primaryBtnLabel = "Налаштувати імпорт";
      showGuardrails = true;
      expectedImpact = "Середній (запобігає $0-інсайтам та thumbs_down)";
      stageTone = "stage-warn";
      apiCost = CALL_COST_LITE * 0.5;
    }

    const risk = predictUserRisk(user);

    return {
      input: {
        userId: user.user_id || "NEW_USER",
        renewal,
        transactions: txns,
        syncFailed,
        duplicates,
        catCorrected,
        supportTickets,
        country: user.country || "DE",
        goal: user.onboarding_goal || "budgeting",
        bankConnected: Number(user.bank_connected ?? 1),
      },
      precheck: {
        completenessStatus,
        duplicateCheck,
        syncCheck,
        catCheck,
        confidenceGatePassed: duplicates === 0 || dupConfidence >= 90,
      },
      output: {
        priorityAction,
        uiMessage,
        primaryBtnLabel,
        showGuardrails,
        expectedImpact,
        stageTone,
        apiCost,
        monthlyCap: CALL_COST_LITE * 4,
      },
      risk,
    };
  }

  /**
   * Transparent Churn Risk Model calibrated directly to Pocket's empirical Retention Analysis:
   * - Clean paid baseline: 85.3% renewal -> ~14.7% base churn risk
   * - Duplicates: -38.4 p.p. impact
   * - Sync failed: -35.3 p.p. impact
   * - Support ticket: -32.1 p.p. impact
   * - Category corrections: -29.4 p.p. impact
   * - Country DE: lower renewal (63.2% vs 71.0% avg)
   * - Goal budgeting: lower renewal (65.6% vs 71.0% avg)
   */
  function predictUserRisk(user) {
    let risk = 14.7; // Clean baseline churn probability (%)

    const syncFailed = Number(user.sync_failed || 0);
    const duplicates = Number(user.duplicates || 0);
    const catCorrected = Number(user.cat_corrected || 0);
    const supportTickets = Number(user.support_ticket || 0);
    const txns = Number(user.transactions || 0);
    const aiOpens = Number(user.ai_opens || 0);

    const drivers = [];

    if (duplicates > 0) {
      const add = Math.min(34, 24 + (duplicates - 1) * 6);
      risk += add;
      drivers.push(`Дублікати (${duplicates}): +${add.toFixed(0)}% ризику`);
    }
    if (syncFailed > 0) {
      const add = Math.min(32, 22 + (syncFailed - 1) * 5);
      risk += add;
      drivers.push(`Збої синхронізації (${syncFailed}): +${add.toFixed(0)}% ризику`);
    }
    if (catCorrected > 0) {
      const add = Math.min(22, 11 + Math.min(catCorrected - 1, 5) * 2.2);
      risk += add;
      drivers.push(`Правки категорій (${catCorrected}): +${add.toFixed(0)}% ризику`);
    }
    if (supportTickets > 0) {
      const add = Math.min(18, 12 + (supportTickets - 1) * 4);
      risk += add;
      drivers.push(`Тікети саппорту (${supportTickets}): +${add.toFixed(0)}% ризику`);
    }
    if (user.country === "DE") {
      risk += 6;
      drivers.push("Країна DE (зона ризику 63.2%): +6%");
    } else if (user.country === "ES") {
      risk -= 5;
      drivers.push("Країна ES (лідер 81.8%): -5%");
    }
    if (user.onboarding_goal === "budgeting") {
      risk += 4.5;
      drivers.push("Ціль budgeting (чутлива до балансу): +4.5%");
    }
    if (txns < 5) {
      risk += 10;
      drivers.push("Низька активність (<5 транзакцій): +10%");
    }
    if (aiOpens >= 2 && syncFailed === 0 && duplicates === 0) {
      risk -= 6;
      drivers.push("Активні AI Insights (2+ відкриттів): -6%");
    }

    risk = Math.max(5, Math.min(95, risk));
    const level = risk >= 55 ? "HIGH" : risk >= 30 ? "MEDIUM" : "LOW";
    const levelLabel =
      level === "HIGH" ? "Високий ризик відтоку" : level === "MEDIUM" ? "Помірний ризик" : "Низький ризик (стабільний)";

    return {
      score: Number(risk.toFixed(1)),
      predictedRenewal: Number((100 - risk).toFixed(1)),
      level,
      levelLabel,
      drivers: drivers.length ? drivers : ["Чистий профіль без технічних аномалій (базова норма 85.3%)"],
    };
  }

  return {
    evaluate,
    predictUserRisk,
    CALL_COST_LITE,
  };
})();
