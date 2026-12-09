/**
 * Pocket HR / Tech Sandbox — Live New User Ingestion, Risk Scoring & Batch CSV/JSON Testing
 * Allows recruiters or engineers to test custom users or upload CSV/JSON files and see
 * all dashboard KPIs, charts, and AI Data Guardian outputs recalculate in real time.
 */

window.NewUserSandbox = (() => {
  const PRESETS = {
    de_budget_sync: {
      label: "DE Budgeting + Sync Fail",
      country: "DE",
      onboarding_goal: "budgeting",
      bank_connected: 1,
      initial_payment: "paid",
      first_renewal: "cancelled",
      cancel_reason: "bank_connection_unreliable",
      transactions: 12,
      sync_failed: 2,
      duplicates: 0,
      cat_corrected: 1,
      support_ticket: 1,
      ai_opens: 0,
    },
    dup_crisis: {
      label: "Дублікати (2) + Баланс",
      country: "UK",
      onboarding_goal: "expense_tracking",
      bank_connected: 1,
      initial_payment: "paid",
      first_renewal: "cancelled",
      cancel_reason: "duplicate_expenses",
      transactions: 15,
      sync_failed: 0,
      duplicates: 2,
      cat_corrected: 0,
      support_ticket: 1,
      ai_opens: 1,
    },
    clean_es: {
      label: "Чистий ES Power User",
      country: "ES",
      onboarding_goal: "saving",
      bank_connected: 1,
      initial_payment: "paid",
      first_renewal: "paid",
      cancel_reason: null,
      transactions: 18,
      sync_failed: 0,
      duplicates: 0,
      cat_corrected: 0,
      support_ticket: 0,
      ai_opens: 3,
    },
  };

  function readFormUser(nextId) {
    const val = (id) => document.getElementById(id)?.value;
    const num = (id) => Math.max(0, Number(val(id) || 0));
    const initialPayment = val("sb-initial-payment") || "paid";
    let firstRenewal = val("sb-first-renewal") || "paid";
    if (initialPayment === "failed") firstRenewal = "not_eligible";
    const cancelReason =
      firstRenewal === "cancelled" ? val("sb-cancel-reason") || "missing_transactions" : null;

    return {
      user_id: nextId,
      signup_date: new Date().toISOString().slice(0, 10),
      country: val("sb-country") || "DE",
      onboarding_goal: val("sb-goal") || "budgeting",
      bank_connected: Number(val("sb-bank") ?? 1),
      initial_payment: initialPayment,
      initial_payment_date: new Date().toISOString().slice(0, 10),
      first_renewal: firstRenewal,
      renewal_date: firstRenewal === "paid" ? new Date().toISOString().slice(0, 10) : null,
      cancel_date: firstRenewal === "cancelled" ? new Date().toISOString().slice(0, 10) : null,
      cancel_reason: cancelReason,
      transactions: num("sb-txns"),
      sync_failed: num("sb-sync"),
      duplicates: num("sb-dup"),
      cat_corrected: num("sb-cat"),
      support_ticket: num("sb-tickets"),
      ai_opens: num("sb-ai"),
      is_sandbox: true,
    };
  }

  function applyPreset(key) {
    const p = PRESETS[key];
    if (!p) return;
    const set = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.value = String(v ?? "");
    };
    set("sb-country", p.country);
    set("sb-goal", p.onboarding_goal);
    set("sb-bank", p.bank_connected);
    set("sb-initial-payment", p.initial_payment);
    set("sb-first-renewal", p.first_renewal);
    set("sb-cancel-reason", p.cancel_reason || "bank_connection_unreliable");
    set("sb-txns", p.transactions);
    set("sb-sync", p.sync_failed);
    set("sb-dup", p.duplicates);
    set("sb-cat", p.cat_corrected);
    set("sb-tickets", p.support_ticket);
    set("sb-ai", p.ai_opens);
  }

  function generateSyntheticBatch(startIndex, count = 10) {
    const countries = ["DE", "PL", "UK", "ES"];
    const goals = ["budgeting", "expense_tracking", "saving", "subscriptions"];
    const techReasons = [
      "missing_transactions",
      "duplicate_expenses",
      "bank_connection_unreliable",
      "wrong_spending_categories",
    ];
    const batch = [];
    for (let i = 0; i < count; i++) {
      const idx = startIndex + i + 1;
      const country = countries[i % countries.length];
      const goal = goals[(i * 3) % goals.length];
      const bank = i % 5 === 0 ? 0 : 1;
      const hasTech = bank === 1 && i % 2 === 0;
      const sync_failed = hasTech && i % 4 === 0 ? 2 : 0;
      const duplicates = hasTech && i % 4 === 2 ? 1 : 0;
      const cat_corrected = hasTech ? (i % 3) : 0;
      const support_ticket = sync_failed > 0 || duplicates > 0 ? 1 : 0;
      const renewed = !hasTech || i % 3 === 0;
      const first_renewal = renewed ? "paid" : "cancelled";
      batch.push({
        user_id: `U${String(idx).padStart(4, "0")}`,
        signup_date: new Date().toISOString().slice(0, 10),
        country,
        onboarding_goal: goal,
        bank_connected: bank,
        initial_payment: "paid",
        initial_payment_date: new Date().toISOString().slice(0, 10),
        first_renewal,
        renewal_date: renewed ? new Date().toISOString().slice(0, 10) : null,
        cancel_date: renewed ? null : new Date().toISOString().slice(0, 10),
        cancel_reason: renewed ? null : techReasons[i % techReasons.length],
        transactions: 8 + ((i * 5) % 14),
        sync_failed,
        duplicates,
        cat_corrected,
        support_ticket,
        ai_opens: i % 3,
        is_sandbox: true,
      });
    }
    return batch;
  }

  function parseUploadedFile(text, filename, startIndex) {
    const lower = filename.toLowerCase();
    if (lower.endsWith(".json")) {
      const parsed = JSON.parse(text);
      const arr = Array.isArray(parsed) ? parsed : parsed.users || [parsed];
      return arr.map((row, idx) => normalizeUser(row, startIndex + idx + 1));
    }
    // Parse CSV
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) throw new Error("CSV файл має містити заголовок і щонайменше 1 рядок даних.");
    const headers = lines[0].split(",").map((h) => h.trim().replace(/^"|"$/g, ""));
    const users = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
      const obj = {};
      headers.forEach((h, idx) => {
        obj[h] = cols[idx];
      });
      users.push(normalizeUser(obj, startIndex + i));
    }
    return users;
  }

  function normalizeUser(raw, seqNum) {
    const initial = raw.initial_payment || "paid";
    let renewal = raw.first_renewal || "paid";
    if (initial === "failed") renewal = "not_eligible";
    return {
      user_id: raw.user_id || `U${String(seqNum).padStart(4, "0")}`,
      signup_date: raw.signup_date || new Date().toISOString().slice(0, 10),
      country: (raw.country || "DE").toUpperCase(),
      onboarding_goal: raw.onboarding_goal || "budgeting",
      bank_connected: Number(raw.bank_connected ?? 1),
      initial_payment: initial,
      initial_payment_date: raw.initial_payment_date || new Date().toISOString().slice(0, 10),
      first_renewal: renewal,
      renewal_date: renewal === "paid" ? new Date().toISOString().slice(0, 10) : null,
      cancel_date: renewal === "cancelled" ? new Date().toISOString().slice(0, 10) : null,
      cancel_reason: renewal === "cancelled" ? raw.cancel_reason || "missing_transactions" : null,
      transactions: Math.max(0, Number(raw.transactions ?? 10)),
      sync_failed: Math.max(0, Number(raw.sync_failed ?? 0)),
      duplicates: Math.max(0, Number(raw.duplicates ?? 0)),
      cat_corrected: Math.max(0, Number(raw.cat_corrected ?? 0)),
      support_ticket: Math.max(0, Number(raw.support_ticket ?? 0)),
      ai_opens: Math.max(0, Number(raw.ai_opens ?? 1)),
      is_sandbox: true,
    };
  }

  function downloadCsvTemplate() {
    const csv = [
      "user_id,country,onboarding_goal,bank_connected,initial_payment,first_renewal,cancel_reason,transactions,sync_failed,duplicates,cat_corrected,support_ticket,ai_opens",
      "U0401,DE,budgeting,1,paid,cancelled,bank_connection_unreliable,14,2,1,0,1,0",
      "U0402,ES,saving,1,paid,paid,,19,0,0,0,0,2",
      "U0403,PL,expense_tracking,1,paid,cancelled,duplicate_expenses,11,0,2,3,1,1",
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "pocket-new-users-template.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return {
    PRESETS,
    readFormUser,
    applyPreset,
    generateSyntheticBatch,
    parseUploadedFile,
    downloadCsvTemplate,
  };
})();
