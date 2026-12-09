# Pocket — Retention Analytics & AI Data Guardian Dashboard

Інтерактивний веб-дешборд для кейсового завдання **IT School 2027 Case Task (Pocket)**, побудований напряму на реальних даних із робочої книги робочої книги кейсу Pocket (`*.xlsx`).

## Контрольні суми та валідація даних
Усі показники автоматично екстраговані скриптом `scripts/extract_data.py` та проходять перевірку контрольних сум:
- **Усього користувачів (`Data #1.a`):** `400`
- **Платних користувачів (`initial_payment = paid`):** `355` (`88.8%`)
- **Успішний First Renewal:** `252` (`71.0%` від платних)
- **Скасування (`cancelled`):** `82` (`34.1%` спричинені технічними збоями vs `19.5%` ціна)
- **Усього подій (`Data #1.b`):** `5 633`
- **Згенеровано AI Insights (`Data #1.c`):** `342` (`11.1%` `thumbs_down`)

## Функціональні модулі
1. **Executive Summary & Funnel** — KPI-картки, інтерактивна воронка втрат (`400 → 355 → 252`), структура причин скасування та план A/B-тесту `50/50`.
2. **Retention & Tech Explorer** — порівняння утримання за техфакторами (`85.3%` без проблем vs `46.9%` при дублікатах, `50.0%` при `sync_failed`), спростування гіпотези `AI Insights` (перемикач `Усі` vs `>=10 транзакцій` із накладеною лінією `sync_failed`) та живі крос-фільтри за країною (`DE`, `PL`, `UK`, `ES`), ціллю онбордингу та способом імпорту.
3. **Unit Economics Simulator** — інтерактивні слайдери викликів/міс, моделі LLM (`Lite` vs `Pro`), приросту renewal і ціни підписки, живий індикатор ліміту AI-бюджету (`<=10%` Net Revenue) та симплекс-оптимізація тарифів (Гібридна модель `Basic $8.99 + Plus $14.99` = `$45 468/міс`).
4. **AI Data Guardian Interactive Demo** — симулятор пайплайну `Input → Pre-check (>=90%) → AI Output` на `10` реальних тест-кейсах із датасету з інтерактивними guardrails (`Підтвердити в 1 клік` / `Відмінити`) та журналом подій `Data #1.b`.
5. **New User Sandbox (HR / Tech Verification)** — живий конструктор нових користувачів, прогнозування **Churn Risk Score**, пакетний імпорт `CSV / JSON`, генератор `+10` синтетичних юзерів і миттєвий перерахунок усіх метрик дешборду в реальному часі.

## Доступність (WCAG 2.1 AA) та інженерні рішення
- Повна навігація з клавіатури (`Tab`, `ArrowLeft`/`ArrowRight`, `Home`/`End` для вкладок, фокус на кожному стовпці SVG-діаграм із тултіпами).
- Підтримка темної та світлої тем, `aria-live` оголошення динамічних змін і `@media (prefers-reduced-motion: reduce)`.
- Нульові зовнішні build-залежності: працює миттєво локально (`index.html`) і деплоїться на **GitHub Pages** через `.github/workflows/pages.yml`.

## Швидкий запуск і деплой на GitHub Pages
```bash
# 1. (Опціонально) Повторно згенерувати дані з Excel-файлу
python3 scripts/extract_data.py

# 2. Локальний перегляд
python3 -m http.server 8080
# Відкрийте http://localhost:8080 у браузері (або відкрийте index.html напряму)
```

### Публікація на GitHub Pages
```bash
git init
git add .
git commit -m "feat: interactive Pocket retention & AI Data Guardian dashboard"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```
Після пушу відкрийте **Settings → Pages → Source: GitHub Actions** — workflow автоматично опублікує сайт.
