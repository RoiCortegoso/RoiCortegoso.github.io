// NOVA PINBALL — Entry Point

import { SaveManager } from "./storage.js";
import { SoundEngine } from "./audio.js";
import { PinballGame } from "./game.js";
import { GameUI } from "./ui.js";

const canvas = document.getElementById("pinballCanvas");
const saveManager = new SaveManager();
const soundEngine = new SoundEngine(
  saveManager.data.settings.muted,
  saveManager.data.settings.volume
);

let ui = null;

const game = new PinballGame(canvas, saveManager, soundEngine, {
  onHudUpdate: (state) => {
    if (ui) ui.updateHud(state);
  },
  onOpenDraft: (choices, clearedLevel) => {
    if (ui) ui.openDraft(choices, clearedLevel);
  },
  onRunOver: (summary) => {
    if (ui) ui.openSummary(summary);
  },
  onFlipperVisualState: (leftPressed, rightPressed) => {
    if (ui) ui.setFlipperPadsVisual(leftPressed, rightPressed);
  },
  onPlacementChange: (placement) => {
    if (ui) ui.updatePlacementBar(placement);
  }
});

ui = new GameUI(saveManager, soundEngine, game);

// Prevent accidental double-tap zoom / pinch scroll on mobile playfield
document.addEventListener(
  "gesturestart",
  (e) => e.preventDefault(),
  { passive: false }
);
