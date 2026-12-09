#!/usr/bin/env python3
"""
Reproducible zero-dependency extractor for Pocket (IT School 2027 Case Task).
Reads the Pocket Case Task `.xlsx` workbook and generates:
  - data/pocket-data.json
  - js/data-bundle.js
Verifies all audit checksums against the workbook.
"""

import json
import os
import re
import zipfile
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta

XLSX_PATH = next((f for f in os.listdir(".") if f.endswith(".xlsx")), "pocket-case.xlsx")
NS = {
    "s": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
}


def excel_date_to_iso(serial):
    if serial is None or serial == "":
        return None
    if isinstance(serial, str):
        return serial
    try:
        base = datetime(1899, 12, 30)
        return (base + timedelta(days=int(float(serial)))).strftime("%Y-%m-%d")
    except Exception:
        return str(serial)


def parse_sheet(z, target, shared_strings):
    root = ET.fromstring(z.read(target))
    rows = {}
    for row in root.findall(".//s:sheetData/s:row", NS):
        rnum = int(row.attrib["r"])
        rdict = {}
        for c in row.findall("s:c", NS):
            ref = c.attrib["r"]
            m = re.match(r"([A-Z]+)(\d+)", ref)
            col = m.group(1)
            t = c.attrib.get("t", "")
            v = c.find("s:v", NS)
            is_el = c.find("s:is", NS)
            val = None
            if t == "s" and v is not None:
                val = shared_strings[int(v.text)]
            elif t == "inlineStr" and is_el is not None:
                val = "".join(is_el.itertext())
            elif t == "str" and v is not None:
                val = v.text
            elif t == "b" and v is not None:
                val = v.text == "1"
            elif v is not None and v.text is not None:
                try:
                    fval = float(v.text)
                    val = int(fval) if fval.is_integer() else round(fval, 6)
                except Exception:
                    val = v.text
            if val is not None and val != "":
                rdict[col] = val
        if rdict:
            rows[rnum] = rdict
    return rows


def main():
    with zipfile.ZipFile(XLSX_PATH) as z:
        ss = []
        if "xl/sharedStrings.xml" in z.namelist():
            ss_root = ET.fromstring(z.read("xl/sharedStrings.xml"))
            for si in ss_root.findall("s:si", NS):
                ss.append("".join(si.itertext()))

        wb_root = ET.fromstring(z.read("xl/workbook.xml"))
        rels_root = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
        rel_map = {r.attrib["Id"]: r.attrib["Target"] for r in rels_root}

        sheets = {}
        for s in wb_root.findall(".//s:sheet", NS):
            name = s.attrib["name"]
            rid = s.attrib["{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"]
            target = "xl/" + rel_map[rid].lstrip("/")
            sheets[name] = parse_sheet(z, target, ss)

    # 1. Extract Data #1.a (400 users)
    users_raw = sheets["Data #1.a"]
    ret_sheet = sheets["Retention Analysis"]

    # Map user metrics from Retention Analysis P4:X403
    user_metrics = {}
    for r in range(4, 405):
        row = ret_sheet.get(r, {})
        uid = row.get("P")
        if uid and str(uid).startswith("U"):
            user_metrics[uid] = {
                "ai_opens": int(row.get("S", 0)),
                "transactions": int(row.get("T", 0)),
                "sync_failed": int(row.get("U", 0)),
                "duplicates": int(row.get("V", 0)),
                "cat_corrected": int(row.get("W", 0)),
                "support_ticket": int(row.get("X", 0)),
            }

    users = []
    for r in sorted(users_raw.keys()):
        if r == 1:
            continue
        row = users_raw[r]
        uid = row.get("A")
        if not uid:
            continue
        m = user_metrics.get(uid, {
            "ai_opens": 0, "transactions": 0, "sync_failed": 0,
            "duplicates": 0, "cat_corrected": 0, "support_ticket": 0
        })
        users.append({
            "user_id": uid,
            "signup_date": excel_date_to_iso(row.get("B")),
            "country": row.get("C", ""),
            "onboarding_goal": row.get("D", ""),
            "bank_connected": int(row.get("E", 0)),
            "initial_payment": row.get("F", ""),
            "initial_payment_date": excel_date_to_iso(row.get("G")),
            "first_renewal": row.get("H", ""),
            "renewal_date": excel_date_to_iso(row.get("I")),
            "cancel_date": excel_date_to_iso(row.get("J")),
            "cancel_reason": row.get("K", "") or None,
            **m,
        })

    # 2. Extract event summary & sample events for the 10 test cases from Data #1.b
    events_raw = sheets["Data #1.b"]
    total_events = len(events_raw) - 1
    event_type_counts = {}
    severity_counts = {"high": 0, "medium": 0}
    delayed_imports = 0
    max_delay = 0

    # Test cases from AI Prototype B23:I32
    ai_proto = sheets["AI Prototype"]
    test_cases = []
    test_case_ids = set()
    for r in range(23, 33):
        row = ai_proto.get(r, {})
        uid = row.get("B")
        if uid:
            test_case_ids.add(uid)
            u_obj = next((u for u in users if u["user_id"] == uid), {})
            test_cases.append({
                "user_id": uid,
                "scenario": row.get("C", ""),
                "first_renewal": row.get("D", ""),
                "transactions": int(row.get("E", 0)),
                "sync_failed": int(row.get("F", 0)),
                "duplicates": int(row.get("G", 0)),
                "cat_corrected": int(row.get("H", 0)),
                "support_ticket": int(row.get("I", 0)),
                "country": u_obj.get("country", ""),
                "onboarding_goal": u_obj.get("onboarding_goal", ""),
                "bank_connected": u_obj.get("bank_connected", 1),
                "ai_opens": u_obj.get("ai_opens", 0),
                "cancel_reason": u_obj.get("cancel_reason"),
                "sample_events": [],
            })

    tc_events = {uid: [] for uid in test_case_ids}
    for r in sorted(events_raw.keys()):
        if r == 1:
            continue
        row = events_raw[r]
        et = row.get("D", "unknown")
        event_type_counts[et] = event_type_counts.get(et, 0) + 1
        sev = row.get("K")
        if sev in severity_counts:
            severity_counts[sev] += 1
        ed = row.get("C")
        imp = row.get("L")
        if isinstance(ed, (int, float)) and isinstance(imp, (int, float)):
            diff = int(imp) - int(ed)
            if diff > 1:
                delayed_imports += 1
            if diff > max_delay:
                max_delay = diff

        uid = row.get("B")
        if uid in tc_events and et in ("sync_failed", "duplicate_transaction", "category_corrected", "support_ticket", "transaction"):
            if len(tc_events[uid]) < 10 or et != "transaction":
                tc_events[uid].append({
                    "event_id": row.get("A"),
                    "date": excel_date_to_iso(ed),
                    "type": et,
                    "amount_usd": row.get("E"),
                    "merchant": row.get("F"),
                    "category": row.get("G"),
                    "corrected_category": row.get("H"),
                    "note": row.get("I"),
                    "severity": sev,
                })

    for tc in test_cases:
        evs = tc_events.get(tc["user_id"], [])
        # Prioritize anomaly events first, then up to 4 transactions
        anomalies = [e for e in evs if e["type"] != "transaction"][:6]
        txns = [e for e in evs if e["type"] == "transaction"][:3]
        tc["sample_events"] = anomalies + txns

    # 3. Extract AI Insights summary from Data #1.c
    insights_raw = sheets["Data #1.c"]
    total_insights = len(insights_raw) - 1
    feedback_counts = {"thumbs_up": 0, "thumbs_down": 0, "none": 0}
    insight_type_counts = {}
    zero_amount_insights = 0
    for r in sorted(insights_raw.keys()):
        if r == 1:
            continue
        row = insights_raw[r]
        fb = row.get("J") or "none"
        feedback_counts[fb] = feedback_counts.get(fb, 0) + 1
        it = row.get("E", "unknown")
        insight_type_counts[it] = insight_type_counts.get(it, 0) + 1
        if row.get("H") == 0:
            zero_amount_insights += 1

    # 4. Funnel data from Retention Analysis B52:F57
    funnel = []
    for r in range(52, 58):
        row = ret_sheet.get(r, {})
        funnel.append({
            "stage": row.get("B", ""),
            "users": int(row.get("C", 0)),
            "delta": int(row.get("D", 0)),
            "rate": float(row.get("E", 0)),
            "note": row.get("F", ""),
        })

    # 5. Pricing Simplex Models from Unit Economics B50:G55
    ue = sheets["Unit Economics"]
    pricing_models = []
    for r in range(50, 56):
        row = ue.get(r, {})
        pricing_models.append({
            "name": row.get("B", ""),
            "arpu": float(row.get("C", 0)),
            "users": int(row.get("D", 0)),
            "margin_per_user": float(row.get("E", 0)),
            "monthly_profit": float(row.get("F", 0)),
            "status": row.get("G", ""),
        })

    # Verify checksums
    paid_users = [u for u in users if u["initial_payment"] == "paid"]
    renewed_users = [u for u in paid_users if u["first_renewal"] == "paid"]
    cancelled_users = [u for u in paid_users if u["first_renewal"] == "cancelled"]

    assert len(users) == 400, f"Expected 400 users, got {len(users)}"
    assert len(paid_users) == 355, f"Expected 355 paid users, got {len(paid_users)}"
    assert len(renewed_users) == 252, f"Expected 252 renewed users, got {len(renewed_users)}"
    assert len(cancelled_users) == 82, f"Expected 82 cancelled users, got {len(cancelled_users)}"
    assert total_events == 5633, f"Expected 5633 events, got {total_events}"
    assert total_insights == 342, f"Expected 342 insights, got {total_insights}"

    payload = {
        "meta": {
            "project": "Pocket — Retention Analytics & AI Data Guardian",
            "case_task": "IT School 2027 Case Task",
            "checksums": {
                "total_users": len(users),
                "paid_users": len(paid_users),
                "renewed_users": len(renewed_users),
                "cancelled_users": len(cancelled_users),
                "total_events": total_events,
                "total_insights": total_insights,
                "delayed_imports": delayed_imports,
                "max_delay_days": max_delay,
            },
        },
        "audit": {
            "event_types": event_type_counts,
            "severity": severity_counts,
            "insights_feedback": feedback_counts,
            "insights_types": insight_type_counts,
            "zero_amount_insights": zero_amount_insights,
        },
        "funnel": funnel,
        "unit_economics": {
            "gross_price": 9.99,
            "platform_fee_pct": 0.15,
            "other_var_cost": 0.90,
            "paid_base": 5223,
            "current_ai_cost": 0.06,
            "ai_budget_limit_pct": 0.10,
            "additional_ltv_months": 4,
            "models": {
                "lite": {"name": "Lite", "input_per_1m": 0.35, "output_per_1m": 1.50},
                "pro": {"name": "Pro", "input_per_1m": 3.00, "output_per_1m": 15.00},
            },
            "guardian_tokens": {"input": 1500, "output": 300, "default_calls": 4},
            "coach_tokens": {"input": 12000, "output": 600, "default_calls": 30},
            "pricing_models": pricing_models,
        },
        "test_cases": test_cases,
        "users": users,
    }

    os.makedirs("data", exist_ok=True)
    os.makedirs("js", exist_ok=True)

    with open("data/pocket-data.json", "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)

    with open("js/data-bundle.js", "w", encoding="utf-8") as f:
        f.write("// Auto-generated from Pocket Case Task workbook\n")
        f.write("window.POCKET_DATA = ")
        json.dump(payload, f, ensure_ascii=False)
        f.write(";\n")

    print("SUCCESS: Extracted & verified all checksums!")
    print(json.dumps(payload["meta"]["checksums"], indent=2))


if __name__ == "__main__":
    main()
