# Imperium Maledictum: Fire Modes for Automated Animations

Add-on for **Automated Animations** (checked against 8.0.7) and the **Imperium Maledictum** system, Foundry v13/v14.

Automated Animations picks one animation per weapon. Imperium Maledictum has several ways to fire the same weapon (the Fire Mode field in the attack dialog). This module lets each mode have its own animation, shows the right number of shots, and divides Rapid Fire (Spread) between several targets.

## Setting up animations
In the Automated Animations **Global Menu**, add entries whose **Label** is the text below (spaces around `|`, case does not matter). The mode and ammo are written into the label, AA has no separate field for them.

Parts: **weapon** = the weapon item's name, **mode** = `Burst`, `Rapid Fire Advantage`, `Rapid Fire Spread` (or just `Rapid Fire` for both rapid fire modes), **ammo** = the name of the ammo item linked to the weapon (the Ammo field of the weapon).

**Supercharge**: when the *Supercharge* box of the attack dialog is checked (plasma weapons), the word `Supercharged` (or `Supercharge`) is added at the end of the name: `Plasma Gun | Supercharged`, `Plasma Gun | Burst | Supercharged`, or `Supercharged` for any weapon.

Search order, first existing entry wins. Weapon entries come before "any weapon" entries. With Supercharge checked, the entries with `Supercharged` come before the same entries without it.

1. `weapon | mode | ammo`, for example `Autogun | Burst | Inferno Shells`
2. `weapon | mode`, for example `Autogun | Burst`
3. `weapon | ammo`, for example `Autogun | Inferno Shells` (any mode, also plain shots)
4. `weapon | Supercharged` (checked only, before 1-3 in the same combination, e.g. `Plasma Gun | Burst | Supercharged`)
5. `mode | ammo`, `mode`, `ammo` for any weapon (and the same with `Supercharged`)
6. nothing found: the weapon's own entry plays, as without this module

A normal (single) shot only looks at ammo and Supercharge entries. Ammo that was customised and renamed to `Autogun Ammo (Bleeder)` can be matched by its full name or by the part in brackets (`Bleeder`). Turn on *Log to console* to see the exact ammo name and whether Supercharge was detected.

## Shots shown
- Burst: the *Burst: shots shown* setting (default 3).
- Rapid fire: the weapon's **Rapid Fire (X)** value, or *Rapid fire: default shots shown* (default 6) when the weapon has none.
- Never more than *Maximum shots shown* (default 12).

## Rapid Fire (Spread)
With **two or more targets** the shots are shared out evenly: 7 shots on 3 targets = 3 + 2 + 2, each target gets its own volley, started *Delay between volleys* ms apart. Every target gets at least one shot. With one target it works like normal rapid fire. Turn it off with *Divide Rapid Fire (Spread) between targets*.

## Notes
- Repeats are applied to the primary animation of **every** entry type (Ranged, Melee, On Token, preset). Plain Automated Animations only does that for Ranged entries.
- If the shots still look like one, check the entry's **Repeat delay** (primary options): with 0 ms all repeats overlap exactly.
- The animation entry is chosen when the attack message appears, on the attacking player's client (same as Automated Animations itself).
- Because the picked entry is looked up by name, the weapon's own custom animation in its item sheet is bypassed only when a matching entry exists.
- *Log to console* prints the chosen entry and shot count for each attack, useful for checking labels.

## Install
Copy `impmal-aa-firemodes` into `Data/modules/` and enable it in an Imperium Maledictum world together with Automated Animations.

## Tests
`node --test tests/logic.test.mjs tests/main.test.mjs`

## Foundry installation

Install through Foundry using this Manifest URL:

https://github.com/woopseg/impmal-aa-firemodes/releases/download/v0.3.1/module.json
