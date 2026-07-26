"""
Synthetic Data Generator for GradeGuard AI
Generates 500 realistic grade change events with:
- Successful transitions (stabilize in 15 min)
- Failed transitions (off-spec, operator intervenes)
- Near-miss transitions (recovered after recommendation)

Each event has 60 timesteps (1 per minute) across 4 phases:
pre_change → transition → stabilization → steady_state
"""

import numpy as np
import pandas as pd
import json
import sqlite3
import os
import random
from datetime import datetime, timedelta
from recipes import RECIPES, GRADE_PAIRS, PROCESS_VARS

random.seed(42)
np.random.seed(42)

OPERATOR_ACTIONS = {
    "reduce_stock_flow": {"stock_flow": -0.08},
    "increase_stock_flow": {"stock_flow": +0.06},
    "reduce_steam_pressure": {"steam_pressure": -0.10},
    "increase_steam_pressure": {"steam_pressure": +0.08},
    "reduce_machine_speed": {"machine_speed": -0.05},
    "increase_machine_speed": {"machine_speed": +0.04},
    "reduce_filler_flow": {"filler_flow": -0.07},
    "increase_filler_flow": {"filler_flow": +0.06},
}

ACTION_LIST = list(OPERATOR_ACTIONS.keys())


def generate_grade_change_event(grade_from, grade_to, outcome, event_id, base_date):
    """
    Simulate one grade change event with full timestep data.
    
    outcome: 'success', 'failure', 'near_miss'
    Returns: list of row dicts + summary metadata
    """
    r_from = RECIPES[grade_from]
    r_to = RECIPES[grade_to]
    
    n_steps = 60
    rows = []
    
    bw_actual = r_from["basis_weight"]
    bw_target = r_to["basis_weight"]
    bw_setpoint = r_to["basis_weight"]
    
    # Operator action timing (when they intervene)
    operator_action = None
    operator_action_time = None
    stabilization_time = None
    
    if outcome == "success":
        stabilization_time = random.randint(12, 20)
    elif outcome == "near_miss":
        stabilization_time = random.randint(20, 35)
        operator_action = random.choice(ACTION_LIST)
        operator_action_time = random.randint(15, 22)
    else:  # failure
        stabilization_time = random.randint(38, 55)
        operator_action = random.choice(ACTION_LIST)
        operator_action_time = random.randint(25, 35)

    # Build per-timestep simulation
    current_vars = {v: r_from[v] for v in PROCESS_VARS}
    noise_seed = {v: np.random.normal(0, 0.3) for v in PROCESS_VARS}

    for t in range(n_steps):
        phase = (
            "pre_change" if t < 5 else
            "transition" if t < 25 else
            "stabilization" if t < 45 else
            "steady_state"
        )

        # Ramp alpha — how far along the transition we are
        alpha = min(1.0, max(0.0, (t - 5) / 22.0)) if t >= 5 else 0.0

        # Process variable simulation with noise and ramp
        for v in PROCESS_VARS:
            target_val = r_to[v]
            from_val = r_from[v]
            noise = np.random.normal(0, abs(target_val) * 0.008)
            current_vars[v] = from_val * (1 - alpha) + target_val * alpha + noise

        # Apply operator action effect if triggered
        if operator_action and operator_action_time and t >= operator_action_time:
            action_effects = OPERATOR_ACTIONS[operator_action]
            for var, delta_pct in action_effects.items():
                if var in current_vars:
                    current_vars[var] *= (1 + delta_pct)

        # Basis weight follows stock flow + steam pressure with lag
        # KEY DISCOVERY: 3-minute lag between stock flow and basis weight
        lag = 3
        effective_alpha = min(1.0, max(0.0, alpha - lag / n_steps))
        bw_base = (
            r_from["basis_weight"] * (1 - effective_alpha) +
            r_to["basis_weight"] * effective_alpha
        )

        # Add failure spikes
        bw_noise = np.random.normal(0, 0.4)
        if outcome == "failure" and 15 <= t <= 32:
            bw_actual = bw_base + np.random.normal(3.8, 1.2) + bw_noise
        elif outcome == "near_miss" and 12 <= t <= 25:
            spike = max(0, np.random.normal(2.5, 0.8))
            # Recovery after operator action
            if operator_action_time and t >= operator_action_time:
                spike = max(0, spike * max(0, 1 - (t - operator_action_time) / 10.0))
            bw_actual = bw_base + spike + bw_noise
        else:
            bw_actual = bw_base + bw_noise

        # Clamp to physical range
        bw_actual = max(30.0, min(200.0, bw_actual))

        deviation_pct = abs((bw_actual - bw_target) / bw_target * 100)
        is_off_spec = deviation_pct > 2.5

        # Check recipe limit violations
        violations = {}
        for v in PROCESS_VARS:
            lo, hi = r_to["limits"][v]
            if current_vars[v] < lo:
                violations[v] = f"BELOW_MIN ({lo:.1f})"
            elif current_vars[v] > hi:
                violations[v] = f"ABOVE_MAX ({hi:.1f})"

        row = {
            "event_id": event_id,
            "grade_from": grade_from,
            "grade_to": grade_to,
            "outcome": outcome,
            "timestamp_step": t,
            "phase": phase,
            "basis_weight_actual": round(bw_actual, 3),
            "basis_weight_setpoint": bw_setpoint,
            "deviation_pct": round(deviation_pct, 4),
            "is_off_spec": int(is_off_spec),
            "stock_flow": round(current_vars["stock_flow"], 2),
            "filler_flow": round(current_vars["filler_flow"], 2),
            "steam_pressure": round(current_vars["steam_pressure"], 3),
            "machine_speed": round(current_vars["machine_speed"], 1),
            "moisture": round(current_vars["moisture"], 3),
            "ash": round(current_vars["ash"], 3),
            "caliper": round(current_vars["caliper"], 2),
            "operator_action": operator_action if (operator_action_time and t == operator_action_time) else None,
            "recipe_violations": json.dumps(violations) if violations else None,
            "stabilization_time": stabilization_time,
            "event_date": (base_date + timedelta(minutes=t)).strftime("%Y-%m-%d %H:%M:%S")
        }
        rows.append(row)

    # Event summary for RAG / metadata
    summary = {
        "event_id": event_id,
        "grade_from": grade_from,
        "grade_to": grade_to,
        "outcome": outcome,
        "operator_action": operator_action,
        "operator_action_time": operator_action_time,
        "stabilization_time": stabilization_time,
        "max_deviation": round(max(r["deviation_pct"] for r in rows), 4),
        "off_spec_duration": sum(r["is_off_spec"] for r in rows),
        "date": base_date.strftime("%Y-%m-%d"),
        "bw_from": r_from["basis_weight"],
        "bw_to": r_to["basis_weight"],
    }

    return rows, summary


def generate_all_events(n_total=500):
    """Generate 500 events with realistic outcome distribution."""
    all_rows = []
    all_summaries = []

    outcomes = (
        ["success"] * 250 +     # 50% success
        ["near_miss"] * 150 +   # 30% near-miss
        ["failure"] * 100       # 20% failure
    )
    random.shuffle(outcomes)

    base_date = datetime(2023, 1, 1, 6, 0, 0)

    for i, outcome in enumerate(outcomes):
        grade_from, grade_to = random.choice(GRADE_PAIRS)
        event_id = f"GC_{i+1:04d}"
        event_date = base_date + timedelta(hours=i * 4)

        rows, summary = generate_grade_change_event(
            grade_from, grade_to, outcome, event_id, event_date
        )
        all_rows.extend(rows)
        all_summaries.append(summary)

        if (i + 1) % 100 == 0:
            print(f"  Generated {i+1}/{n_total} events...")

    return all_rows, all_summaries


def save_to_db(rows, summaries, db_path="gradeguard.db"):
    """Save all data to SQLite database."""
    conn = sqlite3.connect(db_path)
    cur = conn.cursor()

    # Events timeseries table
    cur.execute("DROP TABLE IF EXISTS events")
    cur.execute("""
        CREATE TABLE events (
            event_id TEXT,
            grade_from TEXT,
            grade_to TEXT,
            outcome TEXT,
            timestamp_step INTEGER,
            phase TEXT,
            basis_weight_actual REAL,
            basis_weight_setpoint REAL,
            deviation_pct REAL,
            is_off_spec INTEGER,
            stock_flow REAL,
            filler_flow REAL,
            steam_pressure REAL,
            machine_speed REAL,
            moisture REAL,
            ash REAL,
            caliper REAL,
            operator_action TEXT,
            recipe_violations TEXT,
            stabilization_time INTEGER,
            event_date TEXT
        )
    """)

    cur.executemany("INSERT INTO events VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        [(r["event_id"], r["grade_from"], r["grade_to"], r["outcome"],
          r["timestamp_step"], r["phase"],
          r["basis_weight_actual"], r["basis_weight_setpoint"],
          r["deviation_pct"], r["is_off_spec"],
          r["stock_flow"], r["filler_flow"], r["steam_pressure"],
          r["machine_speed"], r["moisture"], r["ash"], r["caliper"],
          r["operator_action"], r["recipe_violations"],
          r["stabilization_time"], r["event_date"]) for r in rows])

    # Event summaries table (for RAG)
    cur.execute("DROP TABLE IF EXISTS event_summaries")
    cur.execute("""
        CREATE TABLE event_summaries (
            event_id TEXT PRIMARY KEY,
            grade_from TEXT,
            grade_to TEXT,
            outcome TEXT,
            operator_action TEXT,
            operator_action_time INTEGER,
            stabilization_time INTEGER,
            max_deviation REAL,
            off_spec_duration INTEGER,
            date TEXT,
            bw_from REAL,
            bw_to REAL
        )
    """)
    cur.executemany("INSERT INTO event_summaries VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
        [(s["event_id"], s["grade_from"], s["grade_to"], s["outcome"],
          s["operator_action"], s["operator_action_time"],
          s["stabilization_time"], s["max_deviation"],
          s["off_spec_duration"], s["date"],
          s["bw_from"], s["bw_to"]) for s in summaries])

    # Operator feedback table (for accept/reject logging)
    cur.execute("DROP TABLE IF EXISTS operator_feedback")
    cur.execute("""
        CREATE TABLE operator_feedback (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            session_id TEXT,
            recommendation_id TEXT,
            action_recommended TEXT,
            accepted INTEGER,
            operator_id TEXT,
            timestamp TEXT,
            confidence_at_time REAL,
            actual_outcome TEXT
        )
    """)

    conn.commit()
    conn.close()
    print(f"  Database saved: {db_path}")


def export_csv(rows, summaries, out_dir="."):
    """Export CSV for training ML models."""
    df = pd.DataFrame(rows)
    df.to_csv(os.path.join(out_dir, "events_timeseries.csv"), index=False)
    
    df_sum = pd.DataFrame(summaries)
    df_sum.to_csv(os.path.join(out_dir, "event_summaries.csv"), index=False)
    print(f"  CSVs exported to {out_dir}")


if __name__ == "__main__":
    print("=== GradeGuard Data Generator ===")
    print("Generating 500 grade change events...")
    rows, summaries = generate_all_events(500)
    
    print(f"\nTotal rows: {len(rows):,}")
    print(f"Total events: {len(summaries)}")
    
    outcomes = {}
    for s in summaries:
        outcomes[s["outcome"]] = outcomes.get(s["outcome"], 0) + 1
    print(f"Outcomes: {outcomes}")
    
    db_path = os.path.join(os.path.dirname(__file__), "gradeguard.db")
    save_to_db(rows, summaries, db_path)
    
    csv_dir = os.path.dirname(__file__)
    export_csv(rows, summaries, csv_dir)
    
    print("\n✅ Data generation complete!")
