import type { EquipSlot, ItemStack, SaveBlob } from "../../lib/types";
import { uid } from "../../lib/math/rng";
import { itemDef } from "./catalog";

export const BAG_SIZE = 24;
export const EQUIP_SLOTS: EquipSlot[] = [
  "weapon",
  "offhand",
  "head",
  "chest",
  "hands",
  "feet",
  "ring",
  "amulet",
];

export class Inventory {
  bag: ItemStack[] = [];
  equipment: Partial<Record<EquipSlot, ItemStack>> = {};
  gold = 40;

  add(defId: string, qty = 1): boolean {
    const def = itemDef(defId);
    let left = qty;
    if (def.stack > 1) {
      for (const stack of this.bag) {
        if (stack.defId !== defId) continue;
        const room = def.stack - stack.qty;
        const take = Math.min(room, left);
        stack.qty += take;
        left -= take;
        if (left <= 0) return true;
      }
    }
    while (left > 0) {
      if (this.bag.length >= BAG_SIZE) return false;
      const put = Math.min(def.stack, left);
      this.bag.push({ uid: uid("itm"), defId, qty: put });
      left -= put;
    }
    return true;
  }

  count(defId: string): number {
    return this.bag.filter((s) => s.defId === defId).reduce((n, s) => n + s.qty, 0);
  }

  remove(defId: string, qty = 1): boolean {
    if (this.count(defId) < qty) return false;
    let left = qty;
    for (let i = this.bag.length - 1; i >= 0 && left > 0; i--) {
      const stack = this.bag[i]!;
      if (stack.defId !== defId) continue;
      const take = Math.min(stack.qty, left);
      stack.qty -= take;
      left -= take;
      if (stack.qty <= 0) this.bag.splice(i, 1);
    }
    return true;
  }

  equipFromBag(index: number): string | null {
    const stack = this.bag[index];
    if (!stack) return "Nothing in that slot.";
    const def = itemDef(stack.defId);
    if (def.kind !== "equipment" || !def.slot) return "That cannot be worn.";
    const slot = def.slot;
    const previous = this.equipment[slot];
    this.bag.splice(index, 1);
    this.equipment[slot] = { ...stack, qty: 1 };
    if (previous && !this.add(previous.defId, previous.qty)) {
      this.equipment[slot] = previous;
      this.bag.splice(index, 0, stack);
      return "Bag is full.";
    }
    return null;
  }

  unequip(slot: EquipSlot): string | null {
    const worn = this.equipment[slot];
    if (!worn) return "Nothing equipped.";
    if (!this.add(worn.defId, worn.qty)) return "Bag is full.";
    delete this.equipment[slot];
    return null;
  }

  useConsumable(index: number): { heal: number; mana: number; stamina: number } | string {
    const stack = this.bag[index];
    if (!stack) return "Nothing in that slot.";
    const def = itemDef(stack.defId);
    if (def.kind !== "consumable") return "That cannot be used.";
    stack.qty -= 1;
    if (stack.qty <= 0) this.bag.splice(index, 1);
    return { heal: def.heal ?? 0, mana: def.mana ?? 0, stamina: def.stamina ?? 0 };
  }

  sell(index: number): number | string {
    const stack = this.bag[index];
    if (!stack) return "Nothing in that slot.";
    const def = itemDef(stack.defId);
    if (def.kind === "quest") return "The smith will not buy that.";
    const value = Math.max(1, Math.floor(def.value * 0.45)) * stack.qty;
    this.bag.splice(index, 1);
    this.gold += value;
    return value;
  }

  buy(defId: string): string | null {
    const def = itemDef(defId);
    if (this.gold < def.value) return "Not enough gold.";
    if (!this.add(defId, 1)) return "Bag is full.";
    this.gold -= def.value;
    return null;
  }

  toSave(): Pick<SaveBlob, "bag" | "equipment" | "gold"> {
    return { bag: this.bag, equipment: this.equipment, gold: this.gold };
  }

  fromSave(blob: SaveBlob): void {
    this.bag = blob.bag.map((s) => ({ ...s }));
    this.equipment = { ...blob.equipment };
    this.gold = blob.gold;
  }
}
