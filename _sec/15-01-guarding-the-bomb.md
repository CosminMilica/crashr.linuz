---
title: "Guarding the bomb"
order: 1
level: nuclear-command
summary: "Why nuclear control shaped security engineering: the stakes, the spin-offs, the arms control record up to 2026, and why five checkers are not five times safer."
topics: ["nonproliferation", "spin-offs", "dual control", "Minot 2007"]
takeaways:
  - "Nonproliferation rests mostly on culture and diplomacy, backed by the NPT, a physical-protection convention and IAEA inspections."
  - "Weapons-lab tricks now guard ordinary systems: tamper sensing, one-time tags in AES-GCM, secret sharing for wallet custody."
  - "A credential is only as strong as the issuer-side check; a licence the supplier cannot verify is just an editable document."
  - "Five checkers are not 1 in 100,000: failures are correlated, people slack when others check, and procedures drift."
---

## Why this section exists

The unauthorised use of a nuclear weapon, or the spread of the technology to new states, is about the worst harm a security failure can cause. So nuclear powers have spent enormous sums protecting not just warheads but the factories, materials and people around them. Much of security engineering was first worked out here, and a surprising amount of it has been published.

Control has never been purely technical. Many countries could build a bomb and choose not to (Japan, Australia, Switzerland), so civil nuclear material needs controls of its own. The book argues that most of the real force of nonproliferation is **cultural**: decades of diplomacy, and the fact that nuclear powers have not used the weapons since 1945, even when losing wars to non-nuclear states. Treaties back this up:

| Instrument | What it does |
|---|---|
| **NPT** (Non-Proliferation Treaty) | non-nuclear states give up weapons in return for civil nuclear help |
| **Convention on the Physical Protection of Nuclear Material** | rules for guarding material in use, storage and transport |
| **IAEA** (International Atomic Energy Agency) | inspects civil facilities and accounts for fissile material |

Civil reactors keep producing plutonium (the book puts it at about ten tonnes a year), and it must be guarded in ways that convince other governments and a sceptical public, not just the owner.

## What came out of the weapons labs

The US weapons laboratories (Sandia, Los Alamos, Lawrence Livermore) spent two generations making weapons and materials safe. Many of their tricks now protect ordinary systems:

| Spin-off | First built for | Where it shows up now |
|---|---|---|
| password usability limits | finding that codes over about twelve digits fail under battlefield stress | password and PIN policy |
| fibre-optic loop alarm | detecting the tiniest movement of warheads in a store | high-end intruder alarms |
| iris recognition | entry to a plutonium store | national ID schemes such as India's Aadhaar |
| tamper sensing | stopping a stolen weapon or controller from being used | smartcards, HSMs, phones |
| one-time authentication codes | command messages | the GHASH and Poly1305 tags in AES-GCM and ChaCha20-Poly1305 |
| secret sharing | arming by a quorum of commanders | threshold signatures, key escrow, wallet custody |

## Proliferation: the record

| Year | Event |
|---|---|
| 1994–2003 | a US–North Korea deal to freeze weapons work collapses; North Korea leaves the NPT and tests six weapons between 2006 and 2017 |
| 2003 | the Iraq war is justified by claims of weapons of mass destruction; Libya agrees to give up its programme |
| 2004 | A. Q. Khan's network, which sold weapons know-how to Libya, Iran, North Korea and others, is exposed |
| 2007 | Israel bombs a suspected Syrian reactor |
| 2015 | the JCPOA: Iran agrees limits on its programme with the US, UK, France, Germany, Russia, China and the EU |
| 2018–2019 | the US leaves the JCPOA (Iran was complying) and the INF Treaty (Russia was not) |
| 2021–2026 | New START is extended to February 2026; Russia suspends its participation in 2023; the treaty expires in February 2026 with no replacement |
| 2023 | Russia withdraws its ratification of the Comprehensive Nuclear-Test-Ban Treaty |
| 2025 | Israel and then the US strike Iranian nuclear sites in June; UN sanctions on Iran are reimposed ("snapback") in September |

The book, written in 2020, worried that New START would lapse in 2021; it was extended once instead, and then lapsed. For the first time since the 1970s, the two largest arsenals have no treaty limits.

## Materials, not just warheads

Controls also cover radioactive sources that could go into a **dirty bomb**, a device that spreads contamination: it might kill few people but cause panic and huge clean-up costs. In 2007 US government investigators tested this. They set up a fake company, got a genuine licence to buy radioactive material, noticed it was printed on ordinary paper, raised the permitted quantity by editing it, and ordered dozens of industrial gauges containing radioactive sources.

> **Note:** a credential is only as strong as the check at the other end. A licence that a supplier can't verify with the issuer is just a document anyone can edit.

## Five checkers are not five times safer

A tempting calculation: if one person misses an error 1 time in 10, five independent checks miss it 1 time in 100,000. The US Air Force believed this. In August 2007 a bomber flew six cruise missiles with live nuclear warheads from Minot, North Dakota, to Barksdale, Louisiana, when they should all have been unarmed. Every check failed:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 170" role="img" aria-label="Five checks in a row: the storage crew working from an out-of-date schedule, loaders who should have waited for inspection, a crew who should have looked through the warhead portholes, a control centre that should have checked the reported serial numbers, and a navigator on the preflight walk. Each was skipped, and six live warheads were flown across the country and left unguarded for hours.">
    <defs><marker id="minot-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M122 32H152" marker-end="url(#minot-head)" />
    <path class="edge" d="M276 32H306" marker-end="url(#minot-head)" />
    <path class="edge" d="M430 32H460" marker-end="url(#minot-head)" />
    <path class="edge" d="M584 32H614" marker-end="url(#minot-head)" />
    <path class="edge" d="M728 60V140H562" marker-end="url(#minot-head)" />
    <text class="edge-label" x="62" y="80">old schedule</text>
    <text class="edge-label" x="216" y="80">didn't wait</text>
    <text class="edge-label" x="370" y="80">didn't look</text>
    <text class="edge-label" x="524" y="80">nobody checked</text>
    <text class="edge-label" x="676" y="80">wrong wing</text>
    <g class="node node--call"><rect x="2" y="6" width="120" height="52" rx="8" /><text x="62" y="23">storage</text><text x="62" y="42">crew</text></g>
    <g class="node node--call"><rect x="156" y="6" width="120" height="52" rx="8" /><text x="216" y="23">loaders</text><text x="216" y="42">wait</text></g>
    <g class="node node--call"><rect x="310" y="6" width="120" height="52" rx="8" /><text x="370" y="23">crew view</text><text x="370" y="42">portholes</text></g>
    <g class="node node--call"><rect x="464" y="6" width="120" height="52" rx="8" /><text x="524" y="23">control</text><text x="524" y="42">centre</text></g>
    <g class="node node--call"><rect x="618" y="6" width="120" height="52" rx="8" /><text x="678" y="23">navigator</text><text x="678" y="42">preflight</text></g>
    <g class="node node--muted"><rect x="80" y="118" width="480" height="44" rx="8" /><text x="320" y="140">6 live warheads flown, left unguarded</text></g>
  </svg>
  <figcaption>Each checker assumed someone else had checked, so the checks were never independent</figcaption>
</figure>

The aircraft then sat on a runway for hours before anyone noticed. The airmen had also swapped the official procedure for an informal checklist of their own. The lesson reaches far beyond nuclear weapons:

- **Shared control has limits.** People who know others will check tend to slack off. Medicine learned the same lesson.
- **Failures are correlated.** The same culture, schedule and time pressure affect every checker, so multiplying probabilities is wrong.
- **Procedures drift.** Watch what people actually do, not what the manual says.

The fallout was serious: the Secretary and the Chief of Staff of the Air Force were removed in 2008 (after this and a mistaken shipment of missile fuze parts to Taiwan), and in 2009 the Air Force put all its nuclear bombers and missiles under one new command, Air Force Global Strike Command.

> **Key idea:** nuclear control drove much of security engineering, from tamper sensing to secret sharing. Its first lesson is humbling: adding checkers only helps if each one checks independently, and in practice they don't.
