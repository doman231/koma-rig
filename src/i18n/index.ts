import type { ExpressionId, MotionId, PartRole, StageBackground } from '../types/rig';
import {
  STRINGS,
  getExpressionKey,
  getMotionKey,
  getPartRoleKey,
  getStageBgKey,
  type StringKey,
} from './strings';

export type { StringKey };

/** Look up a UI string and fill its `{name}` placeholders. */
function t(key: StringKey, vars?: Record<string, string | number>): string {
  let text: string = STRINGS[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      text = text.replaceAll(`{${k}}`, String(v));
    }
  }
  return text;
}

// Bundles exported by the original (Chinese-default) KomaRig carry CJK part
// names. Show the role's English label for those instead of the stored name.
const CJK_TEXT_RE = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;

function getPartDisplayName(part: { role: PartRole; name: string }): string {
  return CJK_TEXT_RE.test(part.name) ? t(getPartRoleKey(part.role)) : part.name;
}

function formatRelativeTime(ts: number): string {
  if (!ts) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return t('time.justNow');
  if (diffSec < 3600) return t('time.minsAgo', { n: Math.floor(diffSec / 60) });
  if (diffSec < 86400) return t('time.hoursAgo', { n: Math.floor(diffSec / 3600) });
  const d = new Date(ts);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${mm}-${dd} ${hh}:${min}`;
}

const I18N = {
  t,
  getExprLabel: (id: ExpressionId) => t(getExpressionKey(id)),
  getMotionLabel: (id: MotionId) => t(getMotionKey(id)),
  getStageBgLabel: (id: StageBackground) => t(getStageBgKey(id)),
  getPartDisplayName,
  formatRelativeTime,
};

/**
 * String helpers for components. Every member is a stable module-level
 * function, so they are safe to list in hook dependency arrays.
 */
export function useI18n(): typeof I18N {
  return I18N;
}
