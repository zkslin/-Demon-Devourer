// 8-Way Multi-Directional HD-2D Sprite Bank for the hooded Ironclad Swordsman
// Covers: Back-Right, Back-Left, Back-Center, Front, Front-Diagonal Slash, Side-Right, and Side-Left

const BACK_RIGHT_URLS = [
  '/assets/aistudio/frame_000_517a03f5.png', // 0: ready idle
  '/assets/aistudio/frame_002_776a515d.png', // 1: walk step
  '/assets/aistudio/frame_004_f5599e89.png', // 2: windup (blade raised)
  '/assets/aistudio/frame_003_834daa17.png', // 3: active cyan slash
  '/assets/aistudio/frame_005_9a14cf66.png', // 4: follow-through
  '/assets/aistudio/frame_006_7778fddb.png', // 5: recovery
  '/assets/aistudio/frame_000_b1121aff.png', // 6: alt windup / high guard up-right
  '/assets/aistudio/frame_001_742590c5.png', // 7: overhead cyan sweep right
] as const;

const BACK_LEFT_URLS = [
  '/assets/aistudio/frame_005_b7b17f74.png', // 0: ready idle
  '/assets/aistudio/frame_006_bdbaaa95.png', // 1: walk step
  '/assets/aistudio/frame_001_d938d91c.png', // 2: windup (extended blade up-left)
  '/assets/aistudio/frame_002_fb9466b0.png', // 3: active cyan sweep 1
  '/assets/aistudio/frame_003_f93e82fc.png', // 4: active cyan sweep 2
  '/assets/aistudio/frame_004_2e1ff552.png', // 5: recovery
  '/assets/aistudio/frame_000_459c6478.png', // 6: crouched guard
] as const;

const BACK_CENTER_URLS = [
  '/assets/aistudio/frame_000_540b7f99.png', // 0: ready idle
  '/assets/aistudio/frame_001_307c9114.png', // 1: active slash 1
  '/assets/aistudio/frame_002_4d0c8d80.png', // 2: active slash 2
  '/assets/aistudio/frame_003_2b2cf10a.png', // 3: active slash 3
  '/assets/aistudio/frame_004_4eecd8c2.png', // 4: recovery 1
  '/assets/aistudio/frame_005_cf11c7a5.png', // 5: windup
  '/assets/aistudio/frame_006_6e804f07.png', // 6: recovery 2
  '/assets/aistudio/frame_007_41b9e049.png', // 7: walk cloak
] as const;

const FRONT_URLS = [
  '/assets/aistudio/frame_000_81cf02b8.png', // 0: ready idle
  '/assets/aistudio/frame_001_4350bf2c.png', // 1: walk step 1
  '/assets/aistudio/frame_002_92836729.png', // 2: walk step 2
  '/assets/aistudio/frame_003_a88f40ac.png', // 3: active silver crescent slash (Heavy / L3 finisher)
  '/assets/aistudio/frame_004_f1b53846.png', // 4: heavy windup
  '/assets/aistudio/frame_005_f9ee6ebd.png', // 5: heavy follow-through
  '/assets/aistudio/frame_006_d8b278d8.png', // 6: heavy recovery
  '/assets/aistudio/frame_007_8e2bc3b5.png', // 7: guard ready
] as const;

const FRONT_DIAGONAL_SLASH_URLS = [
  '/assets/aistudio/frame_000_9cf40c77.png', // 0: windup 1 (blade forward-left)
  '/assets/aistudio/frame_001_e01adc9c.png', // 1: windup 2 (blade raised)
  '/assets/aistudio/frame_002_0a062719.png', // 2: active 1 (cyan-white upper crescent)
  '/assets/aistudio/frame_003_2ca17e06.png', // 3: active 2 (wide sweeping cyan-white crescent)
  '/assets/aistudio/frame_004_b9f6bb24.png', // 4: follow-through 1 (fading cyan ground ring)
  '/assets/aistudio/frame_005_f7eace58.png', // 5: follow-through 2 (trailing cyan spark)
  '/assets/aistudio/frame_006_5d795a6b.png', // 6: recovery 1 (low stance)
  '/assets/aistudio/frame_007_45f9b37b.png', // 7: recovery 2 / ready stance
] as const;

const SIDE_URLS = [
  '/assets/aistudio/frame_000_c2b8df47.png', // 0: windup front-right
  '/assets/aistudio/frame_001_fdf3f2b5.png', // 1: active cyan slash front-right
  '/assets/aistudio/frame_002_3566e345.png', // 2: follow-through front-right
] as const;

const RUN_SIDE_URLS = [
  '/assets/aistudio/frame_000_3c39ea52.png', // 0: full stride extension
  '/assets/aistudio/frame_001_c11b1ce4.png', // 1: passing knee lift
  '/assets/aistudio/frame_002_8a6ada2c.png', // 2: contact foot down
  '/assets/aistudio/frame_003_b1d3fa43.png', // 3: opposite stride forward
  '/assets/aistudio/frame_004_8202f6e1.png', // 4: full push-off stride
  '/assets/aistudio/frame_005_25494698.png', // 5: mid-pass opposite swing
  '/assets/aistudio/frame_006_28ab1cf4.png', // 6: gathering step
  '/assets/aistudio/frame_007_ef8b6ff3.png', // 7: push-off loop back
] as const;

const RUN_BACK_URLS = [
  '/assets/aistudio/frame_000_72883eaa.png', // 0: right foot back push, cloak flare
  '/assets/aistudio/frame_001_07c7b65c.png', // 1: left stride forward, cape wings out
  '/assets/aistudio/frame_002_9132ffce.png', // 2: right knee lift, cloak billowing
  '/assets/aistudio/frame_003_876293c3.png', // 3: mid-stride right leg drive
  '/assets/aistudio/frame_004_0f5fd865.png', // 4: left leg drive, cloak sweeps left
  '/assets/aistudio/frame_005_663675e3.png', // 5: opposite arm/cape swing
  '/assets/aistudio/frame_006_7142bbe1.png', // 6: recovery stride
  '/assets/aistudio/frame_007_999ba3eb.png', // 7: gathering transition back to 0
] as const;

const RUN_BACK_RIGHT_URLS = [
  '/assets/aistudio/frame_000_b2bdbdd6.png', // 0: right knee lift / contact NE
  '/assets/aistudio/frame_001_64113ac8.png', // 1: push-off cloak trailing NE
  '/assets/aistudio/frame_002_d0999286.png', // 2: mid-stride gathering NE
  '/assets/aistudio/frame_003_96347cf5.png', // 3: extended stride NE
  '/assets/aistudio/frame_004_930af79f.png', // 4: push-off stride NE
  '/assets/aistudio/frame_005_f8c883d0.png', // 5: knee drive NE
  '/assets/aistudio/frame_006_045e75c6.png', // 6: full dash stride NE
  '/assets/aistudio/frame_007_13d2ddd3.png', // 7: follow-through stride loop NE
] as const;

const RUN_BACK_LEFT_URLS = [
  '/assets/aistudio/frame_000_2ea93ebe.png', // 0: right foot lift, cape sweep right NW
  '/assets/aistudio/frame_001_6abcecaa.png', // 1: mid-stride contact NW
  '/assets/aistudio/frame_002_28df966a.png', // 2: gathering stride NW
  '/assets/aistudio/frame_003_f3aa2102.png', // 3: push-off stride NW
  '/assets/aistudio/frame_004_fedc0815.png', // 4: full stride extension NW
  '/assets/aistudio/frame_005_f26a7250.png', // 5: knee drive NW
  '/assets/aistudio/frame_006_9ad5557d.png', // 6: passing step NW
  '/assets/aistudio/frame_007_7b7d5ff1.png', // 7: stride loop transition NW
] as const;

const RUN_FRONT_URLS = [
  '/assets/aistudio/frame_000_85bad51a.png', // 0: right arm forward stride South
  '/assets/aistudio/frame_001_914d65bc.png', // 1: cloak wings flared full stride South
  '/assets/aistudio/frame_002_3ffa5c5a.png', // 2: left arm forward push South
  '/assets/aistudio/frame_003_208cb173.png', // 3: mid-stride drive South
  '/assets/aistudio/frame_004_a49c4850.png', // 4: opposite stride extension South
  '/assets/aistudio/frame_005_9095d505.png', // 5: gathering step South
  '/assets/aistudio/frame_006_150e08a4.png', // 6: opposite knee drive South
  '/assets/aistudio/frame_007_70be0d7c.png', // 7: cloak flare transition South
] as const;

const RUN_FRONT_RIGHT_URLS = [
  '/assets/aistudio/frame_000_e22fb6e9.png', // 0: full push-off stride SE
  '/assets/aistudio/frame_001_9dbba69d.png', // 1: knee lift stride SE
  '/assets/aistudio/frame_002_7fe52c7f.png', // 2: contact stride SE
  '/assets/aistudio/frame_003_f32444f3.png', // 3: mid-pass stride SE
  '/assets/aistudio/frame_004_ba8fa51b.png', // 4: push-off drive SE
  '/assets/aistudio/frame_005_c1fc859c.png', // 5: full lean dash stride SE
  '/assets/aistudio/frame_006_88747655.png', // 6: passing step SE
  '/assets/aistudio/frame_007_01578044.png', // 7: extended push-off loop SE
] as const;

const RUN_FRONT_LEFT_URLS = [
  '/assets/aistudio/frame_000_ba559419.png', // 0: extended stride SW
  '/assets/aistudio/frame_001_fe5e2855.png', // 1: knee lift stride SW
  '/assets/aistudio/frame_002_52d37bb5.png', // 2: gathering step SW
  '/assets/aistudio/frame_003_951bedc7.png', // 3: mid-pass stride SW
  '/assets/aistudio/frame_004_81ee20f0.png', // 4: full stride extension SW
  '/assets/aistudio/frame_005_5222339b.png', // 5: push-off drive SW
  '/assets/aistudio/frame_006_134a4780.png', // 6: passing step SW
  '/assets/aistudio/frame_007_b0576c0a.png', // 7: low dash lean loop SW
] as const;

const RUN_SIDE_LEFT_URLS = [
  '/assets/aistudio/frame_000_8f4bbf1d.png', // 0: extended push-off stride West
  '/assets/aistudio/frame_001_35373f9f.png', // 1: knee drive West
  '/assets/aistudio/frame_002_141db177.png', // 2: full dash lunge stride West
  '/assets/aistudio/frame_003_1111b8e5.png', // 3: mid-pass stride West
  '/assets/aistudio/frame_004_117aa57a.png', // 4: contact step West
  '/assets/aistudio/frame_005_7b640a5b.png', // 5: extended opposite stride West
  '/assets/aistudio/frame_006_c4c97b08.png', // 6: gathering step West
  '/assets/aistudio/frame_007_9ad167cd.png', // 7: push-off loop West
] as const;

const SIDE_LEFT_URLS = [
  '/assets/aistudio/frame_005_07e7685c.png', // 0: ready idle left
  '/assets/aistudio/frame_006_c53dfce8.png', // 1: walk step 1 left
  '/assets/aistudio/frame_007_f0a8eb7b.png', // 2: walk step 2 / dodge lean left
  '/assets/aistudio/frame_000_7c25b867.png', // 3: windup 1 (dagger raised vertically)
  '/assets/aistudio/frame_001_bd86499d.png', // 4: windup 2 (cyan blade glint raised)
  '/assets/aistudio/frame_002_c80efd3b.png', // 5: active 1 (downward-left cyan crescent)
  '/assets/aistudio/frame_003_01eef8f5.png', // 6: active 2 (low sweeping cyan arc)
  '/assets/aistudio/frame_004_47788e73.png', // 7: follow-through (lunge spark trail)
  '/assets/aistudio/frame_005_ea9e908a.png', // 8: recovery 1 (crouched lunge guard)
  '/assets/aistudio/frame_006_4991814b.png', // 9: recovery 2 (rising guard)
  '/assets/aistudio/frame_007_b85da86a.png', // 10: recovery 3 (balanced guard)
  '/assets/aistudio/frame_008_a86d300e.png', // 11: combat stance (dagger ready)
  '/assets/aistudio/frame_009_4311255e.png', // 12: guard ready front-left
  '/assets/aistudio/frame_010_305774b3.png', // 13: thrust / blade horizontal forward-left
  '/assets/aistudio/frame_002_8fdf4c8f.png', // 14: alt combo wide downward-left cyan sweep
  '/assets/aistudio/frame_003_c1bd54d4.png', // 15: alt follow-through left
  '/assets/aistudio/frame_004_84b0ff34.png', // 16: alt recovery left
] as const;

const DEATH_SHEET_URL = '/assets/aistudio/death_spritesheet_e7b846a0.png';
export const DEATH_COLS = 17;
export const DEATH_ROWS = 8;
const DEATH_CELL_SIZE = 256;

export type HeroPoseDir =
  | 'back_right'
  | 'back_left'
  | 'back'
  | 'front'
  | 'front_slash'
  | 'side'
  | 'side_left'
  | 'run_side'
  | 'run_back'
  | 'run_back_right'
  | 'run_back_left'
  | 'run_front'
  | 'run_front_right'
  | 'run_front_left'
  | 'run_side_left';

interface CachedSprite {
  img: HTMLImageElement;
  canvas: HTMLCanvasElement | null;
  ready: boolean;
}

const CACHED_DRAW_SIZE = 120; // Matches drawSize(60) * RENDER_SCALE(2) for crisp 1:1 blitting

function buildStabilizedSprite(img: HTMLImageElement, stabilizeRun: boolean): HTMLCanvasElement | null {
  if (typeof document === 'undefined' || img.naturalWidth <= 0 || img.naturalHeight <= 0) {
    return null;
  }

  let shiftX = 0;
  let shiftY = 0;

  if (stabilizeRun) {
    // Analyze opaque head region (y: 40..115 in 256px source) to lock head horizontally over ground shadow
    // while keeping cloak/limbs free to swing naturally, preventing sideways teleporting (e.g. SE/SW frames).
    const sampleCanvas = document.createElement('canvas');
    const sw = img.naturalWidth;
    const sh = img.naturalHeight;
    sampleCanvas.width = sw;
    sampleCanvas.height = sh;
    const sctx = sampleCanvas.getContext('2d', { willReadFrequently: true });
    if (sctx) {
      sctx.drawImage(img, 0, 0);
      const data = sctx.getImageData(0, 0, sw, sh).data;
      const headTop = Math.floor(sh * 0.16);
      const headBottom = Math.floor(sh * 0.45);
      let headSumX = 0;
      let headCount = 0;
      let maxOpaqueY = 0;

      for (let y = 0; y < sh; y++) {
        const rowOff = y * sw * 4;
        for (let x = 0; x < sw; x++) {
          const a = data[rowOff + x * 4 + 3];
          if (a > 120) {
            if (y > maxOpaqueY) maxOpaqueY = y;
            if (y >= headTop && y <= headBottom) {
              headSumX += x;
              headCount++;
            }
          }
        }
      }

      if (headCount > 50) {
        const headCX = headSumX / headCount;
        // Center head cleanly at canvas midpoint (sw / 2)
        shiftX = sw / 2 - headCX;
      }

      // Gently damp extreme foot-baseline drift toward canonical 83.2% height (~213px on 256px)
      // while preserving ~55% of the natural vertical running bounce.
      if (maxOpaqueY > 0) {
        const targetFootY = sh * 0.832;
        shiftY = (targetFootY - maxOpaqueY) * 0.45;
      }
    }
  }

  const out = document.createElement('canvas');
  out.width = CACHED_DRAW_SIZE;
  out.height = CACHED_DRAW_SIZE;
  const ctx = out.getContext('2d');
  if (!ctx) return null;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const scaleX = CACHED_DRAW_SIZE / img.naturalWidth;
  const scaleY = CACHED_DRAW_SIZE / img.naturalHeight;
  ctx.drawImage(
    img,
    shiftX * scaleX,
    shiftY * scaleY,
    CACHED_DRAW_SIZE,
    CACHED_DRAW_SIZE
  );
  return out;
}

const ASSET_BASE = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
function resolveAssetUrl(url: string): string {
  return url.startsWith('/') ? `${ASSET_BASE}${url.slice(1)}` : url;
}

class SpriteBank {
  private sets: Record<HeroPoseDir, CachedSprite[]> = {
    back_right: [],
    back_left: [],
    back: [],
    front: [],
    front_slash: [],
    side: [],
    side_left: [],
    run_side: [],
    run_back: [],
    run_back_right: [],
    run_back_left: [],
    run_front: [],
    run_front_right: [],
    run_front_left: [],
    run_side_left: [],
  };
  private loaded = false;
  private deathImg: HTMLImageElement | null = null;
  private deathReady = false;
  private deathCellCache = new Map<string, HTMLCanvasElement>();

  public ensureLoaded() {
    if (this.loaded || typeof window === 'undefined') return;
    this.loaded = true;
    const loadList = (urls: readonly string[], stabilizeRun = false): CachedSprite[] =>
      urls.map((src) => {
        const img = new Image();
        const entry: CachedSprite = { img, canvas: null, ready: false };
        const finalize = () => {
          if (entry.ready || img.naturalWidth <= 0) return;
          entry.canvas = buildStabilizedSprite(img, stabilizeRun);
          entry.ready = true;
        };
        img.onload = finalize;
        img.src = resolveAssetUrl(src);
        if (img.complete && img.naturalWidth > 0) {
          finalize();
        } else if (typeof img.decode === 'function') {
          img.decode().then(finalize).catch(() => {
            // onload will handle fallback
          });
        }
        return entry;
      });
    this.sets.back_right = loadList(BACK_RIGHT_URLS);
    this.sets.back_left = loadList(BACK_LEFT_URLS);
    this.sets.back = loadList(BACK_CENTER_URLS);
    this.sets.front = loadList(FRONT_URLS);
    this.sets.front_slash = loadList(FRONT_DIAGONAL_SLASH_URLS);
    this.sets.side = loadList(SIDE_URLS);
    this.sets.side_left = loadList(SIDE_LEFT_URLS);
    this.sets.run_side = loadList(RUN_SIDE_URLS, true);
    this.sets.run_back = loadList(RUN_BACK_URLS, true);
    this.sets.run_back_right = loadList(RUN_BACK_RIGHT_URLS, true);
    this.sets.run_back_left = loadList(RUN_BACK_LEFT_URLS, true);
    this.sets.run_front = loadList(RUN_FRONT_URLS, true);
    this.sets.run_front_right = loadList(RUN_FRONT_RIGHT_URLS, true);
    this.sets.run_front_left = loadList(RUN_FRONT_LEFT_URLS, true);
    this.sets.run_side_left = loadList(RUN_SIDE_LEFT_URLS, true);

    const dImg = new Image();
    const markDeathReady = () => {
      if (dImg.naturalWidth > 0) {
        this.deathReady = true;
      }
    };
    dImg.onload = markDeathReady;
    dImg.src = resolveAssetUrl(DEATH_SHEET_URL);
    if (dImg.complete && dImg.naturalWidth > 0) {
      markDeathReady();
    } else if (typeof dImg.decode === 'function') {
      dImg.decode().then(markDeathReady).catch(() => {
        // onload fallback
      });
    }
    this.deathImg = dImg;
  }

  public getDeathSprite(row: number, frame: number): HTMLCanvasElement | null {
    this.ensureLoaded();
    if (!this.deathImg || !this.deathReady || this.deathImg.naturalWidth <= 0) {
      return null;
    }
    const r = Math.max(0, Math.min(DEATH_ROWS - 1, Math.floor(row)));
    const f = Math.max(0, Math.min(DEATH_COLS - 1, Math.floor(frame)));
    const key = `${r}:${f}`;
    const cached = this.deathCellCache.get(key);
    if (cached) return cached;

    if (typeof document === 'undefined') return null;
    const cell = document.createElement('canvas');
    cell.width = CACHED_DRAW_SIZE;
    cell.height = CACHED_DRAW_SIZE;
    const ctx = cell.getContext('2d');
    if (!ctx) return null;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      this.deathImg,
      f * DEATH_CELL_SIZE,
      r * DEATH_CELL_SIZE,
      DEATH_CELL_SIZE,
      DEATH_CELL_SIZE,
      0,
      0,
      CACHED_DRAW_SIZE,
      CACHED_DRAW_SIZE
    );
    this.deathCellCache.set(key, cell);
    return cell;
  }

  public getHeroSprite(dir: HeroPoseDir, index: number): HTMLCanvasElement | HTMLImageElement | null {
    this.ensureLoaded();
    const list = this.sets[dir];
    const entry = list[index] ?? list[0];
    if (entry && entry.ready) {
      return entry.canvas ?? entry.img;
    }
    if (entry && entry.img.complete && entry.img.naturalWidth > 0) {
      return entry.img;
    }
    // Fallback to any ready frame in the same pose bank to prevent blank-frame blinking
    for (const alt of list) {
      if (alt.ready) return alt.canvas ?? alt.img;
      if (alt.img.complete && alt.img.naturalWidth > 0) return alt.img;
    }
    const frontFallback = this.sets.front[0];
    if (frontFallback && frontFallback.ready) return frontFallback.canvas ?? frontFallback.img;
    return null;
  }
}

export const spriteBank = new SpriteBank();
