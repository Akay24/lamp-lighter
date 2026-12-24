import { addAmbientBackdrop, burstFX } from '../ui/GameFX';
import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { GAME_CONSTANTS, GameState, PALETTE, SCENES } from '../config/constants';
import { platformAdapter } from '../platform';
import { saveManager } from '../storage/SaveManager';
import { formatScore, getTextResolution } from '../utils/helpers';

interface OrbitalItem { kind: 'ember' | 'oil'; angle: number; dist: number; speed: number; }

export class GameScene extends Phaser.Scene {
  private gameState: GameState = 'PLAYING';
  private gfx!: Phaser.GameObjects.Graphics;
  private scoreText!: Phaser.GameObjects.Text;
  private angle = 0;
  private dir = 1;
  private light = 1; // 0..1 shrinks over time unless oil collected
  private score = 0;
  private items: OrbitalItem[] = [];
  private spawnT = 0;

  constructor() { super(SCENES.GAME); }

  public create(): void {
    this.cameras.main.setBackgroundColor(PALETTE.bgDeep);
    addAmbientBackdrop(this, PALETTE.accent, 14);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { if (this.gameState === 'PLAYING') burstFX(this, p.x, p.y, PALETTE.accent, 12); });
    this.gameState = 'PLAYING';
    this.angle = 0; this.dir = 1; this.light = 1; this.score = 0; this.items = []; this.spawnT = 0;
    this.gfx = this.add.graphics().setDepth(5);
    const res = getTextResolution();
    this.scoreText = this.add.text(this.scale.width / 2, 34, '0', { fontFamily: GAME_CONSTANTS.FONT_FAMILY, fontSize: '40px', fontStyle: 'bold', color: PALETTE.textPrimary }).setOrigin(0.5, 0).setResolution(res).setDepth(20);
    const onFlip = () => { if (this.gameState === 'PLAYING') { audioManager.unlock(); this.dir *= -1; audioManager.playFlip(this.dir > 0); } };
    this.input.on('pointerdown', onFlip);
    const onKey = (e: KeyboardEvent) => { if (e.repeat) return; if (e.code === 'Space' || e.code === 'ArrowLeft' || e.code === 'ArrowRight') { e.preventDefault(); onFlip(); } else if (e.code === 'Escape' || e.code === 'KeyP') this.togglePause(); else if (e.code === 'KeyM') audioManager.toggleMute(); };
    window.addEventListener('keydown', onKey, { passive: false });
    this.events.once('shutdown', () => { this.input.off('pointerdown', onFlip); window.removeEventListener('keydown', onKey); });
    audioManager.unlock();     const pBtn = this.add.text(this.scale.width - 22, 22, '❚❚', {
      fontFamily: GAME_CONSTANTS.FONT_FAMILY, fontSize: '18px', fontStyle: 'bold',
      color: '#f8fafc', backgroundColor: '#00000066', padding: { x: 10, y: 6 },
    }).setOrigin(1, 0).setResolution(getTextResolution()).setDepth(35).setInteractive({ useHandCursor: true });
    pBtn.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.togglePause();
    });
    platformAdapter.reportGameStart(); this.publish();
  }

  private togglePause(): void { if (this.gameState !== 'PLAYING') return; this.gameState = 'PAUSED'; this.scene.pause(); this.scene.launch(SCENES.PAUSE); }
  public resumeFromPause(): void { if (this.gameState !== 'PAUSED') return; this.gameState = 'PLAYING'; this.scene.resume(); }
  private fail(): void {
    if (this.gameState === 'GAME_OVER') return;
    this.gameState = 'GAME_OVER'; audioManager.playCrash(); this.cameras.main.shake(180, 0.012);
    const isNewBest = saveManager.recordRun(Math.floor(this.score), Math.floor(this.score), 0);
    platformAdapter.reportScore(Math.floor(this.score));
    this.time.delayedCall(250, () => this.scene.launch(SCENES.GAME_OVER, { score: Math.floor(this.score), bestScore: saveManager.getBestScore(), isNewBest }));
    this.publish();
  }
  private publish(): void { (window as unknown as Record<string, unknown>).__LAMP_LIGHTER__ = { state: this.gameState, score: Math.floor(this.score), light: Number(this.light.toFixed(2)) }; }

  public update(_t: number, delta: number): void {
    if (this.gameState !== 'PLAYING') return;
    const dt = Math.min(0.05, delta / 1000);
    const { width, height } = this.scale;
    const cx = width / 2, cy = height * 0.54;
    const orbitR = Math.min(width, height) * 0.25;

    this.angle += this.dir * (2.2 + Math.min(1.6, this.score * 0.008)) * dt;
    this.light -= dt * 0.085;
    this.score += dt * 5;
    if (this.light <= 0) { this.fail(); return; }

    this.spawnT += dt;
    if (this.spawnT >= 0.85) {
      this.spawnT = 0;
      const isOil = Math.random() < 0.36;
      this.items.push({ kind: isOil ? 'oil' : 'ember', angle: Math.random() * Math.PI * 2, dist: 16, speed: isOil ? 115 : 155 });
    }

    const mx = cx + Math.cos(this.angle) * orbitR;
    const my = cy + Math.sin(this.angle) * orbitR;
    const alive: OrbitalItem[] = [];
    for (const it of this.items) {
      it.dist += it.speed * dt;
      const ix = cx + Math.cos(it.angle) * it.dist;
      const iy = cy + Math.sin(it.angle) * it.dist;
      if (Math.hypot(ix - mx, iy - my) < 22) {
        if (it.kind === 'oil') { this.light = Math.min(1, this.light + 0.34); this.score += 20; audioManager.playBlock(); continue; }
        else { this.fail(); return; }
      }
      if (it.dist < orbitR + 120) alive.push(it);
    }
    this.items = alive;

    const g = this.gfx; g.clear();
    
    g.fillStyle(PALETTE.accent, 0.08 + this.light * 0.08).fillCircle(cx, cy, orbitR * (0.7 + this.light * 0.7));
    g.lineStyle(2, PALETTE.accent, 0.35).strokeCircle(cx, cy, orbitR);
    g.fillStyle(PALETTE.accent, 0.95).fillCircle(cx, cy, 18 + this.light * 18);
    g.fillStyle(0xfef9c3, 0.9).fillCircle(cx, cy, 8 + this.light * 8);
    for (const it of this.items) {
      const ix = cx + Math.cos(it.angle) * it.dist;
      const iy = cy + Math.sin(it.angle) * it.dist;
      g.fillStyle(it.kind === 'oil' ? PALETTE.accentLight : PALETTE.danger, 1).fillCircle(ix, iy, it.kind === 'oil' ? 9 : 8);
    }
    // Moth silhouette
    g.fillStyle(0xfef9c3, 1).fillCircle(mx, my, 10);
    g.fillStyle(PALETTE.accent, 0.85).fillCircle(mx - Math.sin(this.angle) * 9, my + Math.cos(this.angle) * 9, 5);
    g.fillCircle(mx + Math.sin(this.angle) * 9, my - Math.cos(this.angle) * 9, 5);
    // Light bar
    const barW = Math.min(240, width - 80);
    g.fillStyle(0x2a2015, 1).fillRoundedRect(cx - barW / 2, 92, barW, 8, 4);
    g.fillStyle(this.light < 0.28 ? PALETTE.danger : PALETTE.accent, 1).fillRoundedRect(cx - barW / 2, 92, barW * this.light, 8, 4);
    this.scoreText.setText(formatScore(this.score));
    this.publish();
  }
}
