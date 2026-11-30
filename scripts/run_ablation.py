"""Run full ablation benchmark and memory scenario test."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from src.evaluation.ablation import run_ablation_experiment, run_memory_scenario_test

def main():
    print("=" * 60)
    print("Running 4-Condition Ablation Study (64 Generations)...")
    print("=" * 60)

    ab_res = run_ablation_experiment()
    print(f"Completed {ab_res['total_runs']} generation runs across Mailchimp & Stripe.")
    print(f"Saved full results table to -> {ab_res['csv_path']}")

    print("\n" + "=" * 60)
    print("Running Scripted Memory Adaptation Scenario Test...")
    print("=" * 60)

    mem_res = run_memory_scenario_test()
    print(f"Scenario: {mem_res['scenario']}")
    print(f"Before Memory: \"{mem_res['before_memory']['output']}\" (Score: {mem_res['before_memory']['composite_score']})")
    print(f"User Feedback: {mem_res['before_memory']['feedback']}")
    print(f"After Memory:  \"{mem_res['after_memory']['output']}\" (Score: {mem_res['after_memory']['composite_score']})")
    print(f"Saved scenario proof to -> results/memory_test.json")

    print("\n[OK] Ablation and memory experiments finished successfully!")

if __name__ == "__main__":
    main()
