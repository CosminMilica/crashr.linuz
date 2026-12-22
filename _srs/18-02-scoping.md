---
title: "Scoping"
order: 2
level: recovery-aftermath
summary: "How to decide what is in scope for a recovery, and the five questions to ask before you act: the attacker's reaction, tainted tooling, variants, reintroduced holes and your real options."
topics: ["scope", "ejecting the attacker", "variants", "recovery tooling"]
takeaways:
  - "Scope spreads through trust: a compromised configuration system puts everything it pushed to in scope."
  - "Sort findings into short-term mitigations and strategic changes, each with an owner."
  - "Do not eject the attacker early unless they are already doing harm; know their access fully first."
  - "If the recovery tooling may be compromised, rebuild it first in a clean place, or build a clean copy such as a new cloud account."
  - "Restoring known good can restore the hole: update old images, delete tainted snapshots, quarantine backups with attacker tools."
---

## What is in scope?

Before you touch anything, list every system, network, account and dataset the attacker touched or could have touched. You need two inputs: the affected assets, and the attacker's methods (their TTPs, see the Adversaries section) so you can spot related assets.

Scope spreads through trust. If the attacker controlled a configuration-distribution system, that system is in scope, and so is everything it pushed configuration to since the compromise. The investigation team must tell you whether any configuration was changed and where it went.

Two warnings:

- The effort is not proportional to how clever the attacker was. A company with no rebuild process can end up doing a huge recovery after a simple ransomware infection.
- Sort what you find into **short-term mitigations** (patch the hole, block the address) and **strategic changes** (change the build so vulnerable libraries cannot ship). Keep an owner and a list for each.

A useful trick: write down each attacker behaviour next to the defence you add against it. That table explains to everyone, later, why a new control exists.

## Five questions before you act

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 254" role="img" aria-label="Five questions feed one decision. How will the attacker react, is our tooling compromised, what variants exist, will recovery reintroduce the hole, and what mitigation options do we have. All five arrows lead to a box labelled recovery plan.">
    <defs><marker id="scope-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M271 30L470 93" marker-end="url(#scope-head)" />
    <path class="edge" d="M271 80L470 110" marker-end="url(#scope-head)" />
    <path class="edge" d="M271 125L470 125" marker-end="url(#scope-head)" />
    <path class="edge" d="M271 170L470 140" marker-end="url(#scope-head)" />
    <path class="edge" d="M271 220L470 156" marker-end="url(#scope-head)" />
    <g class="node node--call"><rect x="1" y="10" width="270" height="40" rx="8" /><text x="136" y="30">attacker's reaction?</text></g>
    <g class="node node--call"><rect x="1" y="60" width="270" height="40" rx="8" /><text x="136" y="80">our tools tainted?</text></g>
    <g class="node node--call"><rect x="1" y="105" width="270" height="40" rx="8" /><text x="136" y="125">variants elsewhere?</text></g>
    <g class="node node--call"><rect x="1" y="150" width="270" height="40" rx="8" /><text x="136" y="170">hole reintroduced?</text></g>
    <g class="node node--call"><rect x="1" y="200" width="270" height="40" rx="8" /><text x="136" y="220">real options?</text></g>
    <g class="node node--ok"><rect x="472" y="70" width="266" height="110" rx="8" /><text x="605" y="115">recovery plan</text><text x="605" y="137">+ checklists</text></g>
  </svg>
  <figcaption>Answer all five before the plan is final; each one can change what you do first</figcaption>
</figure>

### 1. How will the attacker respond?

There is a person on the other side. If you rebuild the six machines you know about, and the attacker sits on a seventh, they see the six go offline and may wipe the rest. So:

- Know the attacker's access as completely as you can before ejecting them.
- Wait for a full picture when you can. Eject early only when they are already doing harm: stealing data, destroying systems.
- If you do eject early, you are in a chess game: plan the next three moves and have the follow-up steps ready.
- Tell the investigation team your plan. They should be confident it stops the attacker.

### 2. Is the recovery tooling itself compromised?

Ask the investigation team directly. If the configuration server is owned, rebuild it first, in a clean place, before you rebuild any laptop it configures. If the restore tool was modified, fix the tool before you restore data with it. When the infrastructure itself is under attacker control, build a **clean copy** (a new network or account) and move assets onto it, rather than restoring on the tainted ground. In the cloud that can mean a fresh account or project.

### 3. What variants exist?

The attacker used a flaw in one web server; twenty others run the same software. Check whether those twenty were hit and fix the flaw on all of them. Then look wider: the same class of bug in related code, or the same bug in another product. Fuzzing and code review help with your own code; for vendor software, check for patches and include a broad round of upgrades in the recovery. A known mishap also tells you a category of risk, not only an instance. If one ship's anchor cuts one undersea cable, plan for any cable.

### 4. Will recovery reintroduce the hole?

Restoring "known good" can restore the bug:

- An old machine image or snapshot contains the vulnerable software. Rebuilding from it rebuilds the flaw. Update images and delete tainted snapshots before machines come back.
- If the attacker edited your configuration repository and you restore from it, you keep their changes. Decide how far back to go from the attack timeline. If you cannot date their changes, rebuild large parts from scratch.
- Backups may contain the attacker's tools. Quarantine them for analysis rather than restoring them.

### 5. What are your mitigation options?

Often all options are poor, and you pick the least bad one. The next module deals with the debt this creates.

> **Key idea:** before acting, know the scope and answer five questions: how will the attacker react, is your tooling clean, where else does the flaw live, will your restore bring the hole back, and what is the least bad option.
