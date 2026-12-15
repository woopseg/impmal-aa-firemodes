// Pure logic (no Foundry globals) so it can be tested with node.

/** Imperium Maledictum fire modes -> Global Menu label tokens, most specific first. */
export const MODES = {
  burst: ["Burst"],
  rapidFireAdv: ["Rapid Fire Advantage", "Rapid Fire"],
  rapidFireSpread: ["Rapid Fire Spread", "Rapid Fire"]
};

export const rinse = (s) => String(s ?? "").replace(/\s+/g, "").toLowerCase();

/** Fire mode of a weapon test chat message. Returns "normal" when nothing special. */
export function normalizeMode(data = {}, result = {}) {
  const mode = result?.fireMode ?? data?.fireMode;
  if (mode) return mode in MODES ? mode : "normal";
  // Older messages without fireMode: fall back to the flags
  if (data?.rapidFire === true) return "rapidFireAdv";
  if (data?.burst === true) return "burst";
  return "normal";
}

/**
 * Names under which an ammo item can be matched: its full name and the part in the last brackets
 * ("Autogun Ammo (Bleeder)" -> "Autogun Ammo (Bleeder)", "Bleeder").
 */
export function ammoVariants(name) {
  const full = String(name ?? "").trim();
  if (!full) return [];
  const out = [full];
  const m = full.match(/\(([^()]+)\)\s*$/);
  if (m && m[1].trim() && m[1].trim() !== full) out.push(m[1].trim());
  return out;
}

/** Label words for the Supercharge checkbox of the attack dialog (plasma weapons). */
export const SUPERCHARGE = ["Supercharged", "Supercharge"];

/** True when the attack was made with Supercharge checked. */
export function isSupercharged(data = {}, result = {}) {
  return Boolean(result?.supercharge ?? data?.supercharge);
}

/**
 * Names to look for in the Automated Animations Global Menu, best first.
 * W = weapon, M = fire mode, A = ammo, S = Supercharged. Parts always appear in the order W | M | A | S.
 * Weapon entries come before "any weapon" entries; with Supercharge checked, entries with S come before
 * the same entries without it. Within a group: M+A, M, A (and S alone).
 */
export function labelChain(weaponName, mode, ammoNames = [], supercharged = false) {
  const modes = MODES[mode] ?? [];
  const ammo = ammoNames.filter(Boolean);
  const mAndA = [];
  for (const m of modes) for (const a of ammo) mAndA.push([m, a]);
  const combos = [...mAndA, ...modes.map((m) => [m]), ...ammo.map((a) => [a]), []];

  const chain = [];
  for (const weapon of weaponName ? [weaponName, null] : [null]) {
    for (const s of supercharged ? [...SUPERCHARGE, null] : [null]) {
      for (const combo of combos) {
        const parts = [weapon, ...combo, s].filter(Boolean);
        // skip empty names and the plain weapon name (its own entry plays by default)
        if (!parts.length || (parts.length === 1 && parts[0] === weaponName && !s)) continue;
        chain.push(parts.join(" | "));
      }
    }
  }
  return chain;
}

/** First chain name that exists as an entry label (case and spaces ignored). Returns the real label. */
export function pickLabel(chain, labels) {
  const byRinsed = new Map();
  for (const label of labels) if (label && !byRinsed.has(rinse(label))) byRinsed.set(rinse(label), label);
  for (const name of chain) {
    const found = byRinsed.get(rinse(name));
    if (found) return found;
  }
  return null;
}

/** Number of shots shown for a fire mode. rapidFireValue is the weapon's Rapid Fire (X) value if it has one. */
export function shotCount(mode, { rapidFireValue = 0, burstShots = 3, rapidFireShots = 6, maxShots = 12 } = {}) {
  let n = 1;
  if (mode === "burst") n = burstShots;
  else if (mode === "rapidFireAdv" || mode === "rapidFireSpread") n = rapidFireValue > 0 ? rapidFireValue : rapidFireShots;
  return Math.max(1, Math.min(Math.floor(n) || 1, Math.max(1, maxShots)));
}

/** Divides shots between targets as evenly as possible (extra shots go to the first targets). Every target gets at least one. */
export function splitShots(total, targetCount) {
  if (targetCount <= 0) return [];
  const base = Math.floor(total / targetCount);
  const extra = total % targetCount;
  return Array.from({ length: targetCount }, (_, i) => Math.max(1, base + (i < extra ? 1 : 0)));
}
