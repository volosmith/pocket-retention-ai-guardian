/**
 * Pocket Analytics — Interactive Glossary Popover (Hover + Keyboard Focus Accessible)
 * Explains every product, statistical, and unit-economics term clearly in Ukrainian.
 */

window.PocketGlossary = (() => {
  const TERMS = {
    first_renewal: {
      title: "First Renewal Rate (Перше продовження)",
      desc: "Частка платних користувачів (після тріалу), які успішно оплатили другий місяць підписки через 30 днів.",
      formula: "252 paid / 355 initial paid = 71.0%",
    },
    tech_churn: {
      title: "Частка технічних скасувань",
      desc: "Відсоток скасувань через 5 технічних причин: missing_transactions, wrong_spending_categories, duplicate_expenses, bank_connection_unreliable, incorrect_balance.",
      formula: "28 техскасувань / 82 усіх скасувань = 34.1%",
    },
    confounding: {
      title: "Змішування факторів (Confounding)",
      desc: "Статистична пастка: видимий зв'язок між AI Insights і утриманням (+10.6 п.п.) частково створюється третім фактором — збоями синхронізації (sync_failed), які частіше трапляються в групі без AI.",
      formula: "На чистих: +10.0 п.п. · На юзерах зі збоями: лише +3.0 п.п.",
    },
    survivorship: {
      title: "Survivorship / Reverse Causality Bias",
      desc: "Зворотна причинність: користувачі, які скасовують підписку рано (у середньому на 18-й день, 29/82 — до 14-го дня), просто мають менше часу та мотивації відкривати AI Insights (47.4% відкриттів стаються після 14-го дня).",
      formula: "Залишився довше → відкрив більше AI (а не навпаки)",
    },
    sync_failed: {
      title: "sync_failed (Збій синхронізації банку)",
      desc: "Системна подія: транзакції з підключеного банку не надходять 3+ дні. Через це баланс стає неповним, а AI Insights помиляються у 27% випадків.",
      formula: "First Renewal падає з 85.3% до 50.0% (-35.3 п.п.)",
    },
    net_revenue: {
      title: "Net Revenue (Чистий дохід після комісії)",
      desc: "Дохід Pocket з однієї підписки після вирахування 15% комісії App Store / Google Play. Саме від цієї суми рахується 10% ліміт AI-бюджету.",
      formula: "$9.99 × (1 - 0.15) = $8.4915 · Ліміт AI (10%) = $0.8492",
    },
    ltv_4m: {
      title: "Додатковий LTV (4 місяці)",
      desc: "Додаткова маржа, яку приносить користувач після успішного першого продовження (за умовою Task 2 він платить у середньому ще 4 місяці).",
      formula: "($8.4915 - $0.90 - $0.06) × 4 міс = $30.13",
    },
    breakeven: {
      title: "Break-Even Renewal Lift (Точка беззбитковості)",
      desc: "Мінімальний приріст First Renewal Rate (у відсоткових пунктах), необхідний для того, щоб додатковий LTV за 4 місяці повністю окупив витрати на AI-фічу.",
      formula: "Вартість AI / LTV 4 міс = $0.0039 / $30.13 = +0.013 п.п.",
    },
    guardrails: {
      title: "Guardrails (Запобіжники експерименту)",
      desc: "Обмежувальні метрики, які не можна погіршити під час A/B-тесту: жодних автовидалень транзакцій, поріг впевненості >=90%, кнопка миттєвого відкату «Відмінити», хибні спрацювання <2% та AI-бюджет <=10%.",
      formula: "Безпека балансу > швидкість автоматизації",
    },
    precheck: {
      title: "Pre-check Gate (Confidence >=90%)",
      desc: "Фільтр якості даних перед викликом AI Insights. Якщо виявлено sync_failed або дублікат — система блокує сліпу генерацію поради (щоб уникнути 27% помилок) і запускає AI Data Guardian.",
      formula: "ML Offline Eval: 27% помилок на битих даних → 4% на чистих",
    },
    ml_eval: {
      title: "Офлайн-оцінка ML-команди (Task 2)",
      desc: "Тест на 400 інсайтах показав: на неповних даних Lite помиляється у 27% сум, а Pro (у 9× дорожча) — все одно у 25%! Отже, проблема не в розмірі LLM, а в якості вхідних даних.",
      formula: "Lite: 4% / 27% · Pro: 2% / 25% (повні / неповні дані)",
    },
    simplex: {
      title: "Симплекс-оптимізація (Гіпотетичний sandbox)",
      desc: "Додатковий What-If сценарій ціноутворення поверх базової моделі. Еластичності попиту (-4% / +12%) є припущеннями, а не фактами з Data #1.a — перед впровадженням потрібен окремий ціновий A/B-тест.",
      formula: "Опціональний аналіз · Потребує валідації A/B",
    },
    churn_risk: {
      title: "Churn Risk Score (Скоринг відтоку)",
      desc: "Прозора евристична оцінка ймовірності не-продовження підписки, калібрована за реальними падіннями First Renewal у датасеті Pocket (база 14.7% для чистих профілів + штрафи за дублікати, sync_failed, DE, budgeting).",
      formula: "Predicted Renewal = 100% - Churn Risk Score",
    },
  };

  let popEl = null;

  function ensurePopover() {
    if (!popEl) {
      popEl = document.createElement("div");
      popEl.id = "glossary-popover";
      popEl.className = "glossary-popover";
      popEl.setAttribute("role", "tooltip");
      document.body.appendChild(popEl);
    }
    return popEl;
  }

  function show(target, key) {
    const item = TERMS[key];
    if (!item) return;
    const pop = ensurePopover();
    pop.innerHTML = `
      <div class="glossary-title">${item.title}</div>
      <div>${item.desc}</div>
      ${item.formula ? `<div class="glossary-formula">${item.formula}</div>` : ""}
    `;
    const rect = target.getBoundingClientRect();
    const x = Math.max(12, Math.min(rect.left, window.innerWidth - 344));
    const above = rect.top > 160;
    const y = above ? rect.top - 10 : rect.bottom + 10;
    pop.style.left = `${x}px`;
    pop.style.top = above ? `${Math.max(12, rect.top - 125)}px` : `${Math.min(y, window.innerHeight - 150)}px`;
    pop.classList.add("visible");
  }

  function hide() {
    if (popEl) popEl.classList.remove("visible");
  }

  function init() {
    document.addEventListener("mouseover", (e) => {
      const tip = e.target.closest(".term-tip");
      if (tip) show(tip, tip.dataset.term);
    });
    document.addEventListener("mouseout", (e) => {
      if (e.target.closest(".term-tip")) hide();
    });
    document.addEventListener("focusin", (e) => {
      const tip = e.target.closest(".term-tip");
      if (tip) show(tip, tip.dataset.term);
    });
    document.addEventListener("focusout", (e) => {
      if (e.target.closest(".term-tip")) hide();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") hide();
    });
  }

  return { init, TERMS };
})();
