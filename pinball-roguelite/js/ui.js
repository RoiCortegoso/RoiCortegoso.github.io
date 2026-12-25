// NOVA PINBALL — UI Controller (Physical Console, Live 6-Ball Table Rack, Shop, Draft, Summary, Save System)

import {
  BALL_TYPES,
  BALL_MAP,
  ROGUELITE_UPGRADES,
  RARITY_META,
  SHOP_STAT_UPGRADES,
  SHOP_TECH_UNLOCKS,
  SCORE_MILESTONES,
  getUpgradeCost,
  formatScore,
  formatMult
} from "./config.js";
import { BallShowcaseRack } from "./ballRack.js";

const UPGRADE_MAP = Object.fromEntries(ROGUELITE_UPGRADES.map((u) => [u.id, u]));

export class GameUI {
  constructor(saveManager, soundEngine, game) {
    this.save = saveManager;
    this.sound = soundEngine;
    this.game = game;
    this.shopTab = "balls";
    this.resetConfirmStep = 0;
    this.previewBallId = this.save.data.selectedBall || "chrome";

    this._cacheElements();
    this.ballRack = new BallShowcaseRack(this.el.ballRackCanvas, (ballId) => {
      this._handleRackBallSelect(ballId);
    });
    this._bindEvents();
    this.refreshAll();
    this.openOverlay("menu");
  }

  _cacheElements() {
    this.el = {
      // Top HUD
      hudLevel: document.getElementById("hudLevel"),
      hudLevelName: document.getElementById("hudLevelName"),
      hudScore: document.getElementById("hudScore"),
      hudTarget: document.getElementById("hudTarget"),
      hudProgressFill: document.getElementById("hudProgressFill"),
      hudBalls: document.getElementById("hudBalls"),
      hudCombo: document.getElementById("hudCombo"),
      hudMult: document.getElementById("hudMult"),
      hudOverdriveFill: document.getElementById("hudOverdriveFill"),
      hudOverdriveLabel: document.getElementById("hudOverdriveLabel"),
      hudCoins: document.getElementById("hudCoins"),
      hudRelics: document.getElementById("hudRelics"),

      // Space Cadet Dot-Matrix Display Side Console
      dmdBall: document.getElementById("dmdBall"),
      dmdLevel: document.getElementById("dmdLevel"),
      dmdScore: document.getElementById("dmdScore"),
      dmdStatus: document.getElementById("dmdStatus"),
      dmdMultLine: document.getElementById("dmdMultLine"),
      dmdBoardLine: document.getElementById("dmdBoardLine"),

      // Manual 3D Placement Bar
      placementBar: document.getElementById("placementBar"),
      placementTitle: document.getElementById("placementTitle"),
      placementHint: document.getElementById("placementHint"),
      btnPlaceConfirm: document.getElementById("btnPlaceConfirm"),
      btnPlaceAuto: document.getElementById("btnPlaceAuto"),

      // Action buttons
      btnAudio: document.getElementById("btnAudio"),
      btnSpeed: document.getElementById("btnSpeed"),
      btnNudge: document.getElementById("btnNudge"),
      btnSettings: document.getElementById("btnSettings"),
      btnMenuQuick: document.getElementById("btnMenuQuick"),
      btnFlipLeft: document.getElementById("btnFlipLeft"),
      btnFlipRight: document.getElementById("btnFlipRight"),

      // Overlays
      overlayMenu: document.getElementById("overlayMenu"),
      overlayShop: document.getElementById("overlayShop"),
      overlayDraft: document.getElementById("overlayDraft"),
      overlaySummary: document.getElementById("overlaySummary"),
      overlaySettings: document.getElementById("overlaySettings"),

      // Menu contents
      menuCoins: document.getElementById("menuCoins"),
      menuHighScore: document.getElementById("menuHighScore"),
      menuBestLevel: document.getElementById("menuBestLevel"),
      menuBestCombo: document.getElementById("menuBestCombo"),
      ballRackCanvas: document.getElementById("ballRackCanvas"),
      selectedBallInfo: document.getElementById("selectedBallInfo"),
      btnPlayRun: document.getElementById("btnPlayRun"),
      btnOpenShop: document.getElementById("btnOpenShop"),
      btnOpenSettingsFromMenu: document.getElementById("btnOpenSettingsFromMenu"),

      // Shop contents
      shopCoins: document.getElementById("shopCoins"),
      shopGrid: document.getElementById("shopGrid"),
      shopTabs: document.querySelectorAll(".shop-tab"),
      btnCloseShop: document.getElementById("btnCloseShop"),

      // Draft contents
      draftSubtitle: document.getElementById("draftSubtitle"),
      draftCards: document.getElementById("draftCards"),
      btnDraftReroll: document.getElementById("btnDraftReroll"),

      // Summary contents
      summaryBadge: document.getElementById("summaryBadge"),
      summaryScore: document.getElementById("summaryScore"),
      summaryMilestone: document.getElementById("summaryMilestone"),
      summaryLevel: document.getElementById("summaryLevel"),
      summaryCombo: document.getElementById("summaryCombo"),
      summaryCoins: document.getElementById("summaryCoins"),
      summaryTotalCoins: document.getElementById("summaryTotalCoins"),
      btnSummaryRetry: document.getElementById("btnSummaryRetry"),
      btnSummaryShop: document.getElementById("btnSummaryShop"),
      btnSummaryMenu: document.getElementById("btnSummaryMenu"),

      // Settings / Save contents
      volumeSlider: document.getElementById("volumeSlider"),
      volumeVal: document.getElementById("volumeVal"),
      muteCheckbox: document.getElementById("muteCheckbox"),
      btnExportSave: document.getElementById("btnExportSave"),
      btnImportSave: document.getElementById("btnImportSave"),
      importFileInput: document.getElementById("importFileInput"),
      btnResetSave: document.getElementById("btnResetSave"),
      settingsStats: document.getElementById("settingsStats"),
      btnCloseSettings: document.getElementById("btnCloseSettings"),
      btnResumeOrMenu: document.getElementById("btnResumeOrMenu"),

      // Toast
      toast: document.getElementById("toast")
    };
  }

  // Ensures every physical arcade button visibly depresses for at least 110ms even on quick taps
  _pulsePhysicalButton(btn) {
    if (!btn) return;
    btn.classList.add("is-pressed");
    clearTimeout(btn._pressTimer);
    btn._pressTimer = setTimeout(() => {
      btn.classList.remove("is-pressed");
    }, 115);
  }

  setFlipperPadsVisual(leftPressed, rightPressed) {
    this.el.btnFlipLeft.classList.toggle("pressed", Boolean(leftPressed));
    this.el.btnFlipRight.classList.toggle("pressed", Boolean(rightPressed));
  }

  _bindEvents() {
    // Global press animation feedback on all physical buttons
    document.addEventListener("pointerdown", (e) => {
      const btn = e.target.closest(".phys-btn");
      if (btn && !btn.disabled) {
        this._pulsePhysicalButton(btn);
      }
    });

    // HUD buttons
    this.el.btnAudio.addEventListener("click", () => {
      this.sound.unlock();
      const nextMuted = !this.save.data.settings.muted;
      this.save.data.settings.muted = nextMuted;
      this.sound.setMuted(nextMuted);
      this.save.save();
      this._syncAudioControls();
    });

    this.el.btnSpeed.addEventListener("click", () => {
      this.sound.unlock();
      const spd = this.game.toggleSpeed();
      this.el.btnSpeed.textContent = `${spd}x`;
      this.el.btnSpeed.classList.toggle("active", spd === 2);
    });

    this.el.btnNudge.addEventListener("click", () => {
      this.sound.unlock();
      this._pulsePhysicalButton(this.el.btnNudge);
      this.game.triggerNudge();
    });

    this.el.btnSettings.addEventListener("click", () => {
      this.sound.unlock();
      this.sound.playUiClick();
      if (this.game.state.phase === "playing" || this.game.state.phase === "aiming") {
        this.game.setPaused(true);
      }
      this.openSettings();
    });

    this.el.btnMenuQuick.addEventListener("click", () => {
      this.sound.unlock();
      this.sound.playUiClick();
      this.game.returnToMenu();
      this.previewBallId = this.save.data.selectedBall;
      this.refreshAll();
      this.openOverlay("menu");
    });

    // Dedicated tactile cabinet flipper switches
    const bindFlipPad = (btn, side) => {
      const onDown = (e) => {
        e.preventDefault();
        btn.classList.add("pressed");
        this.game.setFlipperButton(side, true);
      };
      const onUp = (e) => {
        e.preventDefault();
        btn.classList.remove("pressed");
        this.game.setFlipperButton(side, false);
      };
      btn.addEventListener("pointerdown", onDown);
      btn.addEventListener("pointerup", onUp);
      btn.addEventListener("pointercancel", onUp);
      btn.addEventListener("pointerleave", onUp);
    };
    bindFlipPad(this.el.btnFlipLeft, "left");
    bindFlipPad(this.el.btnFlipRight, "right");

    // Menu physical console switches
    this.el.btnPlayRun.addEventListener("click", () => {
      this.sound.unlock();
      this.sound.playFlipper(true);
      setTimeout(() => {
        this.closeAllOverlays();
        this.game.startNewRun(this.save.data.selectedBall);
      }, 95);
    });

    this.el.btnOpenShop.addEventListener("click", () => {
      this.sound.unlock();
      this.sound.playUiClick();
      setTimeout(() => this.openShop("balls"), 80);
    });

    this.el.btnOpenSettingsFromMenu.addEventListener("click", () => {
      this.sound.unlock();
      this.sound.playUiClick();
      setTimeout(() => this.openSettings(), 80);
    });

    // Shop tabs & close
    this.el.shopTabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        this.sound.playUiClick();
        this.shopTab = tab.dataset.tab;
        this.renderShop();
      });
    });

    this.el.btnCloseShop.addEventListener("click", () => {
      this.sound.playUiClick();
      this.previewBallId = this.save.data.selectedBall;
      this.refreshMenu();
      this.openOverlay("menu");
    });

    // Manual 3D Placement Bar actions
    this.el.btnPlaceConfirm.addEventListener("click", () => {
      this.sound.unlock();
      this.game.confirmCurrentPlacement();
    });

    this.el.btnPlaceAuto.addEventListener("click", () => {
      this.sound.unlock();
      this.game.autoPlaceRemaining();
    });

    // Draft Reroll switch
    this.el.btnDraftReroll.addEventListener("click", () => {
      this.sound.unlock();
      const fresh = this.game.rerollDraft();
      if (fresh) {
        this._renderDraftCards(fresh);
      } else {
        this.showToast("Monedas insuficientes para Reroll.", "error");
      }
    });

    // Summary buttons
    this.el.btnSummaryRetry.addEventListener("click", () => {
      this.sound.playFlipper(true);
      setTimeout(() => {
        this.closeAllOverlays();
        this.game.startNewRun(this.save.data.selectedBall);
      }, 90);
    });

    this.el.btnSummaryShop.addEventListener("click", () => {
      this.sound.playUiClick();
      this.openShop("stats");
    });

    this.el.btnSummaryMenu.addEventListener("click", () => {
      this.sound.playUiClick();
      this.game.returnToMenu();
      this.previewBallId = this.save.data.selectedBall;
      this.refreshMenu();
      this.openOverlay("menu");
    });

    // Settings / Save system
    this.el.volumeSlider.addEventListener("input", (e) => {
      const vol = Number(e.target.value) / 100;
      this.save.data.settings.volume = vol;
      this.sound.setVolume(vol);
      this.el.volumeVal.textContent = `${Math.round(vol * 100)}%`;
      this.save.save();
    });

    this.el.muteCheckbox.addEventListener("change", (e) => {
      const muted = Boolean(e.target.checked);
      this.save.data.settings.muted = muted;
      this.sound.setMuted(muted);
      this.save.save();
      this._syncAudioControls();
    });

    this.el.btnExportSave.addEventListener("click", () => {
      this.sound.playUiClick();
      const file = this.save.exportToFile();
      this.showToast(`Guardado descargado: ${file}`, "success");
    });

    this.el.btnImportSave.addEventListener("click", () => {
      this.sound.playUiClick();
      this.el.importFileInput.value = "";
      this.el.importFileInput.click();
    });

    this.el.importFileInput.addEventListener("change", async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        this.save.importFromText(text);
        this.sound.setMuted(this.save.data.settings.muted);
        this.sound.setVolume(this.save.data.settings.volume);
        this.game.returnToMenu();
        this.previewBallId = this.save.data.selectedBall;
        this.refreshAll();
        this.renderSettings();
        this.showToast("Partida importada y sincronizada con éxito.", "success");
      } catch (err) {
        this.showToast(err.message || "Archivo de guardado inválido.", "error");
      }
    });

    this.el.btnResetSave.addEventListener("click", () => {
      if (this.resetConfirmStep === 0) {
        this.resetConfirmStep = 1;
        this.el.btnResetSave.textContent = "⚠️ PULSA DE NUEVO PARA BORRAR TODO";
        this.el.btnResetSave.classList.add("danger-armed");
        setTimeout(() => {
          if (this.resetConfirmStep === 1) {
            this.resetConfirmStep = 0;
            this.el.btnResetSave.textContent = "Reiniciar Progreso";
            this.el.btnResetSave.classList.remove("danger-armed");
          }
        }, 4500);
      } else {
        this.resetConfirmStep = 0;
        this.el.btnResetSave.textContent = "Reiniciar Progreso";
        this.el.btnResetSave.classList.remove("danger-armed");
        this.save.reset();
        this.sound.setMuted(false);
        this.sound.setVolume(0.72);
        this.game.returnToMenu();
        this.previewBallId = "chrome";
        this.refreshAll();
        this.openOverlay("menu");
        this.showToast("Progreso reiniciado a cero.", "info");
      }
    });

    this.el.btnCloseSettings.addEventListener("click", () => {
      this.sound.playUiClick();
      this.resetConfirmStep = 0;
      this.el.btnResetSave.textContent = "Reiniciar Progreso";
      this.el.btnResetSave.classList.remove("danger-armed");
      if (this.game.state.phase === "playing" || this.game.state.phase === "aiming") {
        this.closeAllOverlays();
        this.game.setPaused(false);
      } else {
        this.refreshMenu();
        this.openOverlay("menu");
      }
    });

    this.el.btnResumeOrMenu.addEventListener("click", () => {
      this.sound.playUiClick();
      this.game.returnToMenu();
      this.previewBallId = this.save.data.selectedBall;
      this.refreshMenu();
      this.openOverlay("menu");
    });
  }

  _handleRackBallSelect(ballId) {
    this.sound.unlock();
    const d = this.save.data;
    this.previewBallId = ballId;

    if (d.unlockedBalls.includes(ballId)) {
      d.selectedBall = ballId;
      this.save.save();
      this.sound.playFlipper(true);
    } else {
      this.sound.playUiClick();
    }
    this.refreshMenu();
  }

  refreshAll() {
    this._syncAudioControls();
    this.refreshMenu();
    this.renderShop();
    this.updateHud(this.game.state);
  }

  _syncAudioControls() {
    const { muted, volume } = this.save.data.settings;
    this.el.btnAudio.textContent = muted ? "🔇" : "🔊";
    this.el.btnAudio.title = muted ? "Activar sonido" : "Silenciar sonido";
    this.el.volumeSlider.value = String(Math.round(volume * 100));
    this.el.volumeVal.textContent = `${Math.round(volume * 100)}%`;
    this.el.muteCheckbox.checked = muted;
  }

  openOverlay(name) {
    this.closeAllOverlays();
    const map = {
      menu: this.el.overlayMenu,
      shop: this.el.overlayShop,
      draft: this.el.overlayDraft,
      summary: this.el.overlaySummary,
      settings: this.el.overlaySettings
    };
    if (map[name]) map[name].classList.remove("hidden");
    const isMenu = name === "menu";
    if (this.ballRack) {
      this.ballRack.setActive(isMenu);
      if (isMenu) {
        requestAnimationFrame(() => this.ballRack.resize());
      }
    }
  }

  closeAllOverlays() {
    [
      this.el.overlayMenu,
      this.el.overlayShop,
      this.el.overlayDraft,
      this.el.overlaySummary,
      this.el.overlaySettings
    ].forEach((ov) => ov.classList.add("hidden"));
    if (this.ballRack) this.ballRack.setActive(false);
  }

  refreshMenu() {
    const d = this.save.data;
    this.el.menuCoins.textContent = d.coins.toLocaleString("es-ES");
    this.el.menuHighScore.textContent = d.stats.highScore.toLocaleString("es-ES");
    this.el.menuBestLevel.textContent = `Nv.${Math.max(1, d.stats.bestLevel)}`;
    this.el.menuBestCombo.textContent = `${d.stats.bestCombo}x`;
    this.el.hudCoins.textContent = d.coins.toLocaleString("es-ES");

    if (!BALL_MAP[this.previewBallId]) {
      this.previewBallId = d.selectedBall || "chrome";
    }

    if (this.ballRack) {
      this.ballRack.setData(d.unlockedBalls, d.selectedBall, this.previewBallId);
    }

    const cur = BALL_MAP[this.previewBallId] || BALL_MAP.chrome;
    const unlocked = d.unlockedBalls.includes(cur.id);
    const equipped = d.selectedBall === cur.id;
    const canAfford = d.coins >= cur.cost;

    const badgeHtml = equipped
      ? `<span class="spec-status armed">● EQUIPADA</span>`
      : unlocked
      ? `<span class="spec-status ready">● LISTA</span>`
      : `<button class="phys-btn phys-amber sm" id="btnQuickUnlockBall" type="button">${canAfford ? `DESBLOQUEAR · ${cur.cost} 🪙` : `BLOQUEADA · ${cur.cost} 🪙`}</button>`;

    this.el.selectedBallInfo.innerHTML = `
      <div class="ball-info-head">
        <div class="ball-info-titles">
          <strong style="color:${cur.colorPrimary}">${cur.name.toUpperCase()}</strong>
          <span class="ball-sub">${cur.subtitle}</span>
        </div>
        ${badgeHtml}
      </div>
      <p class="ball-desc">${cur.description}</p>
      <div class="mini-specs">
        ${Object.entries(cur.stats)
          .map(
            ([k, v]) => `
          <div class="mini-spec">
            <span>${k}</span>
            <div class="stat-track"><div class="stat-fill" style="width:${v}%;background:${cur.colorPrimary}"></div></div>
          </div>`
          )
          .join("")}
      </div>
    `;

    const quickUnlockBtn = document.getElementById("btnQuickUnlockBall");
    if (quickUnlockBtn) {
      quickUnlockBtn.addEventListener("click", () => {
        this.sound.unlock();
        if (d.coins >= cur.cost) {
          d.coins -= cur.cost;
          d.unlockedBalls.push(cur.id);
          d.selectedBall = cur.id;
          this.save.save();
          this.sound.playLevelUp();
          this.refreshMenu();
          this.showToast(`¡Esfera ${cur.name} desbloqueada y montada!`, "success");
        } else {
          this.sound.playUiClick();
          this.openShop("balls");
        }
      });
    }
  }

  openShop(tab = "balls") {
    this.shopTab = tab;
    this.renderShop();
    this.openOverlay("shop");
  }

  renderShop() {
    const d = this.save.data;
    this.el.shopCoins.textContent = d.coins.toLocaleString("es-ES");
    this.el.hudCoins.textContent = d.coins.toLocaleString("es-ES");

    this.el.shopTabs.forEach((t) => {
      t.classList.toggle("active", t.dataset.tab === this.shopTab);
    });

    if (this.shopTab === "balls") {
      this.el.shopGrid.innerHTML = BALL_TYPES.map((b) => {
        const unlocked = d.unlockedBalls.includes(b.id);
        const equipped = d.selectedBall === b.id;
        const canAfford = d.coins >= b.cost;
        return `
          <div class="shop-card ${equipped ? "equipped" : ""}">
            <div class="shop-card-top">
              <span class="ball-orb lg" style="--c1:${b.colorCore};--c2:${b.colorPrimary};--c3:${b.colorSecondary};"></span>
              <div class="shop-card-title">
                <h4>${b.name}</h4>
                <span>${b.subtitle}</span>
              </div>
            </div>
            <p class="shop-card-desc">${b.description}</p>
            <div class="stat-bars">
              ${Object.entries(b.stats)
                .map(
                  ([k, v]) => `
                <div class="stat-row">
                  <span>${k}</span>
                  <div class="stat-track"><div class="stat-fill" style="width:${v}%;background:${b.colorPrimary}"></div></div>
                </div>`
                )
                .join("")}
            </div>
            <button class="phys-btn btn-shop ${equipped ? "done" : unlocked ? "equip" : canAfford ? "buy" : "disabled"}" data-buy-ball="${b.id}" type="button">
              ${equipped ? "✓ EQUIPADA" : unlocked ? "EQUIPAR" : `COMPRAR · ${b.cost} 🪙`}
            </button>
          </div>
        `;
      }).join("");

      this.el.shopGrid.querySelectorAll("[data-buy-ball]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.dataset.buyBall;
          const b = BALL_MAP[id];
          if (!b) return;
          if (d.unlockedBalls.includes(id)) {
            d.selectedBall = id;
            this.previewBallId = id;
            this.sound.playUiClick();
            this.save.save();
            this.renderShop();
            return;
          }
          if (d.coins >= b.cost) {
            d.coins -= b.cost;
            d.unlockedBalls.push(id);
            d.selectedBall = id;
            this.previewBallId = id;
            this.sound.playLevelUp();
            this.save.save();
            this.renderShop();
            this.showToast(`¡Bola ${b.name} desbloqueada y equipada!`, "success");
          } else {
            this.showToast("Monedas insuficientes. ¡Juega otra partida!", "error");
          }
        });
      });
    } else if (this.shopTab === "stats") {
      this.el.shopGrid.innerHTML = SHOP_STAT_UPGRADES.map((u) => {
        const lv = d.upgrades[u.id] || 0;
        const isMax = lv >= u.maxLevel;
        const cost = getUpgradeCost(u, lv);
        const canAfford = d.coins >= cost;
        return `
          <div class="shop-card">
            <div class="shop-card-top">
              <span class="shop-icon">${u.icon}</span>
              <div class="shop-card-title">
                <h4>${u.name}</h4>
                <span>Nivel ${lv} / ${u.maxLevel} · ${u.effectText(lv)}</span>
              </div>
            </div>
            <p class="shop-card-desc">${u.desc}</p>
            <div class="level-pips">
              ${Array.from({ length: u.maxLevel }, (_, idx) => `<span class="pip ${idx < lv ? "on" : ""}"></span>`).join("")}
            </div>
            <button class="phys-btn btn-shop ${isMax ? "done" : canAfford ? "buy" : "disabled"}" data-buy-stat="${u.id}" type="button">
              ${isMax ? "MÁXIMO" : `MEJORAR · ${cost} 🪙`}
            </button>
          </div>
        `;
      }).join("");

      this.el.shopGrid.querySelectorAll("[data-buy-stat]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.dataset.buyStat;
          const u = SHOP_STAT_UPGRADES.find((x) => x.id === id);
          if (!u) return;
          const lv = d.upgrades[id] || 0;
          if (lv >= u.maxLevel) return;
          const cost = getUpgradeCost(u, lv);
          if (d.coins >= cost) {
            d.coins -= cost;
            d.upgrades[id] = lv + 1;
            this.sound.playCoin(3);
            this.save.save();
            this.renderShop();
            this.showToast(`${u.name} subido a Nivel ${lv + 1}!`, "success");
          } else {
            this.showToast("Monedas insuficientes.", "error");
          }
        });
      });
    } else {
      this.el.shopGrid.innerHTML = SHOP_TECH_UNLOCKS.map((t) => {
        const owned = Boolean(d.techUnlocks[t.id]);
        const canAfford = d.coins >= t.cost;
        return `
          <div class="shop-card ${owned ? "equipped" : ""}">
            <div class="shop-card-top">
              <span class="shop-icon">${t.icon}</span>
              <div class="shop-card-title">
                <h4>${t.name}</h4>
                <span>${owned ? "ACTIVO EN TABLEROS" : "TECNOLOGÍA AVANZADA"}</span>
              </div>
            </div>
            <p class="shop-card-desc">${t.desc}</p>
            <button class="phys-btn btn-shop ${owned ? "done" : canAfford ? "buy" : "disabled"}" data-buy-tech="${t.id}" type="button">
              ${owned ? "✓ DESBLOQUEADO" : `DESBLOQUEAR · ${t.cost} 🪙`}
            </button>
          </div>
        `;
      }).join("");

      this.el.shopGrid.querySelectorAll("[data-buy-tech]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.dataset.buyTech;
          const t = SHOP_TECH_UNLOCKS.find((x) => x.id === id);
          if (!t || d.techUnlocks[id]) return;
          if (d.coins >= t.cost) {
            d.coins -= t.cost;
            d.techUnlocks[id] = true;
            this.sound.playLevelUp();
            this.save.save();
            this.renderShop();
            this.showToast(`¡${t.name} añadido a tus tableros!`, "success");
          } else {
            this.showToast("Monedas insuficientes.", "error");
          }
        });
      });
    }
  }

  updatePlacementBar(pl) {
    if (!this.el.placementBar) return;
    if (!pl || !pl.active || !pl.queue || !pl.queue[pl.index]) {
      this.el.placementBar.classList.add("hidden");
      return;
    }

    const item = pl.queue[pl.index];
    this.el.placementBar.classList.remove("hidden");
    this.el.placementTitle.textContent = `COLOCAR ${item.label || "BUMPER"} (${pl.index + 1}/${pl.queue.length})`;
    this.el.placementHint.textContent = pl.valid
      ? "Haz clic o pulsa ✓ COLOCAR AQUÍ · La bola sigue congelada en vuelo"
      : `✕ ${pl.reason || "Posición bloqueada"}`;
    this.el.placementBar.classList.toggle("invalid", !pl.valid);
    this.el.btnPlaceConfirm.disabled = !pl.valid;
  }

  openDraft(choices, clearedLevel) {
    this.el.draftSubtitle.textContent = `¡Nivel ${clearedLevel} superado! Bolas recargadas · Los bumpers los colocas tú donde quieras`;
    this._renderDraftCards(choices);
    this.openOverlay("draft");
  }

  _renderDraftCards(choices) {
    const cost = this.game.getRerollCost();
    const available = this.save.data.coins + this.game.state.runCoinsCollected;
    this.el.btnDraftReroll.textContent = cost === 0 ? "🎲 REROLL (GRATIS)" : `🎲 REROLL · ${cost} 🪙`;
    this.el.btnDraftReroll.disabled = available < cost;

    this.el.draftCards.innerHTML = choices
      .map((u) => {
        const rm = RARITY_META[u.rarity] || RARITY_META.common;
        const stacks = this.game.state.runUpgrades[u.id] || 0;
        const isManual = Array.isArray(u.installs) || u.specialInstall === "portals";
        const catTag = u.category === "bumper" ? (isManual ? "COLOCAR EN MESA" : "MESA") : "SINERGIA";
        return `
          <button class="phys-btn draft-card rarity-${u.rarity}" data-draft-id="${u.id}" style="--rarity-color:${rm.color};--rarity-border:${rm.border};" type="button">
            <span class="draft-rarity">${rm.label} · ${catTag}${stacks > 0 ? ` · NV.${stacks + 1}` : ""}</span>
            <span class="draft-icon">${u.icon}</span>
            <h4>${u.name}</h4>
            <p>${u.desc}</p>
            <span class="draft-pick">${isManual ? "ELEGIR POSICIÓN EN 3D →" : u.category === "bumper" ? "INSTALAR EN MESA →" : "MONTAR MÓDULO →"}</span>
          </button>
        `;
      })
      .join("");

    this.el.draftCards.querySelectorAll("[data-draft-id]").forEach((card) => {
      card.addEventListener("click", () => {
        const id = card.dataset.draftId;
        setTimeout(() => {
          this.closeAllOverlays();
          this.game.applyDraftUpgrade(id);
        }, 90);
      });
    });
  }

  openSummary(result) {
    this.el.summaryBadge.textContent = result.isNewRecord ? "🏆 ¡NUEVO RÉCORD!" : "FIN DE LA PARTIDA";
    this.el.summaryBadge.classList.toggle("record", result.isNewRecord);
    this.el.summaryLevel.textContent = `Nivel ${result.level} · ${result.bumpersPlaced || 0} bumpers`;
    this.el.summaryCombo.textContent = `${result.maxCombo}x`;
    this.el.summaryTotalCoins.textContent = `${formatScore(result.totalCoins, 100_000)} 🪙`;

    // Render Next Milestone progression bar (100 pts -> 500 -> 2.5K -> 15K -> 100K -> 1M -> 10M!)
    const best = Math.max(this.save.data.stats.highScore || 0, result.totalScore || 0);
    const nextMs = SCORE_MILESTONES.find((m) => best < m.score) || SCORE_MILESTONES[SCORE_MILESTONES.length - 1];
    const pct = Math.min(100, (best / nextMs.score) * 100);
    if (this.el.summaryMilestone) {
      this.el.summaryMilestone.innerHTML = `
        <div class="ms-head">
          <span>SIGUIENTE HITO: <strong>${nextMs.label}</strong></span>
          <span>${Math.floor(pct)}%</span>
        </div>
        <div class="ms-track"><div class="ms-fill" style="width:${pct.toFixed(1)}%"></div></div>
      `;
    }

    this._animateNumber(this.el.summaryScore, 0, result.totalScore, 650);
    this._animateNumber(this.el.summaryCoins, 0, result.earnedCoins, 750, "+");

    this.openOverlay("summary");
  }

  _animateNumber(el, start, end, duration, prefix = "") {
    const t0 = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const val = Math.round(start + (end - start) * eased);
      el.textContent = `${prefix}${val.toLocaleString("es-ES")}`;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  openSettings() {
    this.renderSettings();
    this.openOverlay("settings");
  }

  renderSettings() {
    const st = this.save.data.stats;
    this._syncAudioControls();
    const inRun = this.game.state.phase === "playing" || this.game.state.phase === "aiming";
    this.el.btnCloseSettings.textContent = inRun ? "Reanudar Partida" : "Volver";
    this.el.btnResumeOrMenu.classList.toggle("hidden", !inRun);

    this.el.settingsStats.innerHTML = `
      <div><span>Récord</span><strong>${st.highScore.toLocaleString("es-ES")}</strong></div>
      <div><span>Nivel Máx.</span><strong>${Math.max(1, st.bestLevel)}</strong></div>
      <div><span>Combo Máx.</span><strong>${st.bestCombo}x</strong></div>
      <div><span>Partidas</span><strong>${st.totalRuns}</strong></div>
      <div><span>Impactos</span><strong>${st.totalHits.toLocaleString("es-ES")}</strong></div>
      <div><span>Jefes</span><strong>${st.bossesDefeated}</strong></div>
    `;
  }

  updateHud(s) {
    this.el.hudLevel.textContent = s.isBossLevel ? `JEFE ${s.level}` : `NV. ${s.level}`;
    this.el.hudLevel.classList.toggle("boss", s.isBossLevel);
    this.el.hudLevelName.textContent = s.levelName || "NOVA PINBALL";

    this.el.hudScore.textContent = formatScore(s.totalScore || 0);
    this.el.hudTarget.textContent = `/ ${formatScore(s.targetScore || 5)}`;

    const span = Math.max(1, s.targetScore - (s.prevTargetScore || 0));
    const pct = Math.min(100, Math.max(0, ((s.totalScore - (s.prevTargetScore || 0)) / span) * 100));
    this.el.hudProgressFill.style.width = `${pct.toFixed(1)}%`;

    const totalDots = Math.max(s.maxBallsPerLevel, s.ballsLeft);
    let ballsHtml = "";
    for (let i = 0; i < totalDots; i++) {
      ballsHtml += `<span class="ball-pip ${i < s.ballsLeft ? "on" : ""}"></span>`;
    }
    this.el.hudBalls.innerHTML = ballsHtml;

    this.el.hudCombo.textContent = `${s.combo}`;
    this.el.hudMult.textContent = formatMult(s.multiplier || 1.0);
    this.el.hudMult.classList.toggle("hot", s.multiplier >= 4);

    const isOd = s.overdriveTimer > 0;
    this.el.hudOverdriveFill.style.width = `${Math.min(100, s.overdriveCharge).toFixed(1)}%`;
    this.el.hudOverdriveFill.classList.toggle("fever", isOd);
    this.el.hudOverdriveLabel.textContent = isOd ? `OVERDRIVE ×${s.overdriveMultiplier || 2} ${s.overdriveTimer.toFixed(1)}s` : "OVERDRIVE";

    // Sync classic Space Cadet Dot-Matrix Side Console
    if (this.el.dmdScore) {
      this.el.dmdScore.textContent = formatScore(s.totalScore || 0);
      this.el.dmdBall.textContent = `${s.ballsLeft}`;
      this.el.dmdLevel.textContent = `${s.level}`;
      this.el.dmdStatus.textContent = isOd
        ? `OVERDRIVE ×${s.overdriveMultiplier || 2} ACTIVO!`
        : s.isBossLevel
        ? `JEFE ACTIVO · META ${formatScore(s.targetScore)}`
        : `MISIÓN NV.${s.level} · META ${formatScore(s.targetScore)}`;
      this.el.dmdMultLine.textContent = `MULT ${formatMult(s.multiplier || 1.0)} · COMBO ${s.combo}`;
      const bCount = s.bouncers.filter((b) => b.alive).length;
      this.el.dmdBoardLine.textContent =
        bCount === 0
          ? "PALAS: +1 PT · SIN BUMPERS"
          : `${bCount} BUMPERS · ${s.slingshotsInstalled ? "SLINGS ON" : "SIN SLINGS"}`;
    }

    const nudgeReady = s.nudgeCooldown <= 0 && s.phase === "playing";
    this.el.btnNudge.disabled = !nudgeReady;
    this.el.btnNudge.innerHTML = s.nudgeCooldown > 0
      ? `<span class="btn-led amber"></span><span>${s.nudgeCooldown.toFixed(0)}s</span>`
      : `<span class="btn-led amber"></span><span>⚡ NUDGE</span>`;

    this.el.hudCoins.textContent = formatScore(this.save.data.coins + s.runCoinsCollected, 100_000);

    const relicEntries = Object.entries(s.runUpgrades);
    if (relicEntries.length === 0) {
      this.el.hudRelics.innerHTML = '<span class="relic-empty">Sin mejoras activas</span>';
    } else {
      this.el.hudRelics.innerHTML = relicEntries
        .map(([id, count]) => {
          const u = UPGRADE_MAP[id];
          if (!u) return "";
          return `<span class="relic-badge rarity-${u.rarity}" title="${u.name}: ${u.desc}">${u.icon}${count > 1 ? `×${count}` : ""}</span>`;
        })
        .join("");
    }
  }

  showToast(message, type = "info") {
    const t = this.el.toast;
    t.textContent = message;
    t.className = `toast show ${type}`;
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      t.classList.remove("show");
    }, 3200);
  }
}
