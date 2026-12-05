import type {
  DecorKind,
  SerializedDecorItem,
  ShareableVillageState,
  SnowIntensity,
  VillageMood
} from '../types/village';

export const MAX_PLAQUE_LENGTH = 32;
export const MAX_CHALLENGER_NAME_LENGTH = 24;
export const MAX_SHARED_DECORATIONS = 40;
export const MAX_PLATTER_RADIUS = 17.2;
export const MIN_CHALLENGE_SCORE = 1;
export const MAX_CHALLENGE_SCORE = 999999;

const MAX_INPUT_LENGTH = 16384;

const MOOD_TO_CODE: Record<VillageMood, string> = {
  dusk: 'd',
  night: 'n',
  morning: 'm'
};

const CODE_TO_MOOD: Record<string, VillageMood> = {
  d: 'dusk',
  dusk: 'dusk',
  n: 'night',
  night: 'night',
  m: 'morning',
  morning: 'morning'
};

const SNOW_TO_CODE: Record<SnowIntensity, string> = {
  calm: 'c',
  flurry: 'f',
  blizzard: 'b'
};

const CODE_TO_SNOW: Record<string, SnowIntensity> = {
  c: 'calm',
  calm: 'calm',
  f: 'flurry',
  flurry: 'flurry',
  b: 'blizzard',
  blizzard: 'blizzard'
};

const DECOR_TO_CODE: Record<DecorKind, string> = {
  gumdrop: 'g',
  'candy-cane': 'c',
  'frosted-pine': 'p',
  snowman: 's',
  lantern: 'l'
};

const CODE_TO_DECOR: Record<string, DecorKind> = {
  g: 'gumdrop',
  gumdrop: 'gumdrop',
  c: 'candy-cane',
  'candy-cane': 'candy-cane',
  p: 'frosted-pine',
  'frosted-pine': 'frosted-pine',
  s: 'snowman',
  snowman: 'snowman',
  l: 'lantern',
  lantern: 'lantern'
};

interface CompactVillagePayload {
  m?: string;
  s?: string;
  p?: string;
  d?: Array<[string, number, number]>;
  c?: [number, string];
}

function stripUnsafeChars(raw: string): string {
  return raw
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizePlaqueText(raw: string): string {
  if (typeof raw !== 'string') return '';
  return stripUnsafeChars(raw).slice(0, MAX_PLAQUE_LENGTH);
}

export function sanitizeChallengerName(raw: string): string {
  if (typeof raw !== 'string') return 'A Friend';
  const cleaned = stripUnsafeChars(raw).slice(0, MAX_CHALLENGER_NAME_LENGTH);
  return cleaned.length > 0 ? cleaned : 'A Friend';
}

function parseValidChallengeScore(raw: unknown): number | null {
  let num: number;
  if (typeof raw === 'number') {
    num = raw;
  } else if (typeof raw === 'string' && /^\d+$/.test(raw.trim())) {
    num = Number(raw.trim());
  } else {
    return null;
  }
  if (!Number.isFinite(num)) return null;
  const rounded = Math.floor(num);
  if (rounded < MIN_CHALLENGE_SCORE || rounded > MAX_CHALLENGE_SCORE) {
    return null;
  }
  return rounded;
}

function roundCoord(n: number): number {
  return Math.round(n * 100) / 100;
}

function validateDecorationItem(entry: unknown): SerializedDecorItem | null {
  let rawKind: unknown;
  let rawX: unknown;
  let rawZ: unknown;

  if (Array.isArray(entry) && entry.length >= 3) {
    rawKind = entry[0];
    rawX = entry[1];
    rawZ = entry[2];
  } else if (entry && typeof entry === 'object') {
    const rec = entry as Record<string, unknown>;
    rawKind = rec.kind ?? rec.k;
    rawX = rec.x;
    rawZ = rec.z;
  } else {
    return null;
  }

  if (typeof rawKind !== 'string') return null;
  const kind = CODE_TO_DECOR[rawKind];
  if (!kind) return null;

  if (typeof rawX !== 'number' || typeof rawZ !== 'number') return null;
  if (!Number.isFinite(rawX) || !Number.isFinite(rawZ)) return null;

  const dist = Math.hypot(rawX, rawZ);
  if (!Number.isFinite(dist) || dist > MAX_PLATTER_RADIUS) return null;

  return {
    kind,
    x: roundCoord(rawX),
    z: roundCoord(rawZ)
  };
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(token: string): Uint8Array | null {
  if (!token || !/^[A-Za-z0-9_-]+$/.test(token)) {
    return null;
  }
  try {
    const padded = token.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const base64 = padded + '='.repeat(padLen);
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function encodeUtf8Base64Url(json: string): string {
  const bytes = new TextEncoder().encode(json);
  return bytesToBase64Url(bytes);
}

function decodeUtf8Base64Url(token: string): string | null {
  const bytes = base64UrlToBytes(token);
  if (!bytes) return null;
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

function getBaseUrl(): string {
  if (typeof window === 'undefined' || !window.location) {
    return '';
  }
  const { origin, pathname } = window.location;
  if (!origin || origin === 'null') {
    return pathname || '';
  }
  return `${origin}${pathname}`;
}

export function encodeVillageState(state: ShareableVillageState): string {
  const payload: CompactVillagePayload = {};

  if (state.mood && MOOD_TO_CODE[state.mood]) {
    payload.m = MOOD_TO_CODE[state.mood];
  }
  if (state.snow && SNOW_TO_CODE[state.snow]) {
    payload.s = SNOW_TO_CODE[state.snow];
  }
  if (typeof state.plaque === 'string') {
    const cleanPlaque = sanitizePlaqueText(state.plaque);
    if (cleanPlaque.length > 0) {
      payload.p = cleanPlaque;
    }
  }

  if (Array.isArray(state.decorations) && state.decorations.length > 0) {
    const compactDecor: Array<[string, number, number]> = [];
    for (let i = 0; i < state.decorations.length && compactDecor.length < MAX_SHARED_DECORATIONS; i++) {
      const valid = validateDecorationItem(state.decorations[i]);
      if (valid) {
        compactDecor.push([DECOR_TO_CODE[valid.kind], valid.x, valid.z]);
      }
    }
    if (compactDecor.length > 0) {
      payload.d = compactDecor;
    }
  }

  if (state.challenge) {
    const validScore = parseValidChallengeScore(state.challenge.score);
    if (validScore !== null) {
      payload.c = [validScore, sanitizeChallengerName(state.challenge.from)];
    }
  }

  const encoded = encodeUtf8Base64Url(JSON.stringify(payload));
  return `#v=${encoded}`;
}

function parseEncodedToken(token: string): Partial<ShareableVillageState> | null {
  const cleanedToken = token.trim().replace(/^#?v=/, '');
  const jsonText = decodeUtf8Base64Url(cleanedToken);
  if (!jsonText) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return null;
  }

  const rec = parsed as Record<string, unknown>;
  const result: Partial<ShareableVillageState> = {};

  const rawMood = rec.m ?? rec.mood;
  if (typeof rawMood === 'string' && CODE_TO_MOOD[rawMood]) {
    result.mood = CODE_TO_MOOD[rawMood];
  }

  const rawSnow = rec.s ?? rec.snow;
  if (typeof rawSnow === 'string' && CODE_TO_SNOW[rawSnow]) {
    result.snow = CODE_TO_SNOW[rawSnow];
  }

  const rawPlaque = rec.p ?? rec.plaque;
  if (typeof rawPlaque === 'string') {
    result.plaque = sanitizePlaqueText(rawPlaque);
  }

  const rawDecor = rec.d ?? rec.decorations;
  if (Array.isArray(rawDecor)) {
    const validated: SerializedDecorItem[] = [];
    for (let i = 0; i < rawDecor.length && validated.length < MAX_SHARED_DECORATIONS; i++) {
      const item = validateDecorationItem(rawDecor[i]);
      if (item) {
        validated.push(item);
      }
    }
    result.decorations = validated;
  }

  const rawChallenge = rec.c ?? rec.challenge;
  if (Array.isArray(rawChallenge) && rawChallenge.length >= 1) {
    const score = parseValidChallengeScore(rawChallenge[0]);
    if (score !== null) {
      const from = typeof rawChallenge[1] === 'string' ? sanitizeChallengerName(rawChallenge[1]) : 'A Friend';
      result.challenge = { score, from };
    }
  } else if (rawChallenge && typeof rawChallenge === 'object') {
    const ch = rawChallenge as Record<string, unknown>;
    const score = parseValidChallengeScore(ch.score ?? ch.s);
    if (score !== null) {
      const rawFrom = ch.from ?? ch.f;
      const from = typeof rawFrom === 'string' ? sanitizeChallengerName(rawFrom) : 'A Friend';
      result.challenge = { score, from };
    }
  }

  return Object.keys(result).length > 0 ? result : null;
}

export function decodeVillageState(urlOrHash: string): Partial<ShareableVillageState> | null {
  if (typeof urlOrHash !== 'string') return null;
  const trimmed = urlOrHash.trim();
  if (!trimmed || trimmed.length > MAX_INPUT_LENGTH) return null;

  let queryPart = '';
  let hashPart = '';

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      queryPart = url.search.startsWith('?') ? url.search.slice(1) : url.search;
      hashPart = url.hash.startsWith('#') ? url.hash.slice(1) : url.hash;
    } catch {
      return null;
    }
  } else {
    const hashIdx = trimmed.indexOf('#');
    const beforeHash = hashIdx >= 0 ? trimmed.slice(0, hashIdx) : trimmed;
    hashPart = hashIdx >= 0 ? trimmed.slice(hashIdx + 1) : '';

    const queryIdx = beforeHash.indexOf('?');
    if (queryIdx >= 0) {
      queryPart = beforeHash.slice(queryIdx + 1);
    } else if (hashIdx < 0) {
      // Bare fragment or raw token (e.g. "v=...", "challenge=...", or raw base64url)
      if (beforeHash.includes('=')) {
        hashPart = beforeHash;
      } else {
        hashPart = `v=${beforeHash}`;
      }
    }
  }

  let result: Partial<ShareableVillageState> = {};

  // 1. Parse hash parameters (supports #v=..., #v=...&challenge=...&from=...)
  let hashParams: URLSearchParams | null = null;
  if (hashPart) {
    // Handle nested ? in hash gracefully (e.g. #v=abc?challenge=100)
    const normalizedHash = hashPart.replace(/^\?/, '');
    if (normalizedHash.includes('=')) {
      hashParams = new URLSearchParams(normalizedHash);
      const vToken = hashParams.get('v');
      if (vToken) {
        const decoded = parseEncodedToken(vToken);
        if (decoded) {
          result = { ...decoded };
        }
      }
    } else {
      const decoded = parseEncodedToken(normalizedHash);
      if (decoded) {
        result = { ...decoded };
      }
    }
  }

  // 2. Parse query parameters (?challenge=<score>&from=<name> and optional ?v=...)
  const queryParams = queryPart ? new URLSearchParams(queryPart) : null;
  if (queryParams) {
    const queryV = queryParams.get('v');
    if (queryV && Object.keys(result).length === 0) {
      const decoded = parseEncodedToken(queryV);
      if (decoded) {
        result = { ...decoded };
      }
    }
  }

  // 3. Challenge from query or hash (?challenge=1450&from=Maya or #challenge=1450&from=Maya)
  const rawChallengeScore =
    queryParams?.get('challenge') ?? hashParams?.get('challenge') ?? null;
  if (rawChallengeScore !== null) {
    const score = parseValidChallengeScore(rawChallengeScore);
    if (score !== null) {
      const rawFrom = queryParams?.get('from') ?? hashParams?.get('from') ?? '';
      result.challenge = {
        score,
        from: sanitizeChallengerName(rawFrom)
      };
    }
  }

  return Object.keys(result).length > 0 ? result : null;
}

export function buildShareUrl(state: ShareableVillageState): string {
  const base = getBaseUrl();
  const hash = encodeVillageState(state);
  return `${base}${hash}`;
}

export function buildChallengeUrl(score: number, fromName: string): string {
  const base = getBaseUrl();
  const clamped = Math.max(
    MIN_CHALLENGE_SCORE,
    Math.min(MAX_CHALLENGE_SCORE, Number.isFinite(score) ? Math.floor(score) : MIN_CHALLENGE_SCORE)
  );
  const safeFrom = sanitizeChallengerName(fromName);
  const params = new URLSearchParams({
    challenge: String(clamped),
    from: safeFrom
  });
  return `${base}?${params.toString()}`;
}
