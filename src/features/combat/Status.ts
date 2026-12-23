import type { StatusEffect } from "../../lib/types";

export function addStatus(list: StatusEffect[], id: string, duration: number, potency: number): void {
  const existing = list.find((s) => s.id === id);
  if (existing) {
    existing.remaining = Math.max(existing.remaining, duration);
    existing.potency = Math.max(existing.potency, potency);
    return;
  }
  list.push({ id, remaining: duration, potency, tick: 0 });
}

export function hasStatus(list: StatusEffect[], id: string): boolean {
  return list.some((s) => s.id === id && s.remaining > 0);
}

export function statusPotency(list: StatusEffect[], id: string): number {
  return list.find((s) => s.id === id)?.potency ?? 0;
}

export function tickStatuses(
  list: StatusEffect[],
  dt: number,
  onDot: (id: string, amount: number) => void,
): void {
  for (let i = list.length - 1; i >= 0; i--) {
    const s = list[i]!;
    s.remaining -= dt;
    s.tick += dt;
    if ((s.id === "burn" || s.id === "bleed") && s.tick >= 0.5) {
      s.tick = 0;
      onDot(s.id, s.potency);
    }
    if (s.remaining <= 0) list.splice(i, 1);
  }
}

export function moveScale(list: StatusEffect[]): number {
  if (hasStatus(list, "slow")) return 0.55;
  if (hasStatus(list, "chill")) return 0.75;
  return 1;
}
