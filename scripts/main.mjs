import { normalizeMode, labelChain, pickLabel, shotCount, splitShots, ammoVariants, isSupercharged } from "./logic.mjs";

const ID = "impmal-aa-firemodes";
const setting = (key) => game.settings.get(ID, key);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const log = (...args) => { if (setting("debug")) console.info(`${ID} |`, ...args); };

function entryLabels() {
  const entries = globalThis.AutomatedAnimations?.AutorecManager?.getAutorecEntries?.() ?? {};
  return Object.values(entries).flat().map((e) => e?.label).filter(Boolean);
}

function rapidFireValue(weapon) {
  const trait = weapon?.system?.traits?.has?.("rapidFire");
  return Number(trait?.value) || 0;
}

/** Hook handler: runs for every animation workflow of Automated Animations. */
export function onWorkflowStart(data) {
  if (!setting("enabled")) return;
  const msg = data?.workflow;
  if (msg?.system?.class !== "WeaponTest") return;

  const mode = normalizeMode(msg.system.data, msg.system.result);
  const weapon = data.item;
  const ammo = ammoVariants(weapon?.system?.ammo?.document?.name);

  // 1. Pick the animation entry for this weapon, mode and ammo
  const supercharged = isSupercharged(msg.system.data, msg.system.result);
  const chain = labelChain(weapon?.name, mode, ammo, supercharged);
  if (!chain.length) return; // normal attack without ammo item or supercharge: nothing to change
  const label = pickLabel(chain, entryLabels());
  const item = label ? { name: label, label } : weapon;

  const special = mode !== "normal";
  const shots = special ? shotCount(mode, {
    rapidFireValue: rapidFireValue(weapon),
    burstShots: setting("burstShots"),
    rapidFireShots: setting("rapidFireShots"),
    maxShots: setting("maxShots")
  }) : 1;
  log({ weapon: weapon?.name, mode, ammo: ammo[0] ?? null, supercharged, shots, label });
  if (!special && !label) return;

  // 2. Spread fire: split the shots between the targets, one animation per target
  const targets = (data.targets ?? []).filter(Boolean);
  if (mode === "rapidFireSpread" && setting("splitSpread") && targets.length > 1 && data.token) {
    data.stopWorkflow = true;
    const counts = splitShots(shots, targets.length);
    playSpread(data.token, item, targets, counts);
    return;
  }

  // 3. Otherwise a single workflow: shot count and (if found) the mode-specific entry
  if (special) {
    data.overrideRepeat = shots;
    data.fmShots = shots;
  }
  if (label) {
    data.item = item;
    data.overrideNames = [label];
    data.recheckAnimation = true;
  }
}

/**
 * Automated Animations only applies overrideRepeat to the primary animation of "Ranged" entries.
 * Here the shot count is written into the (already cloned) entry data for every entry type.
 */
export function onPreDataSanitize(handler, data) {
  const shots = handler?.systemData?.fmShots;
  if (!shots || shots < 2 || !data?.primary?.options) return;
  data.primary.options.repeat = shots;
  log({ entryType: data.menu, entry: data.label, shots, repeatDelay: data.primary.options.repeatDelay });
}

async function playSpread(token, item, targets, counts) {
  const play = globalThis.AutomatedAnimations?.playAnimation;
  if (!play) return;
  const stagger = Number(setting("spreadStagger")) || 0;
  for (let i = 0; i < targets.length; i++) {
    try {
      await play(token, item, { targets: [targets[i]], overrideRepeat: counts[i], fmShots: counts[i] });
    } catch (err) {
      console.error(`${ID} | spread animation failed`, err);
    }
    if (stagger && i < targets.length - 1) await wait(stagger);
  }
}

Hooks.once("init", () => {
  const reg = (key, data) => game.settings.register(ID, key, { scope: "world", config: true, ...data });
  reg("enabled", { name: "IMPMALAAFM.enabled.name", hint: "IMPMALAAFM.enabled.hint", type: Boolean, default: true });
  reg("burstShots", { name: "IMPMALAAFM.burstShots.name", hint: "IMPMALAAFM.burstShots.hint", type: Number, default: 3, range: { min: 1, max: 20, step: 1 } });
  reg("rapidFireShots", { name: "IMPMALAAFM.rapidFireShots.name", hint: "IMPMALAAFM.rapidFireShots.hint", type: Number, default: 6, range: { min: 1, max: 30, step: 1 } });
  reg("maxShots", { name: "IMPMALAAFM.maxShots.name", hint: "IMPMALAAFM.maxShots.hint", type: Number, default: 12, range: { min: 1, max: 40, step: 1 } });
  reg("splitSpread", { name: "IMPMALAAFM.splitSpread.name", hint: "IMPMALAAFM.splitSpread.hint", type: Boolean, default: true });
  reg("spreadStagger", { name: "IMPMALAAFM.spreadStagger.name", hint: "IMPMALAAFM.spreadStagger.hint", type: Number, default: 150, range: { min: 0, max: 1000, step: 50 } });
  reg("debug", { name: "IMPMALAAFM.debug.name", hint: "IMPMALAAFM.debug.hint", type: Boolean, default: false });
});

Hooks.once("ready", () => {
  if (game.system.id !== "impmal") return;
  Hooks.on("AutomatedAnimations-WorkflowStart", onWorkflowStart);
  Hooks.on("aa.preDataSanitize", onPreDataSanitize);
  if (game.user.isGM && !game.modules.get("autoanimations")?.active) {
    ui.notifications.warn(game.i18n.localize("IMPMALAAFM.noAA"));
  }
});
