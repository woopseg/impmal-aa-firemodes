import test from "node:test";
import assert from "node:assert/strict";

// Minimal Foundry / Automated Animations stubs
const settings = { enabled: true, burstShots: 3, rapidFireShots: 6, maxShots: 12, splitSpread: true, spreadStagger: 0, debug: false };
const hooks = {};
const played = [];
globalThis.Hooks = { once: (n, f) => { hooks[n] = f; }, on: (n, f) => { hooks[n] = f; } };
globalThis.game = { settings: { get: (_m, k) => settings[k], register: () => {} }, system: { id: "impmal" }, user: { isGM: true }, modules: new Map([["autoanimations", { active: true }]]), i18n: { localize: (k) => k } };
globalThis.ui = { notifications: { warn() {} } };
let labels = ["Bolt Pistol | Burst", "Rapid Fire"];
globalThis.AutomatedAnimations = {
  AutorecManager: { getAutorecEntries: () => ({ range: labels.map((label) => ({ label })), version: 5 }) },
  playAnimation: async (token, item, options) => { played.push({ token, item, options }); }
};
const { onWorkflowStart, onPreDataSanitize } = await import("../scripts/main.mjs");

const weapon = (name, rf, ammo) => ({ name, system: { ammo: { document: ammo ? { name: ammo } : null }, traits: { has: (t) => (t === "rapidFire" && rf ? { value: rf } : false) } } });
const msg = (fireMode) => ({ system: { class: "WeaponTest", data: { fireMode }, result: {} } });

test("normal attack is left alone", () => {
  const data = { workflow: msg("normal"), item: weapon("Bolt Pistol"), targets: [1] };
  onWorkflowStart(data);
  assert.equal(data.overrideRepeat, undefined);
  assert.equal(data.recheckAnimation, undefined);
});

test("burst picks the weapon specific entry and 3 shots", () => {
  const w = weapon("Bolt Pistol");
  const data = { workflow: msg("burst"), item: w, targets: [1] };
  onWorkflowStart(data);
  assert.equal(data.overrideRepeat, 3);
  assert.equal(data.recheckAnimation, true);
  assert.deepEqual(data.overrideNames, ["Bolt Pistol | Burst"]);
  assert.equal(data.item.name, "Bolt Pistol | Burst");
});

test("no entry found: shots still corrected, weapon animation kept", () => {
  const w = weapon("Laspistol");
  const data = { workflow: msg("burst"), item: w, targets: [1] };
  onWorkflowStart(data);
  assert.equal(data.overrideRepeat, 3);
  assert.equal(data.recheckAnimation, undefined);
  assert.equal(data.item, w);
});

test("rapid fire advantage uses Rapid Fire (X) and the generic entry", () => {
  const data = { workflow: msg("rapidFireAdv"), item: weapon("Autogun", 5), targets: [1] };
  onWorkflowStart(data);
  assert.equal(data.overrideRepeat, 5);
  assert.deepEqual(data.overrideNames, ["Rapid Fire"]);
});

test("spread with several targets stops the workflow and plays one volley per target", async () => {
  played.length = 0;
  const token = { id: "src" };
  const data = { workflow: msg("rapidFireSpread"), item: weapon("Autogun", 7), targets: ["a", "b", "c"], token };
  onWorkflowStart(data);
  assert.equal(data.stopWorkflow, true);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(played.length, 3);
  assert.deepEqual(played.map((p) => p.options.overrideRepeat), [3, 2, 2]);
  assert.deepEqual(played.map((p) => p.options.targets[0]), ["a", "b", "c"]);
  assert.equal(played[0].item.name, "Rapid Fire");
  assert.equal(played[0].token, token);
});

test("spread with one target is a normal single workflow", () => {
  const data = { workflow: msg("rapidFireSpread"), item: weapon("Autogun", 4), targets: ["a"], token: {} };
  onWorkflowStart(data);
  assert.equal(data.stopWorkflow, undefined);
  assert.equal(data.overrideRepeat, 4);
});

test("other message types and disabled setting are ignored", () => {
  const a = { workflow: { system: { class: "SkillTest", data: { fireMode: "burst" } } }, item: weapon("X") };
  onWorkflowStart(a);
  assert.equal(a.overrideRepeat, undefined);
  settings.enabled = false;
  const b = { workflow: msg("burst"), item: weapon("Bolt Pistol"), targets: [1] };
  onWorkflowStart(b);
  assert.equal(b.overrideRepeat, undefined);
  settings.enabled = true;
});

test("repeat is forced into the entry data for any entry type", () => {
  const handler = { systemData: { fmShots: 4 } };
  for (const menu of ["range", "melee", "ontoken"]) {
    const data = { menu, label: "x", primary: { options: { repeat: 1, repeatDelay: 250 } } };
    onPreDataSanitize(handler, data);
    assert.equal(data.primary.options.repeat, 4, menu);
  }
  const untouched = { primary: { options: { repeat: 1 } } };
  onPreDataSanitize({ systemData: {} }, untouched);
  assert.equal(untouched.primary.options.repeat, 1);
  onPreDataSanitize(undefined, untouched);
  onPreDataSanitize(handler, {});
});

test("workflow data carries fmShots, spread volleys too", async () => {
  const data = { workflow: msg("burst"), item: weapon("Bolt Pistol"), targets: [1] };
  onWorkflowStart(data);
  assert.equal(data.fmShots, 3);
  played.length = 0;
  onWorkflowStart({ workflow: msg("rapidFireSpread"), item: weapon("Autogun", 6), targets: ["a", "b"], token: {} });
  await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(played.map((p) => p.options.fmShots), [3, 3]);
});

test("ammo: normal attack picks the ammo entry, no repeat is set", () => {
  labels = ["Autogun | Inferno Shells"];
  const w = weapon("Autogun", 0, "Inferno Shells");
  const data = { workflow: msg("normal"), item: w, targets: [1] };
  onWorkflowStart(data);
  assert.deepEqual(data.overrideNames, ["Autogun | Inferno Shells"]);
  assert.equal(data.overrideRepeat, undefined);
  assert.equal(data.fmShots, undefined);
  assert.equal(data.recheckAnimation, true);
});

test("ammo: burst with ammo prefers weapon+mode+ammo", () => {
  labels = ["Autogun | Burst", "Autogun | Burst | Inferno Shells"];
  const data = { workflow: msg("burst"), item: weapon("Autogun", 0, "Inferno Shells"), targets: [1] };
  onWorkflowStart(data);
  assert.deepEqual(data.overrideNames, ["Autogun | Burst | Inferno Shells"]);
  assert.equal(data.overrideRepeat, 3);
});

test("ammo without any matching entry leaves a normal attack untouched", () => {
  labels = ["Autogun | Burst"];
  const data = { workflow: msg("normal"), item: weapon("Autogun", 0, "Bleeder Ammo"), targets: [1] };
  onWorkflowStart(data);
  assert.equal(data.recheckAnimation, undefined);
  assert.equal(data.overrideNames, undefined);
});

test("ammo: spread volleys use the ammo entry", async () => {
  labels = ["Autogun | Rapid Fire Spread | Inferno Shells"];
  played.length = 0;
  onWorkflowStart({ workflow: msg("rapidFireSpread"), item: weapon("Autogun", 4, "Inferno Shells"), targets: ["a", "b"], token: {} });
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(played[0].item.name, "Autogun | Rapid Fire Spread | Inferno Shells");
  labels = ["Bolt Pistol | Burst", "Rapid Fire"];
});

const smsg = (fireMode, supercharge) => ({ system: { class: "WeaponTest", data: { fireMode, supercharge }, result: { supercharge } } });

test("supercharged normal shot picks the Supercharged entry, no repeat", () => {
  labels = ["Plasma Gun | Supercharged"];
  const data = { workflow: smsg("normal", true), item: weapon("Plasma Gun"), targets: [1] };
  onWorkflowStart(data);
  assert.deepEqual(data.overrideNames, ["Plasma Gun | Supercharged"]);
  assert.equal(data.overrideRepeat, undefined);
  assert.equal(data.recheckAnimation, true);
});

test("same plasma weapon without Supercharge is left alone", () => {
  labels = ["Plasma Gun | Supercharged"];
  const data = { workflow: smsg("normal", false), item: weapon("Plasma Gun"), targets: [1] };
  onWorkflowStart(data);
  assert.equal(data.recheckAnimation, undefined);
});

test("supercharged burst keeps the shot count and uses the S entry", () => {
  labels = ["Plasma Gun | Burst | Supercharged"];
  const data = { workflow: smsg("burst", true), item: weapon("Plasma Gun"), targets: [1] };
  onWorkflowStart(data);
  assert.deepEqual(data.overrideNames, ["Plasma Gun | Burst | Supercharged"]);
  assert.equal(data.overrideRepeat, 3);
  labels = ["Bolt Pistol | Burst", "Rapid Fire"];
});
