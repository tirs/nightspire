import "./styles/tokens.css";
import "./styles/reset.css";
import "./styles/game.css";
import { AudioBus } from "./lib/engine/Audio";
import { Input } from "./lib/engine/Input";
import { GameRenderer } from "./lib/engine/Renderer";
import { loadSave, clearSave } from "./lib/save/SaveGame";
import { Session } from "./features/game/Session";
import { mountTitle } from "./routes/Title";

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) throw new Error("Missing #app");

const shell = document.createElement("div");
shell.className = "shell";
app.appendChild(shell);

const audio = new AudioBus();
let unmountTitle: (() => void) | null = null;
let session: Session | null = null;
let renderer: GameRenderer | null = null;
let input: Input | null = null;

function showTitle(): void {
  session?.dispose();
  session = null;
  renderer?.dispose();
  renderer = null;
  input?.dispose();
  input = null;
  unmountTitle?.();
  unmountTitle = mountTitle(shell, startNew, startContinue);
}

function bootPlay(): Session {
  unmountTitle?.();
  unmountTitle = null;
  renderer = new GameRenderer(shell);
  input = new Input(renderer.canvas);
  const play = new Session(shell, renderer, input, audio);
  play.onExit = () => showTitle();
  session = play;
  window.addEventListener("resize", onResize);
  return play;
}

function startNew(): void {
  audio.unlock();
  clearSave();
  const play = bootPlay();
  play.start("hub");
}

function startContinue(): void {
  const save = loadSave();
  if (!save) {
    startNew();
    return;
  }
  audio.unlock();
  const play = bootPlay();
  play.player.applySave(save);
  play.start(save.floor, true);
}

function onResize(): void {
  if (!session || !renderer) return;
  session.resize(shell.clientWidth, shell.clientHeight);
}

showTitle();
