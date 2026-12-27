import AsyncStorage from '@react-native-async-storage/async-storage';

// ── 뽑기 성과(컬렉션·등급) ─────────────────────────────────────────────
// 활성화/재방문 동기용 로컬 기록. 서버로 보내지 않고 기기에만 둔다.
// 등급은 "분석 횟수"가 아니라 실제 뽑기 성공 횟수 기준이다 — 분석을
// 부추기면 Workers AI 무료 쿼터(하루 약 45회)를 태우기 때문이다.
// 성과 입력은 FeedbackPrompt의 "뽑았어요/실패했어요" 답변뿐이다.

const PROGRESS_KEY = 'playProgressV1';
const MAX_COLLECTION = 100;

export interface CollectionEntry {
  name: string;
  successRate: number;
  at: number;
}

export interface Progress {
  wins: number;
  losses: number;
  collection: CollectionEntry[];
}

export const EMPTY_PROGRESS: Progress = { wins: 0, losses: 0, collection: [] };

export interface Level {
  title: string;
  minWins: number;
}

export const LEVELS: Level[] = [
  { title: '뽑기 입문자', minWins: 0 },
  { title: '첫 성공', minWins: 1 },
  { title: '뽑기 러너', minWins: 3 },
  { title: '뽑기 고수 지망생', minWins: 5 },
  { title: '뽑기 고수', minWins: 10 },
  { title: '뽑기 마스터', minWins: 20 },
  { title: '뽑기 전설', minWins: 50 },
];

export function levelFor(wins: number): {
  current: Level;
  next: Level | null;
  remaining: number;
} {
  let current = LEVELS[0];
  for (const level of LEVELS) {
    if (wins >= level.minWins) current = level;
  }
  const next = LEVELS.find((level) => level.minWins > wins) ?? null;
  return { current, next, remaining: next ? next.minWins - wins : 0 };
}

function sanitize(raw: string | null): Progress {
  if (!raw) return EMPTY_PROGRESS;
  try {
    const v = JSON.parse(raw);
    const collection: CollectionEntry[] = Array.isArray(v?.collection)
      ? v.collection
          .filter(
            (e: any) =>
              e && typeof e.name === 'string' && typeof e.at === 'number'
          )
          .map((e: any) => ({
            name: e.name,
            successRate:
              typeof e.successRate === 'number' ? e.successRate : 0,
            at: e.at,
          }))
          .slice(0, MAX_COLLECTION)
      : [];
    const wins =
      typeof v?.wins === 'number' && v.wins >= 0
        ? Math.floor(v.wins)
        : collection.length;
    const losses =
      typeof v?.losses === 'number' && v.losses >= 0
        ? Math.floor(v.losses)
        : 0;
    return { wins, losses, collection };
  } catch {
    return EMPTY_PROGRESS;
  }
}

export async function loadProgress(): Promise<Progress> {
  try {
    return sanitize(await AsyncStorage.getItem(PROGRESS_KEY));
  } catch {
    return EMPTY_PROGRESS;
  }
}

/** 피드백 답변을 성과로 기록하고 갱신된 진행도를 돌려준다. 실패해도 던지지 않는다. */
export async function recordOutcome(
  name: string,
  successRate: number,
  outcome: 'success' | 'fail'
): Promise<Progress> {
  const prev = await loadProgress();
  const next: Progress =
    outcome === 'success'
      ? {
          wins: prev.wins + 1,
          losses: prev.losses,
          collection: [
            { name, successRate, at: Date.now() },
            ...prev.collection,
          ].slice(0, MAX_COLLECTION),
        }
      : { ...prev, losses: prev.losses + 1 };
  try {
    await AsyncStorage.setItem(PROGRESS_KEY, JSON.stringify(next));
  } catch {
    // 저장 실패 시에도 이번 세션 표시용 값은 돌려준다.
  }
  return next;
}

export async function clearProgress(): Promise<void> {
  try {
    await AsyncStorage.removeItem(PROGRESS_KEY);
  } catch {}
}
