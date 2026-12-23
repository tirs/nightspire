import * as THREE from "three";
import type { Session } from "../features/game/Session";
import { skillDef } from "../features/progression/skills";
import { xpForLevel } from "../features/progression/stats";

export class Hud {
  private root: HTMLElement;
  private hp: HTMLElement;
  private stamina: HTMLElement;
  private mana: HTMLElement;
  private xp: HTMLElement;
  private hpText: HTMLElement;
  private place: HTMLElement;
  private sub: HTMLElement;
  private skills: HTMLElement;
  private prompt: HTMLElement;
  private lock: HTMLElement;
  private toasts: HTMLElement;
  private dmgLayer: HTMLElement;

  constructor(host: HTMLElement) {
    this.root = document.createElement("div");
    this.root.className = "hud";
    this.root.innerHTML = `
      <div class="hud-top">
        <div class="vitals glass">
          <div class="vital-label"><span>Health</span><span data-hp-text></span></div>
          <div class="bar hp"><span data-hp></span></div>
          <div class="vital-label"><span>Stamina</span><span></span></div>
          <div class="bar stamina"><span data-stamina></span></div>
          <div class="vital-label"><span>Mana</span><span></span></div>
          <div class="bar mana"><span data-mana></span></div>
          <div class="vital-label"><span>Experience</span><span data-level></span></div>
          <div class="bar xp"><span data-xp></span></div>
        </div>
        <div class="place glass">
          <strong data-place></strong>
          <span data-sub></span>
        </div>
      </div>
      <div class="crosshair"></div>
      <div class="lock-name glass" data-lock></div>
      <div class="prompt glass" data-prompt></div>
      <div class="skills" data-skills></div>
      <div class="toast-stack" data-toasts></div>
      <div data-dmg></div>
    `;
    host.appendChild(this.root);
    this.hp = this.root.querySelector("[data-hp]")!;
    this.stamina = this.root.querySelector("[data-stamina]")!;
    this.mana = this.root.querySelector("[data-mana]")!;
    this.xp = this.root.querySelector("[data-xp]")!;
    this.hpText = this.root.querySelector("[data-hp-text]")!;
    this.place = this.root.querySelector("[data-place]")!;
    this.sub = this.root.querySelector("[data-sub]")!;
    this.skills = this.root.querySelector("[data-skills]")!;
    this.prompt = this.root.querySelector("[data-prompt]")!;
    this.lock = this.root.querySelector("[data-lock]")!;
    this.toasts = this.root.querySelector("[data-toasts]")!;
    this.dmgLayer = this.root.querySelector("[data-dmg]")!;
  }

  sync(session: Session): void {
    const p = session.player;
    this.hp.style.width = `${(p.hp / p.stats.maxHp) * 100}%`;
    this.stamina.style.width = `${(p.stamina / p.stats.maxStamina) * 100}%`;
    this.mana.style.width = `${(p.mana / p.stats.maxMana) * 100}%`;
    this.xp.style.width = `${(p.xp / xpForLevel(p.level)) * 100}%`;
    this.hpText.textContent = `${Math.ceil(p.hp)} / ${Math.round(p.stats.maxHp)}`;
    const levelEl = this.root.querySelector("[data-level]");
    if (levelEl) levelEl.textContent = `Lv ${p.level}`;
    this.place.textContent = session.floor === "hub" ? "Ember Rest" : session.floor;
    this.sub.textContent = `${p.inventory.gold} gold`;
    this.prompt.textContent = session.prompt;
    this.prompt.classList.toggle("show", Boolean(session.prompt) && session.overlay === "none");
    const lock = session.lockedEnemy();
    this.lock.textContent = lock ? `${lock.def.name}  ${Math.ceil(lock.hp)}` : "";
    this.lock.classList.toggle("show", Boolean(lock));
    this.skills.innerHTML = p.equippedSkills
      .map((id, i) => {
        const name = id ? skillDef(id).name : "Empty";
        const cd = p.skillCd[i] ?? 0;
        return `<div class="skill glass ${cd > 0 ? "cooling" : ""}"><b>${i + 1}</b>${name}<div class="cd">${cd > 0 ? cd.toFixed(1) : ""}</div></div>`;
      })
      .join("");
    this.toasts.innerHTML = session.toasts.map((t) => `<div class="toast glass">${t.text}</div>`).join("");
    const placeName = this.root.querySelector("[data-place]");
    if (placeName && session.floor !== "hub") {
      const names: Record<string, string> = {
        ashen: "Ashen Halls",
        crypt: "Flooded Crypt",
        foundry: "Cinder Foundry",
        summit: "Nightspire Summit",
      };
      this.place.textContent = names[session.floor] ?? session.floor;
    }
  }

  floatDamage(
    x: number,
    z: number,
    amount: number,
    crit: boolean,
    player: boolean,
    camera: THREE.Camera,
  ): void {
    const v = new THREE.Vector3(x, 1.8, z).project(camera);
    const el = document.createElement("div");
    el.className = `dmg ${crit ? "crit" : ""} ${player ? "player" : ""}`;
    el.textContent = `${Math.round(amount)}`;
    el.style.left = `${(v.x * 0.5 + 0.5) * 100}%`;
    el.style.top = `${(-v.y * 0.5 + 0.5) * 100}%`;
    this.dmgLayer.appendChild(el);
    window.setTimeout(() => el.remove(), 700);
  }

  dispose(): void {
    this.root.remove();
  }
}
