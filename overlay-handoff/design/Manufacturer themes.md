# Manufacturer themes

Seventeen Star Citizen shipmaker theme sets, each measured from in-game MFD screens and approved by AdobeWan. They are part of the system in two forms.

**As tokens.** Every set has four color tokens: `vg-mfd-<id>-text`, `vg-mfd-<id>-accent`, `vg-mfd-<id>-fill` and `vg-mfd-<id>-outline`. These are the colors an element drawn over the game uses: text for labels and values, accent for live marks and bars, fill for the panel, outline for the border. Take all four from one set. Never mix sets.

**As an accent theme.** Set `data-vg-theme="<id>"` on `<html>` (or any ancestor) to re-point the editor accent. Each theme overrides only six tokens: `vg-accent-default`, `vg-accent-hover`, `vg-accent-strong`, `vg-text-accent`, `vg-accent-soft` and `vg-line-accent`. Glass, neutrals, status colors and the focus ring never change, so every theme keeps the contrast floors. Where a measured accent fails a contrast floor on glass, `accent-default` is a lightened copy of it (Esperia, GATAC).

| Maker | id | Text | Accent | Screen fill | Outline | accent-default | text-accent | accent-strong | Verification | Measured from |
|---|---|---|---|---|---|---|---|---|---|---|
| Aegis Dynamics | `aegis` | `#CDE2EC` | `#92C1DA` | `#0A1B2E` | `#3C596B` | `#92C1DA` | `#CDE2EC` | `#61A5C9` | measured, high | Aegis Avenger Titan, Aegis Gladius, Aegis Vanguard Harbinger, Gladius |
| Anvil Aerospace | `anvil` | `#B4F2E9` | `#84E0C8` | `#18242A` | `#3F6D6A` | `#84E0C8` | `#B4F2E9` | `#4FD3B0` | measured, high | Anvil Arrow, Anvil F7A Hornet Mk II, Arrow |
| AopoA | `aopoa` | `#9DDCF2` | `#B4D95F` | `#111A17` | `#498FAD` | `#B4D95F` | `#9DDCF2` | `#99C72F` | measured, medium | Khartu-al |
| ARGO Astronautics | `argo` | `#FAF9ED` | `#D1AA36` | `#1F1C16` | `#AD5126` | `#D1AA36` | `#FAF9ED` | `#A08125` | measured, medium | MOTH, RAFT |
| Banu Souli | `banu` | `#ECF59F` | `#F2FF69` | `#171612` | `#C91A14` | `#F2FF69` | `#ECF59F` | `#ECFF27` | measured, high | Defender |
| Consolidated Outland | `consolidated` | `#F7F7BC` | `#5EEBE8` | `#121A1F` | `#ADA568` | `#5EEBE8` | `#F7F7BC` | `#23E4E0` | measured, medium | Nomad, Mustang Alpha |
| Crusader Industries | `crusader` | `#E1EDF5` | `#6999DB` | `#1A1E21` | `#4080A8` | `#6999DB` | `#E1EDF5` | `#427CD1` | measured, high | Intrepid |
| Drake Interplanetary | `drake` | `#F0A77A` | `#E9A23B` | `#1E1A0D` | `#8C6E4D` | `#E9A23B` | `#F0A77A` | `#CB8117` | measured, high | Drake Buccaneer, Drake Corsair, Drake Cutlass Black, Corsair |
| Esperia | `esperia` | `#FFFFFF` | `#F53137` | `#14080A` | `#9E101E` | `#F54D53` | `#FFFFFF` | `#F12028` | measured, medium | Esperia Blade, Esperia Talon, Esperia cockpit, Prowler Utility |
| GATAC Manufacture | `gatac` | `#D0CCFF` | `#8A5CF5` | `#0C0E33` | `#A9A6E8` | `#9E70F5` | `#D0CCFF` | `#965AF1` | measured, medium | Gatac Hyun, Tyilui, Syulen |
| Greycat Industrial | `greycat` | `#EBE8D8` | `#CC9A37` | `#061114` | `#4A7E80` | `#CC9A37` | `#EBE8D8` | `#9C7528` | measured, medium | ROC |
| Grey's Market | `greys` | `#CBFFB2` | `#A1E681` | `#061A08` | `#416E38` | `#A1E681` | `#CBFFB2` | `#78DB4A` | measured, high | Grey's Market cockpit, Shiv, Basher |
| Kruger Intergalactic | `kruger` | `#F2F0DA` | `#7FDBC3` | `#0B1211` | `#466B61` | `#7FDBC3` | `#F2F0DA` | `#4BCCAB` | measured, high | Kruger L-22 Alpha Wolf, L-21 Wolf, S-65 Stingray, L-22 Alpha Wolf |
| Mirai | `mirai` | `#85C4FF` | `#369DF7` | `#030321` | `#1A3066` | `#369DF7` | `#85C4FF` | `#097DE2` | measured, high | Mirai Guardian, Guardian, Guardian MX, Fury |
| MISC | `misc` | `#FCDD92` | `#55EDE3` | `#141614` | `#AD9057` | `#55EDE3` | `#FCDD92` | `#19E7D9` | measured, high | MISC Prospector, MISC cockpit, Starlancer MAX, Starlancer TAC |
| Origin Jumpworks | `origin` | `#EBFDFF` | `#68B1FA` | `#06111F` | `#3F7FD0` | `#68B1FA` | `#EBFDFF` | `#2890F8` | measured, high | Origin 125a, 325a, 85X, 600i, 890 Jump, M50 |
| Roberts Space Industries | `rsi` | `#E6EAF2` | `#8799CC` | `#151921` | `#D3D9E6` | `#8799CC` | `#E6EAF2` | `#627BBD` | measured, high | RSI Constellation Mk IV Taurus, RSI Mantis, RSI Scorpius, RSI cockpit |

Last re-measure: 2026-12-15, from AdobeWan's in-game screenshots of 20 cockpits. Eight values changed: Aegis text and screen fill, Anvil screen fill, Drake text, Mirai text, accent and screen fill, and RSI screen fill. Esperia, GATAC, Kruger, MISC and Origin were confirmed as they were.

Origin, 2026-12-26: accent, screen fill, outline and border re-measured from AdobeWan's in-game screenshots of six cockpits. The earlier values leaned on the M80, whose red-tinted glass washes out its blue. The M80 is left out of the new values.

**Esperia** is red, so its accent sits next to `vg-status-danger`. Color is never the only cue for a destructive action (labels, hover-only red, shape-based selection), so it stays usable. If a destructive control is mistaken for a primary one under Esperia, override `vg-status-danger` and `vg-status-danger-soft` inside the Esperia block toward a paler coral. Never change the shared status tokens for one theme.

## Maker border styles

The border styles, glass and ink of each maker now live in their own section, **Maker Borders**, with every style drawn in the Maker Borders component. The MFD color sets above are unchanged.
