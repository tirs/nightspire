import type { Attributes, EquipSlot } from "../lib/types";
import type { Session } from "../features/game/Session";
import { itemDef, SHOP_STOCK } from "../features/inventory/catalog";
import { EQUIP_SLOTS } from "../features/inventory/Inventory";
import { SKILLS } from "../features/progression/skills";
import { QUESTS } from "../features/quests/catalog";
import { clearSave } from "../lib/save/SaveGame";

export class Overlay {
  private root: HTMLElement;
  private session: Session;
  private last = "";

  constructor(host: HTMLElement, session: Session) {
    this.session = session;
    this.root = document.createElement("div");
    this.root.className = "overlay";
    host.appendChild(this.root);
    this.root.addEventListener("click", this.onClick);
  }

  render(): void {
    const kind = this.session.overlay;
    this.root.classList.toggle("open", kind !== "none");
    if (kind === "none") {
      this.root.innerHTML = "";
      this.last = "";
      return;
    }
    const html = this.panel(kind);
    if (html === this.last) return;
    this.last = html;
    this.root.innerHTML = html;
  }

  dispose(): void {
    this.root.removeEventListener("click", this.onClick);
    this.root.remove();
  }

  private panel(kind: Session["overlay"]): string {
    switch (kind) {
      case "inventory":
        return this.inventory();
      case "character":
        return this.character();
      case "pause":
        return this.pause();
      case "shop":
        return this.shop();
      case "quests":
        return this.quests();
      case "skills":
        return this.skills();
      case "death":
        return this.death();
      case "dialogue":
        return this.dialogue();
      case "none":
        return "";
      default: {
        const _never: never = kind;
        return _never;
      }
    }
  }

  private inventory(): string {
    const inv = this.session.player.inventory;
    const slots = EQUIP_SLOTS.map((slot) => {
      const worn = inv.equipment[slot];
      const label = worn ? itemDef(worn.defId).name : "Empty";
      return `<button class="slot ${worn ? "" : "empty"}" data-unequip="${slot}">${slot}: ${label}</button>`;
    }).join("");
    const bag = Array.from({ length: 24 }, (_, i) => {
      const stack = inv.bag[i];
      if (!stack) return `<div class="bag-item empty">Empty</div>`;
      const def = itemDef(stack.defId);
      return `<button class="bag-item rarity-${def.rarity}" data-bag="${i}">${def.name}${stack.qty > 1 ? ` x${stack.qty}` : ""}</button>`;
    }).join("");
    return `<div class="panel glass">
      <h2>Inventory</h2>
      <p class="sub">Click a bag item to equip or use it. Click worn gear to remove it. ${inv.gold} gold.</p>
      <div class="inv-layout">
        <div class="slot-list">${slots}</div>
        <div class="bag">${bag}</div>
        <div class="detail">
          <p class="sub">I closes this pack. C opens attributes. Bound gear changes attack, armor, and pace immediately.</p>
        </div>
      </div>
      <div class="btn-row" style="margin-top:20px"><button class="btn" data-close>Close</button></div>
    </div>`;
  }

  private character(): string {
    const p = this.session.player;
    const attrs = (["strength", "dexterity", "vitality", "intellect"] as (keyof Attributes)[])
      .map(
        (key) =>
          `<div class="quest-row"><span>${key} ${p.attributes[key]}</span> <button class="btn" data-attr="${key}" ${p.attrPoints ? "" : "disabled"}>+</button></div>`,
      )
      .join("");
    return `<div class="panel glass">
      <h2>Bound</h2>
      <p class="sub">Level ${p.level}. ${p.attrPoints} attribute points remain.</p>
      <div class="stats-grid">
        <div><span>Health</span> ${Math.round(p.stats.maxHp)}</div>
        <div><span>Attack</span> ${p.stats.attack.toFixed(1)}</div>
        <div><span>Armor</span> ${p.stats.armor.toFixed(1)}</div>
        <div><span>Spell</span> ${p.stats.spellPower.toFixed(1)}</div>
        <div><span>Crit</span> ${(p.stats.critChance * 100).toFixed(1)}%</div>
        <div><span>Pace</span> ${p.stats.moveSpeed.toFixed(2)}</div>
      </div>
      <div class="stack" style="margin-top:20px">${attrs}</div>
      <div class="btn-row" style="margin-top:20px"><button class="btn" data-close>Close</button></div>
    </div>`;
  }

  private skills(): string {
    const p = this.session.player;
    const nodes = Object.values(SKILLS)
      .map((skill) => {
        const owned = p.unlockedSkills.includes(skill.id);
        const locked = p.level < skill.unlockLevel || (skill.requires && !p.unlockedSkills.includes(skill.requires));
        return `<div class="skill-node">
          <strong>${skill.name}</strong>
          <p class="sub">${skill.description} Unlocks at level ${skill.unlockLevel}.</p>
          <button class="btn" data-skill="${skill.id}" ${owned || locked || p.skillPoints <= 0 ? "disabled" : ""}>${owned ? "Known" : "Learn"}</button>
        </div>`;
      })
      .join("");
    return `<div class="panel glass">
      <h2>Arts</h2>
      <p class="sub">${p.skillPoints} skill points. Keys 1-4 cast the bound arts.</p>
      <div class="stack">${nodes}</div>
      <div class="btn-row" style="margin-top:20px"><button class="btn" data-close>Close</button></div>
    </div>`;
  }

  private quests(): string {
    const p = this.session.player;
    const rows = QUESTS.map((q) => {
      const state = p.quests[q.id];
      const status = !state ? "Unaccepted" : state.claimed ? "Claimed" : state.done ? "Ready" : `${state.progress}/${q.count}`;
      return `<div class="quest-row">
        <strong>${q.name}</strong>
        <p class="sub">${q.summary}</p>
        <span>${status}</span>
        ${!state ? `<button class="btn" data-accept="${q.id}">Accept</button>` : ""}
        ${state?.done && !state.claimed ? `<button class="btn" data-claim="${q.id}">Claim</button>` : ""}
      </div>`;
    }).join("");
    return `<div class="panel glass">
      <h2>Charges</h2>
      <p class="sub">The keeper's work. J opens this ledger.</p>
      <div class="stack">${rows}</div>
      <div class="btn-row" style="margin-top:20px"><button class="btn" data-close>Close</button></div>
    </div>`;
  }

  private shop(): string {
    const inv = this.session.player.inventory;
    const stock = SHOP_STOCK.map((id) => {
      const def = itemDef(id);
      return `<button class="shop-item" data-buy="${id}">${def.name} — ${def.value} gold</button>`;
    }).join("");
    const bag = inv.bag
      .map((stack, i) => `<button class="bag-item" data-sell="${i}">Sell ${itemDef(stack.defId).name}</button>`)
      .join("");
    return `<div class="panel glass">
      <h2>Rest Smith</h2>
      <p class="sub">${inv.gold} gold. Buy on the left, sell from the pack.</p>
      <div class="inv-layout">
        <div class="stack">${stock}</div>
        <div class="stack">${bag || "<p class='sub'>No goods to sell.</p>"}</div>
        <div></div>
      </div>
      <div class="btn-row" style="margin-top:20px"><button class="btn" data-close>Close</button></div>
    </div>`;
  }

  private pause(): string {
    return `<div class="panel glass">
      <h2>Paused</h2>
      <p class="sub">Nightspire waits. Progress is written as you climb.</p>
      <div class="stack">
        <button class="btn btn-primary" data-close>Resume</button>
        <button class="btn" data-save>Save</button>
        <button class="btn" data-title>Return to title</button>
      </div>
    </div>`;
  }

  private death(): string {
    return `<div class="panel glass death">
      <h2>Fallen</h2>
      <p class="sub">The stair keeps what it can. Ember Rest will take you back.</p>
      <button class="btn btn-primary" data-respawn>Wake at Ember Rest</button>
    </div>`;
  }

  private dialogue(): string {
    return `<div class="panel glass">
      <h2>Hall Keeper</h2>
      <p class="sub">${this.session.dialogue}</p>
      <div class="btn-row">
        <button class="btn" data-open-quests>Open charges</button>
        <button class="btn" data-close>Leave</button>
      </div>
    </div>`;
  }

  private onClick = (event: Event): void => {
    const target = event.target as HTMLElement;
    const btn = target.closest("button") as HTMLButtonElement | null;
    if (!btn) return;
    const p = this.session.player;
    if (btn.dataset.close !== undefined) this.session.setOverlay("none");
    if (btn.dataset.save !== undefined) {
      this.session.persist();
      this.session.toast("Saved.");
    }
    if (btn.dataset.title !== undefined) this.session.quitToTitle();
    if (btn.dataset.respawn !== undefined) this.session.respawn();
    if (btn.dataset.openQuests !== undefined) this.session.setOverlay("quests");
    if (btn.dataset.bag) {
      const index = Number(btn.dataset.bag);
      const stack = p.inventory.bag[index];
      if (!stack) return;
      const def = itemDef(stack.defId);
      if (def.kind === "consumable") {
        const used = p.inventory.useConsumable(index);
        if (typeof used === "string") this.session.toast(used);
        else {
          p.heal(used.heal);
          p.mana = Math.min(p.stats.maxMana, p.mana + used.mana);
          p.stamina = Math.min(p.stats.maxStamina, p.stamina + used.stamina);
          this.session.toast(`Used ${def.name}`);
        }
      } else {
        const err = p.inventory.equipFromBag(index);
        if (err) this.session.toast(err);
        else {
          p.refreshStats();
          this.session.toast(`Equipped ${def.name}`);
        }
      }
      this.last = "";
    }
    if (btn.dataset.unequip) {
      const err = p.inventory.unequip(btn.dataset.unequip as EquipSlot);
      if (err) this.session.toast(err);
      else p.refreshStats();
      this.last = "";
    }
    if (btn.dataset.attr) {
      p.spendAttr(btn.dataset.attr as keyof Attributes);
      this.last = "";
    }
    if (btn.dataset.skill) {
      if (!p.unlockSkill(btn.dataset.skill)) this.session.toast("Cannot learn that yet.");
      this.last = "";
    }
    if (btn.dataset.accept) this.session.acceptQuest(btn.dataset.accept);
    if (btn.dataset.claim) this.session.claimQuest(btn.dataset.claim);
    if (btn.dataset.buy) {
      const err = p.inventory.buy(btn.dataset.buy);
      this.session.toast(err ?? `Bought ${itemDef(btn.dataset.buy).name}`);
      this.last = "";
    }
    if (btn.dataset.sell) {
      const result = p.inventory.sell(Number(btn.dataset.sell));
      this.session.toast(typeof result === "string" ? result : `Sold for ${result} gold`);
      this.last = "";
    }
    this.session.persist();
    this.render();
  };
}

export function wipeSave(): void {
  clearSave();
}
