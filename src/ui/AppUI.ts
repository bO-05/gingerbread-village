import './styles.css';
import type {
  AppMode,
  DecorKind,
  GameSnapshot,
  LandmarkId,
  LandmarkInfo,
  SnowIntensity,
  UICallbacks,
  VillageMood,
  VillageUIController
} from '../types/village';
import { BAKERS_LORE } from './bakersLore';
import { decorPropIcon, ICONS } from './icons';

const SNOW_ORDER: SnowIntensity[] = ['calm', 'flurry', 'blizzard'];
const SNOW_LABELS: Record<SnowIntensity, string> = {
  calm: 'Calm',
  flurry: 'Flurry',
  blizzard: 'Blizzard'
};

const DECOR_ITEMS: Array<{ kind: DecorKind; label: string }> = [
  { kind: 'gumdrop', label: 'Gumdrop' },
  { kind: 'candy-cane', label: 'Candy Cane' },
  { kind: 'frosted-pine', label: 'Frosted Pine' },
  { kind: 'snowman', label: 'Snowman' },
  { kind: 'lantern', label: 'Lantern' }
];

function formatTimer(seconds: number): string {
  const total = Math.max(0, Math.ceil(seconds));
  if (total <= 60) {
    return `0:${String(total).padStart(2, '0')}`;
  }
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function resolveScreenPoint(
  pos: { x: number; y: number; inFront: boolean },
  vw: number,
  vh: number
): { px: number; py: number } {
  // Support both normalized 0..1 screen coordinates and viewport pixel coordinates.
  // When values lie within a reasonable normalized span around [0, 1], scale to pixels;
  // otherwise treat as already in viewport pixels.
  const looksNormalized =
    Math.abs(pos.x) <= 15 && Math.abs(pos.y) <= 15 && (vw > 100 || vh > 100);
  const px = looksNormalized ? pos.x * vw : pos.x;
  const py = looksNormalized ? pos.y * vh : pos.y;
  return { px, py };
}

export function mountVillageUI(
  root: HTMLElement,
  callbacks: UICallbacks
): VillageUIController {
  root.innerHTML = '';

  const container = document.createElement('div');
  container.className = 'gv-ui';
  container.dataset.mode = 'explore';
  root.appendChild(container);

  // Local UI state
  let currentMode: AppMode = 'explore';
  let currentMood: VillageMood = 'dusk';
  let currentSnow: SnowIntensity = 'flurry';
  let currentMuted = false;
  let currentDecorKind: DecorKind = 'gumdrop';
  let currentDecorCount = 0;
  let activeLandmark: LandmarkInfo | null = null;
  let toastTimer: number | null = null;

  /* -----------------------------------------------------------------------
     1. Top-Left Village Crest + Overview Return Button
     ----------------------------------------------------------------------- */
  const crestStack = document.createElement('div');
  crestStack.className = 'gv-crest-stack';
  crestStack.innerHTML = `
    <div class="gv-crest gv-parchment" role="banner">
      ${ICONS.crest()}
      <div class="gv-crest-copy">
        <span class="gv-crest-title">Alpenglow Village</span>
        <span class="gv-crest-subtitle">Hand-Baked Diorama</span>
      </div>
    </div>
    <button type="button" class="gv-overview-btn gv-parchment is-hidden" aria-label="Return to village overview">
      ${ICONS.overview(14)}
      <span>Overview</span>
    </button>
  `;
  container.appendChild(crestStack);

  const overviewBtn = crestStack.querySelector('.gv-overview-btn') as HTMLButtonElement;
  overviewBtn.addEventListener('click', () => {
    callbacks.onResetCamera();
  });

  /* -----------------------------------------------------------------------
     2. Toast Ribbon
     ----------------------------------------------------------------------- */
  const toastEl = document.createElement('div');
  toastEl.className = 'gv-toast';
  toastEl.setAttribute('role', 'status');
  toastEl.setAttribute('aria-live', 'polite');
  container.appendChild(toastEl);

  /* -----------------------------------------------------------------------
     3. Explore Mode Hover Pill
     ----------------------------------------------------------------------- */
  const hoverPill = document.createElement('div');
  hoverPill.className = 'gv-hover-pill';
  hoverPill.innerHTML = `<span class="gv-hover-pill-dot"></span><span class="gv-hover-pill-text"></span>`;
  container.appendChild(hoverPill);
  const hoverPillText = hoverPill.querySelector('.gv-hover-pill-text') as HTMLSpanElement;

  /* -----------------------------------------------------------------------
     4. Right-Side Baker's Card (Explore Mode)
     ----------------------------------------------------------------------- */
  const bakersCard = document.createElement('aside');
  bakersCard.className = 'gv-bakers-card gv-parchment is-closed';
  bakersCard.setAttribute('aria-label', "Baker's Card");
  bakersCard.innerHTML = `
    <div class="gv-card-top">
      <span class="gv-card-eyebrow"></span>
      <button type="button" class="gv-card-close" aria-label="Close landmark card">
        ${ICONS.close(16)}
      </button>
    </div>
    <h2 class="gv-card-title"></h2>
    <p class="gv-card-subtitle"></p>
    <div class="gv-card-rule"></div>
    <p class="gv-card-desc"></p>
    <div class="gv-card-notes">
      <div class="gv-card-notes-head">
        <span class="gv-card-notes-label">Baker’s Notes</span>
        <span class="gv-card-stamp"></span>
      </div>
      <ul class="gv-card-ingredients"></ul>
    </div>
    <button type="button" class="gv-card-action">
      ${ICONS.sparkle(15)}
      <span class="gv-card-action-label"></span>
    </button>
  `;
  container.appendChild(bakersCard);

  const cardEyebrow = bakersCard.querySelector('.gv-card-eyebrow') as HTMLSpanElement;
  const cardCloseBtn = bakersCard.querySelector('.gv-card-close') as HTMLButtonElement;
  const cardTitle = bakersCard.querySelector('.gv-card-title') as HTMLHeadingElement;
  const cardSubtitle = bakersCard.querySelector('.gv-card-subtitle') as HTMLParagraphElement;
  const cardDesc = bakersCard.querySelector('.gv-card-desc') as HTMLParagraphElement;
  const cardStamp = bakersCard.querySelector('.gv-card-stamp') as HTMLSpanElement;
  const cardIngredients = bakersCard.querySelector('.gv-card-ingredients') as HTMLUListElement;
  const cardActionBtn = bakersCard.querySelector('.gv-card-action') as HTMLButtonElement;
  const cardActionLabel = bakersCard.querySelector('.gv-card-action-label') as HTMLSpanElement;

  cardCloseBtn.addEventListener('click', () => {
    callbacks.onCloseLandmark();
  });

  cardActionBtn.addEventListener('click', () => {
    if (!activeLandmark) return;
    callbacks.onLandmarkAction(activeLandmark.id);
  });

  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && currentMode === 'explore' && activeLandmark !== null) {
      callbacks.onCloseLandmark();
    }
  });

  /* -----------------------------------------------------------------------
     5. Bottom Stack: Pastry Tray (Decorate) + Baker's Dock
     ----------------------------------------------------------------------- */
  const bottomStack = document.createElement('div');
  bottomStack.className = 'gv-bottom-stack';

  // Pastry Tray
  const pastryTray = document.createElement('div');
  pastryTray.className = 'gv-pastry-tray gv-parchment is-hidden';
  pastryTray.setAttribute('aria-label', 'Pastry decoration tray');
  pastryTray.innerHTML = `
    <div class="gv-tray-header">
      <span class="gv-tray-hint">Click snow to place · Drag to orbit</span>
      <div class="gv-tray-tools">
        <span class="gv-tray-count">0 placed</span>
        <button type="button" class="gv-tray-util-btn" data-action="undo" disabled>
          ${ICONS.undo(13)}
          <span>Undo</span>
        </button>
        <button type="button" class="gv-tray-util-btn" data-action="clear" disabled>
          ${ICONS.clear(13)}
          <span>Clear</span>
        </button>
      </div>
    </div>
    <div class="gv-tray-items" role="radiogroup" aria-label="Decoration props">
      ${DECOR_ITEMS.map(
        (item) => `
          <button
            type="button"
            class="gv-prop-btn${item.kind === currentDecorKind ? ' is-active' : ''}"
            data-decor-kind="${item.kind}"
            role="radio"
            aria-checked="${item.kind === currentDecorKind ? 'true' : 'false'}"
          >
            ${decorPropIcon(item.kind)}
            <span>${item.label}</span>
          </button>
        `
      ).join('')}
    </div>
  `;
  bottomStack.appendChild(pastryTray);

  const trayCountEl = pastryTray.querySelector('.gv-tray-count') as HTMLSpanElement;
  const trayUndoBtn = pastryTray.querySelector('[data-action="undo"]') as HTMLButtonElement;
  const trayClearBtn = pastryTray.querySelector('[data-action="clear"]') as HTMLButtonElement;
  const propButtons = Array.from(
    pastryTray.querySelectorAll<HTMLButtonElement>('.gv-prop-btn')
  );

  trayUndoBtn.addEventListener('click', () => callbacks.onUndoDecor());
  trayClearBtn.addEventListener('click', () => callbacks.onClearDecor());

  const selectDecorKind = (kind: DecorKind): void => {
    currentDecorKind = kind;
    for (const btn of propButtons) {
      const active = btn.dataset.decorKind === kind;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    }
  };

  for (const btn of propButtons) {
    btn.addEventListener('click', () => {
      const kind = btn.dataset.decorKind as DecorKind | undefined;
      if (!kind) return;
      selectDecorKind(kind);
      callbacks.onSelectDecorKind(kind);
    });
  }

  // Baker's Dock
  const dock = document.createElement('nav');
  dock.className = 'gv-dock gv-parchment';
  dock.setAttribute('aria-label', "Baker's Dock");
  dock.innerHTML = `
    <div class="gv-seg-group" role="tablist" aria-label="Village mode">
      <button type="button" class="gv-dock-btn is-active" data-mode="explore" role="tab" aria-selected="true">
        ${ICONS.explore(15)}
        <span>Explore</span>
      </button>
      <button type="button" class="gv-dock-btn" data-mode="decorate" role="tab" aria-selected="false">
        ${ICONS.decorate(15)}
        <span>Decorate</span>
      </button>
      <button type="button" class="gv-dock-btn" data-mode="game" role="tab" aria-selected="false">
        ${ICONS.game(15)}
        <span>Cocoa Delivery</span>
      </button>
    </div>
    <span class="gv-dock-divider" aria-hidden="true"></span>
    <div class="gv-seg-group" role="group" aria-label="Lighting mood">
      <button type="button" class="gv-dock-btn gv-mood-btn is-active" data-mood="dusk" aria-pressed="true">
        ${ICONS.dusk(14)}
        <span>Dusk</span>
      </button>
      <button type="button" class="gv-dock-btn gv-mood-btn" data-mood="night" aria-pressed="false">
        ${ICONS.night(14)}
        <span>Night</span>
      </button>
      <button type="button" class="gv-dock-btn gv-mood-btn" data-mood="morning" aria-pressed="false">
        ${ICONS.morning(14)}
        <span>Morning</span>
      </button>
    </div>
    <button type="button" class="gv-dock-utility" data-action="snow" aria-label="Cycle snowfall intensity">
      ${ICONS.snowflake(14)}
      <span class="gv-snow-label">Flurry</span>
    </button>
    <button type="button" class="gv-dock-utility is-icon-only" data-action="mute" aria-label="Toggle sound" aria-pressed="false" title="Toggle sound">
      ${ICONS.soundOn(16)}
    </button>
  `;
  bottomStack.appendChild(dock);
  container.appendChild(bottomStack);

  const modeButtons = Array.from(
    dock.querySelectorAll<HTMLButtonElement>('[data-mode]')
  );
  const moodButtons = Array.from(
    dock.querySelectorAll<HTMLButtonElement>('[data-mood]')
  );
  const snowBtn = dock.querySelector('[data-action="snow"]') as HTMLButtonElement;
  const snowLabel = dock.querySelector('.gv-snow-label') as HTMLSpanElement;
  const muteBtn = dock.querySelector('[data-action="mute"]') as HTMLButtonElement;

  for (const btn of modeButtons) {
    btn.addEventListener('click', () => {
      const nextMode = btn.dataset.mode as AppMode | undefined;
      if (!nextMode) return;
      if (nextMode !== currentMode) {
        setMode(nextMode);
        callbacks.onModeChange(nextMode);
      }
    });
  }

  for (const btn of moodButtons) {
    btn.addEventListener('click', () => {
      const nextMood = btn.dataset.mood as VillageMood | undefined;
      if (!nextMood) return;
      setMood(nextMood);
      callbacks.onMoodChange(nextMood);
    });
  }

  snowBtn.addEventListener('click', () => {
    const idx = SNOW_ORDER.indexOf(currentSnow);
    const nextSnow = SNOW_ORDER[(idx + 1) % SNOW_ORDER.length];
    setSnow(nextSnow);
    callbacks.onSnowChange(nextSnow);
  });

  muteBtn.addEventListener('click', () => {
    callbacks.onMuteToggle();
  });

  /* -----------------------------------------------------------------------
     6. Game Mode HUD: Top Delivery Bar, Control Hint, Off-Screen Beacon, Receipt
     ----------------------------------------------------------------------- */
  const gameBar = document.createElement('div');
  gameBar.className = 'gv-game-bar gv-parchment';
  gameBar.setAttribute('aria-label', 'Cocoa Delivery status');
  gameBar.innerHTML = `
    <div class="gv-game-timer">
      ${ICONS.clock(15)}
      <span class="gv-game-mono gv-timer-val">0:60</span>
    </div>
    <div class="gv-game-stat">
      <span class="gv-game-stat-label">Score</span>
      <span class="gv-game-mono gv-score-val">0</span>
    </div>
    <div class="gv-game-stat">
      ${ICONS.cocoaMug(15)}
      <span class="gv-game-mono gv-deliveries-val">0</span>
    </div>
    <span class="gv-game-combo is-hidden">x2</span>
    <span class="gv-game-boost is-hidden">
      ${ICONS.peppermint(14)}
      <span>Boost</span>
      <span class="gv-game-mono gv-boost-val">3.0s</span>
    </span>
    <div class="gv-game-dest">
      <span class="gv-game-dest-prefix">Deliver to:</span>
      <span class="gv-game-dest-name">Zuckerhaus Bakery</span>
    </div>
    <button type="button" class="gv-game-exit">
      ${ICONS.exit(14)}
      <span>Exit</span>
    </button>
  `;
  container.appendChild(gameBar);

  const gameTimerWrap = gameBar.querySelector('.gv-game-timer') as HTMLDivElement;
  const gameTimerVal = gameBar.querySelector('.gv-timer-val') as HTMLSpanElement;
  const gameScoreVal = gameBar.querySelector('.gv-score-val') as HTMLSpanElement;
  const gameDeliveriesVal = gameBar.querySelector('.gv-deliveries-val') as HTMLSpanElement;
  const gameComboEl = gameBar.querySelector('.gv-game-combo') as HTMLSpanElement;
  const gameBoostEl = gameBar.querySelector('.gv-game-boost') as HTMLSpanElement;
  const gameBoostVal = gameBar.querySelector('.gv-boost-val') as HTMLSpanElement;
  const gameDestName = gameBar.querySelector('.gv-game-dest-name') as HTMLSpanElement;
  const gameExitBtn = gameBar.querySelector('.gv-game-exit') as HTMLButtonElement;

  gameExitBtn.addEventListener('click', () => {
    callbacks.onExitGame();
  });

  const gameHint = document.createElement('div');
  gameHint.className = 'gv-game-hint';
  gameHint.textContent = 'WASD / Arrows · or Click & Drag Snow to Steer';
  container.appendChild(gameHint);

  const beaconPill = document.createElement('div');
  beaconPill.className = 'gv-beacon-pill';
  beaconPill.innerHTML = `
    <span class="gv-beacon-arrow-wrap">${ICONS.compassArrow(15)}</span>
    <span class="gv-beacon-label"></span>
  `;
  container.appendChild(beaconPill);
  const beaconArrowWrap = beaconPill.querySelector('.gv-beacon-arrow-wrap') as HTMLSpanElement;
  const beaconLabel = beaconPill.querySelector('.gv-beacon-label') as HTMLSpanElement;

  // Baker's Receipt End Screen
  const receiptBackdrop = document.createElement('div');
  receiptBackdrop.className = 'gv-receipt-backdrop';
  receiptBackdrop.setAttribute('role', 'dialog');
  receiptBackdrop.setAttribute('aria-modal', 'true');
  receiptBackdrop.setAttribute('aria-labelledby', 'gv-receipt-heading');
  receiptBackdrop.innerHTML = `
    <div class="gv-receipt">
      <div class="gv-receipt-inner">
        <div class="gv-receipt-header">
          <div class="gv-receipt-kicker">Alpenglow Patisserie · Ledger</div>
          <h2 id="gv-receipt-heading" class="gv-receipt-title">Baker’s Receipt</h2>
          <p class="gv-receipt-sub">Freshly delivered across the village square</p>
          <span class="gv-receipt-stamp is-hidden">NEW RECORD</span>
        </div>
        <div class="gv-receipt-rule"></div>
        <div class="gv-receipt-rows">
          <div class="gv-receipt-row is-total">
            <span class="gv-receipt-row-label">Final Score</span>
            <span class="gv-receipt-row-dots" aria-hidden="true"></span>
            <span class="gv-receipt-row-val gv-rec-score">0</span>
          </div>
          <div class="gv-receipt-row">
            <span class="gv-receipt-row-label">Deliveries Made</span>
            <span class="gv-receipt-row-dots" aria-hidden="true"></span>
            <span class="gv-receipt-row-val gv-rec-deliveries">0</span>
          </div>
          <div class="gv-receipt-row">
            <span class="gv-receipt-row-label">Best Combo</span>
            <span class="gv-receipt-row-dots" aria-hidden="true"></span>
            <span class="gv-receipt-row-val gv-rec-combo">x1</span>
          </div>
          <div class="gv-receipt-row">
            <span class="gv-receipt-row-label">Personal Best</span>
            <span class="gv-receipt-row-dots" aria-hidden="true"></span>
            <span class="gv-receipt-row-val gv-rec-best">0</span>
          </div>
        </div>
        <div class="gv-receipt-rule"></div>
        <div class="gv-receipt-actions">
          <button type="button" class="gv-receipt-primary" data-action="replay">
            ${ICONS.replay(15)}
            <span>Bake Another Run</span>
          </button>
          <button type="button" class="gv-receipt-secondary" data-action="back">
            <span>Back to Village</span>
          </button>
        </div>
      </div>
    </div>
  `;
  container.appendChild(receiptBackdrop);

  const recStamp = receiptBackdrop.querySelector('.gv-receipt-stamp') as HTMLSpanElement;
  const recScore = receiptBackdrop.querySelector('.gv-rec-score') as HTMLSpanElement;
  const recDeliveries = receiptBackdrop.querySelector('.gv-rec-deliveries') as HTMLSpanElement;
  const recCombo = receiptBackdrop.querySelector('.gv-rec-combo') as HTMLSpanElement;
  const recBest = receiptBackdrop.querySelector('.gv-rec-best') as HTMLSpanElement;
  const recReplayBtn = receiptBackdrop.querySelector('[data-action="replay"]') as HTMLButtonElement;
  const recBackBtn = receiptBackdrop.querySelector('[data-action="back"]') as HTMLButtonElement;

  recReplayBtn.addEventListener('click', () => {
    callbacks.onStartGame();
  });

  recBackBtn.addEventListener('click', () => {
    callbacks.onExitGame();
  });

  /* -----------------------------------------------------------------------
     Controller Helpers & Public Methods
     ----------------------------------------------------------------------- */
  const syncLandmarkCardVisibility = (): void => {
    const visible = currentMode === 'explore' && activeLandmark !== null;
    bakersCard.classList.toggle('is-open', visible);
    bakersCard.classList.toggle('is-closed', !visible);
    overviewBtn.classList.toggle('is-hidden', !visible);
  };

  const setMode = (mode: AppMode): void => {
    currentMode = mode;
    container.dataset.mode = mode;

    for (const btn of modeButtons) {
      const active = btn.dataset.mode === mode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    }

    const isGame = mode === 'game';
    crestStack.classList.toggle('is-hidden', isGame);
    bottomStack.classList.toggle('is-hidden', isGame);
    pastryTray.classList.toggle('is-hidden', mode !== 'decorate');

    if (mode !== 'explore') {
      hoverPill.classList.remove('is-visible');
    }

    if (!isGame) {
      gameBar.classList.remove('is-visible');
      gameHint.classList.remove('is-visible');
      beaconPill.classList.remove('is-visible');
      receiptBackdrop.classList.remove('is-open');
    } else {
      gameBar.classList.add('is-visible');
    }

    syncLandmarkCardVisibility();
  };

  const setMood = (mood: VillageMood): void => {
    currentMood = mood;
    for (const btn of moodButtons) {
      const active = btn.dataset.mood === mood;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
  };

  const setSnow = (intensity: SnowIntensity): void => {
    currentSnow = intensity;
    snowLabel.textContent = SNOW_LABELS[intensity];
    snowBtn.title = `Snowfall: ${SNOW_LABELS[intensity]} (click to cycle)`;
  };

  const setMuted = (muted: boolean): void => {
    currentMuted = muted;
    muteBtn.classList.toggle('is-muted', muted);
    muteBtn.setAttribute('aria-pressed', muted ? 'true' : 'false');
    muteBtn.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
    muteBtn.title = muted ? 'Sound muted (click to unmute)' : 'Sound on (click to mute)';
    muteBtn.innerHTML = muted ? ICONS.soundOff(16) : ICONS.soundOn(16);
  };

  const setDecorCount = (count: number): void => {
    currentDecorCount = Math.max(0, Math.floor(count));
    trayCountEl.textContent = `${currentDecorCount} placed`;
    const empty = currentDecorCount === 0;
    trayUndoBtn.disabled = empty;
    trayClearBtn.disabled = empty;
  };

  const showLandmark = (landmark: LandmarkInfo | null): void => {
    activeLandmark = landmark;

    if (landmark) {
      const lore = BAKERS_LORE[landmark.id as LandmarkId];
      cardEyebrow.textContent = lore.eyebrow;
      cardTitle.textContent = landmark.name;
      cardSubtitle.textContent = landmark.subtitle;
      cardDesc.textContent = lore.description;
      cardStamp.textContent = lore.bakeStamp;

      cardIngredients.innerHTML = '';
      for (const ingredient of lore.ingredients) {
        const li = document.createElement('li');
        li.textContent = ingredient;
        cardIngredients.appendChild(li);
      }

      cardActionLabel.textContent = landmark.actionLabel || lore.defaultActionLabel;
    }

    syncLandmarkCardVisibility();
  };

  const setHoverLabel = (label: string | null, x?: number, y?: number): void => {
    if (!label || currentMode !== 'explore') {
      hoverPill.classList.remove('is-visible');
      return;
    }

    hoverPillText.textContent = label;
    hoverPill.classList.add('is-visible');

    if (typeof x === 'number' && typeof y === 'number') {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const pillWidth = hoverPill.offsetWidth || 160;
      const pillHeight = hoverPill.offsetHeight || 32;
      const clampedX = Math.max(
        12 + pillWidth * 0.5,
        Math.min(vw - 12 - pillWidth * 0.5, x)
      );
      const clampedY = Math.max(
        16 + pillHeight,
        Math.min(vh - 16, y - 18)
      );
      hoverPill.style.transform = `translate3d(${Math.round(clampedX - pillWidth * 0.5)}px, ${Math.round(clampedY - pillHeight)}px, 0)`;
    }
  };

  const updateGame = (snapshot: GameSnapshot): void => {
    const isPlaying = currentMode === 'game' && snapshot.status === 'playing';
    const isFinished = currentMode === 'game' && snapshot.status === 'finished';

    gameBar.classList.toggle('is-visible', isPlaying);
    gameHint.classList.toggle('is-visible', isPlaying);

    gameTimerVal.textContent = formatTimer(snapshot.timeLeft);
    gameTimerWrap.classList.toggle(
      'is-urgent',
      isPlaying && snapshot.timeLeft <= 10 && snapshot.timeLeft > 0
    );

    gameScoreVal.textContent = snapshot.score.toLocaleString();
    gameDeliveriesVal.textContent = String(snapshot.deliveries);

    if (snapshot.combo > 1) {
      gameComboEl.textContent = `x${snapshot.combo}`;
      gameComboEl.classList.remove('is-hidden');
    } else {
      gameComboEl.classList.add('is-hidden');
    }

    if (snapshot.boostRemaining > 0.05) {
      gameBoostVal.textContent = `${snapshot.boostRemaining.toFixed(1)}s`;
      gameBoostEl.classList.remove('is-hidden');
    } else {
      gameBoostEl.classList.add('is-hidden');
    }

    gameDestName.textContent = snapshot.activeTargetName || 'Village Square';

    // Off-screen compass arrow
    const screenPos = snapshot.targetScreenPos;
    if (isPlaying && screenPos && !screenPos.onScreen) {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const cx = vw * 0.5;
      const cy = vh * 0.5;
      const { px, py } = resolveScreenPoint(screenPos, vw, vh);

      let dx = px - cx;
      let dy = py - cy;
      if (Math.abs(dx) < 1e-3 && Math.abs(dy) < 1e-3) {
        dy = 1;
      }

      const angle = Math.atan2(dy, dx);
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);

      const pillW = beaconPill.offsetWidth || 156;
      const pillH = beaconPill.offsetHeight || 34;
      const padX = Math.max(24, pillW * 0.5 + 16);
      const padTop = 86 + pillH * 0.5;
      const padBottom = 68 + pillH * 0.5;

      const halfW = Math.max(40, vw * 0.5 - padX);
      const maxUp = Math.max(40, cy - padTop);
      const maxDown = Math.max(40, vh - cy - padBottom);

      const tx = Math.abs(cosA) > 1e-4 ? halfW / Math.abs(cosA) : Number.POSITIVE_INFINITY;
      const ty =
        Math.abs(sinA) > 1e-4
          ? (sinA < 0 ? maxUp : maxDown) / Math.abs(sinA)
          : Number.POSITIVE_INFINITY;
      const dist = Math.min(tx, ty);

      const bx = cx + cosA * dist;
      const by = cy + sinA * dist;

      beaconLabel.textContent = snapshot.activeTargetName || 'Next Porch';
      beaconArrowWrap.style.transform = `rotate(${angle}rad)`;
      beaconPill.style.transform = `translate3d(${Math.round(bx - pillW * 0.5)}px, ${Math.round(by - pillH * 0.5)}px, 0)`;
      beaconPill.classList.add('is-visible');
    } else {
      beaconPill.classList.remove('is-visible');
    }

    // Baker's Receipt modal
    if (isFinished) {
      recScore.textContent = snapshot.score.toLocaleString();
      recDeliveries.textContent = String(snapshot.deliveries);
      recCombo.textContent = `x${Math.max(1, snapshot.maxCombo)}`;
      recBest.textContent = snapshot.highScore.toLocaleString();
      recStamp.classList.toggle('is-hidden', !snapshot.isNewHighScore);
      receiptBackdrop.classList.add('is-open');
    } else {
      receiptBackdrop.classList.remove('is-open');
    }
  };

  const showToast = (message: string): void => {
    if (!message) return;
    toastEl.textContent = message;
    toastEl.classList.add('is-visible');

    if (toastTimer !== null) {
      window.clearTimeout(toastTimer);
    }
    toastTimer = window.setTimeout(() => {
      toastEl.classList.remove('is-visible');
      toastTimer = null;
    }, 2400);
  };

  // Initialize visual defaults cleanly
  setMode(currentMode);
  setMood(currentMood);
  setSnow(currentSnow);
  setMuted(currentMuted);
  setDecorCount(currentDecorCount);

  return {
    setMode,
    setMood,
    setSnow,
    setMuted,
    setDecorCount,
    showLandmark,
    setHoverLabel,
    updateGame,
    showToast
  };
}
