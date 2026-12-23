import { hasSave } from "../lib/save/SaveGame";

export function mountTitle(
  host: HTMLElement,
  onNew: () => void,
  onContinue: () => void,
): () => void {
  const root = document.createElement("div");
  root.className = "view title-screen";
  const canContinue = hasSave();
  root.innerHTML = `
    <div class="liquid"></div>
    <div class="title-panel glass">
      <p class="wordmark">Nightspire</p>
      <h1>Climb the last stair.</h1>
      <p class="lede">A third-person descent through four halls. Fight, loot, bind new arts, and bring the Hollow Crown down.</p>
      <div class="stack">
        <button class="btn btn-primary" data-new>New climb</button>
        <button class="btn" data-continue ${canContinue ? "" : "disabled"}>Continue</button>
      </div>
      <p class="hint">WASD move. Mouse look. Left click strike. Right click guard. Space dodge. Tab lock. 1-4 arts. I pack. C attributes. K arts. J charges. E interact.</p>
    </div>
  `;
  host.appendChild(root);
  const onClick = (event: Event) => {
    const btn = (event.target as HTMLElement).closest("button");
    if (!btn) return;
    if (btn.hasAttribute("data-new")) onNew();
    if (btn.hasAttribute("data-continue") && canContinue) onContinue();
  };
  root.addEventListener("click", onClick);
  return () => {
    root.removeEventListener("click", onClick);
    root.remove();
  };
}
