// NOVA PINBALL — UI Controller (HUD, Hangar/Ball Select, Draft, Permanent Shop, Run Summary, Save Export/Import)

import {
  BALL_TYPES,
  BALL_MAP,
  ROGUELITE_UPGRADES,
  RARITY_META,
  SHOP_STAT_UPGRADES,
  SHOP_TECH_UNLOCKS,
  getUpgradeCost
} from "./config.js";

const UPGRADE_MAP = Object.fromEntries(ROGUELITE_UPGRADES.map((u) => [u.id, u]));

export class GameUI {
  constructor(saveManager, soundEngine, game) {
    this.save = saveManager;
    this.sound = soundEngine;
    this.game = game;
    this.shopTab = "balls";
    this.resetConfirmStep = 0;

    this._cacheElements();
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
      ballCarousel: document.getElementById("ballCarousel"),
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

      // Summary contents
      summaryBadge: document.getElementById("summaryBadge"),
      summaryScore: document.getElementById("summaryScore"),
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

  _bindEvents() {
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
      this.refreshAll();
      this.openOverlay("menu");
    });

    // Dedicated tactile mobile/desktop flipper pads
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

    // Menu buttons
    this.el.btnPlayRun.addEventListener("click", () => {
      this.sound.unlock();
      this.sound.playUiClick();
      this.closeAllOverlays();
      this.game.startNewRun(this.save.data.selectedBall);
    });

    this.el.btnOpenShop.addEventListener("click", () => {
      this.sound.unlock();
      this.sound.playUiClick();
      this.openShop("balls");
    });

    this.el.btnOpenSettingsFromMenu.addEventListener("click", () => {
      this.sound.unlock();
      this.sound.playUiClick();
      this.openSettings();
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
      this.refreshMenu();
      this.openOverlay("menu");
    });

    // Summary buttons
    this.el.btnSummaryRetry.addEventListener("click", () => {
      this.sound.playUiClick();
      this.closeAllOverlays();
      this.game.startNewRun(this.save.data.selectedBall);
    });

    this.el.btnSummaryShop.addEventListener("click", () => {
      this.sound.playUiClick();
      this.openShop("stats");
    });

    this.el.btnSummaryMenu.addEventListener("click", () => {
      this.sound.playUiClick();
      this.game.returnToMenu();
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
      this.refreshMenu();
      this.openOverlay("menu");
    });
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
  }

  closeAllOverlays() {
    [
      this.el.overlayMenu,
      this.el.overlayShop,
      this.el.overlayDraft,
      this.el.overlaySummary,
      this.el.overlaySettings
    ].forEach((ov) => ov.classList.add("hidden"));
  }

  refreshMenu() {
    const d = this.save.data;
    this.el.menuCoins.textContent = d.coins.toLocaleString("es-ES");
    this.el.menuHighScore.textContent = d.stats.highScore.toLocaleString("es-ES");
    this.el.menuBestLevel.textContent = `Nv.${Math.max(1, d.stats.bestLevel)}`;
    this.el.menuBestCombo.textContent = `${d.stats.bestCombo}x`;
    this.el.hudCoins.textContent = d.coins.toLocaleString("es-ES");

    this.el.ballCarousel.innerHTML = BALL_TYPES.map((b) => {
      const unlocked = d.unlockedBalls.includes(b.id);
      const selected = d.selectedBall === b.id;
      return `
        <button class="ball-chip ${selected ? "selected" : ""} ${unlocked ? "" : "locked"}" data-ball="${b.id}" type="button">
          <span class="ball-orb" style="--c1:${b.colorCore};--c2:${b.colorPrimary};--c3:${b.colorSecondary};"></span>
          <span class="ball-chip-name">${b.name}</span>
          ${unlocked ? (selected ? '<span class="ball-chip-tag">ACTIVA</span>' : '<span class="ball-chip-tag muted">LISTA</span>') : `<span class="ball-chip-tag lock">🔒 ${b.cost}🪙</span>`}
        </button>
      `;
    }).join("");

    this.el.ballCarousel.querySelectorAll(".ball-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.sound.unlock();
        this.sound.playUiClick();
        const id = btn.dataset.ball;
        if (d.unlockedBalls.includes(id)) {
          d.selectedBall = id;
          this.save.save();
          this.refreshMenu();
        } else {
          this.openShop("balls");
        }
      });
    });

    const cur = BALL_MAP[d.selectedBall] || BALL_MAP.chrome;
    this.el.selectedBallInfo.innerHTML = `
      <div class="ball-info-head">
        <span class="ball-orb lg" style="--c1:${cur.colorCore};--c2:${cur.colorPrimary};--c3:${cur.colorSecondary};"></span>
        <div>
          <strong>${cur.name}</strong>
          <span class="ball-sub">${cur.subtitle}</span>
        </div>
      </div>
      <p class="ball-desc">${cur.description}</p>
    `;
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
            <button class="btn-shop ${equipped ? "done" : unlocked ? "equip" : canAfford ? "buy" : "disabled"}" data-buy-ball="${b.id}" type="button">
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
            this.sound.playUiClick();
            this.save.save();
            this.renderShop();
            return;
          }
          if (d.coins >= b.cost) {
            d.coins -= b.cost;
            d.unlockedBalls.push(id);
            d.selectedBall = id;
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
            <button class="btn-shop ${isMax ? "done" : canAfford ? "buy" : "disabled"}" data-buy-stat="${u.id}" type="button">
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
      // Table Tech unlocks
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
            <button class="btn-shop ${owned ? "done" : canAfford ? "buy" : "disabled"}" data-buy-tech="${t.id}" type="button">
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

  openDraft(choices, clearedLevel) {
    this.el.draftSubtitle.textContent = `Nivel ${clearedLevel} completado · Elige 1 mejora para el Nivel ${clearedLevel + 1}`;
    this.el.draftCards.innerHTML = choices
      .map((u) => {
        const rm = RARITY_META[u.rarity] || RARITY_META.common;
        const stacks = this.game.state.runUpgrades[u.id] || 0;
        return `
          <button class="draft-card rarity-${u.rarity}" data-draft-id="${u.id}" style="--rarity-color:${rm.color};--rarity-border:${rm.border};" type="button">
            <span class="draft-rarity">${rm.label}${stacks > 0 ? ` · NV.${stacks + 1}` : ""}</span>
            <span class="draft-icon">${u.icon}</span>
            <h4>${u.name}</h4>
            <p>${u.desc}</p>
            <span class="draft-pick">SELECCIONAR →</span>
          </button>
        `;
      })
      .join("");

    this.el.draftCards.querySelectorAll("[data-draft-id]").forEach((card) => {
      card.addEventListener("click", () => {
        const id = card.dataset.draftId;
        this.closeAllOverlays();
        this.game.applyDraftUpgrade(id);
      });
    });

    this.openOverlay("draft");
  }

  openSummary(result) {
    this.el.summaryBadge.textContent = result.isNewRecord ? "🏆 ¡NUEVO RÉCORD!" : "FIN DE LA PARTIDA";
    this.el.summaryBadge.classList.toggle("record", result.isNewRecord);
    this.el.summaryLevel.textContent = `Nivel ${result.level}`;
    this.el.summaryCombo.textContent = `${result.maxCombo}x`;
    this.el.summaryTotalCoins.textContent = `${result.totalCoins.toLocaleString("es-ES")} 🪙`;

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

    this.el.hudScore.textContent = s.levelScore.toLocaleString("es-ES");
    this.el.hudTarget.textContent = `/ ${s.targetScore.toLocaleString("es-ES")}`;

    const pct = Math.min(100, (s.levelScore / Math.max(1, s.targetScore)) * 100);
    this.el.hudProgressFill.style.width = `${pct.toFixed(1)}%`;

    // Remaining balls dots
    const totalDots = Math.max(s.maxBallsPerLevel, s.ballsLeft);
    let ballsHtml = "";
    for (let i = 0; i < totalDots; i++) {
      ballsHtml += `<span class="ball-pip ${i < s.ballsLeft ? "on" : ""}"></span>`;
    }
    this.el.hudBalls.innerHTML = ballsHtml;

    this.el.hudCombo.textContent = `${s.combo}`;
    this.el.hudMult.textContent = `x${s.multiplier.toFixed(1)}`;
    this.el.hudMult.classList.toggle("hot", s.multiplier >= 4);

    // Overdrive meter
    const isOd = s.overdriveTimer > 0;
    this.el.hudOverdriveFill.style.width = `${Math.min(100, s.overdriveCharge).toFixed(1)}%`;
    this.el.hudOverdriveFill.classList.toggle("fever", isOd);
    this.el.hudOverdriveLabel.textContent = isOd ? `OVERDRIVE ${s.overdriveTimer.toFixed(1)}s` : "OVERDRIVE";

    // Nudge button cooldown visual
    const nudgeReady = s.nudgeCooldown <= 0 && s.phase === "playing";
    this.el.btnNudge.disabled = !nudgeReady;
    this.el.btnNudge.textContent = s.nudgeCooldown > 0 ? `⚡ ${s.nudgeCooldown.toFixed(0)}s` : "⚡ NUDGE";

    // Coins (saved + in-run)
    this.el.hudCoins.textContent = (this.save.data.coins + s.runCoinsCollected).toLocaleString("es-ES");

    // Active roguelite relics badges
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
