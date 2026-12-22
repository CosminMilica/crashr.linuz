---
title: "Who may arm"
order: 2
level: nuclear-command
summary: "From improvised safety to coded locks: the Kennedy memorandum, batch arming codes, and the rule that authorisation, environment and intent must all agree."
topics: ["NSAM 160", "use control", "authorization", "environmental sensing"]
takeaways:
  - "Kennedy's memo moved control from guards into the weapon, because your own officers and allies are part of the threat model."
  - "A weapon should sense an environment unique to its use, such as weightlessness in flight, before it can arm."
  - "One arming code for all weapons leaks through maintenance, so codes were split into batches matching measured-response options."
  - "Arming needs authorization, environment and intent together: permission, context and a deliberate act."
---

## From improvisation to drill

Early safety was improvised. The bomb dropped on Hiroshima was armed in flight: heavily loaded bombers had crashed on take-off from the same island, so the weapons officer chose to fit the explosive charge only once airborne, and practised doing it the day before.

In the 1950s weapons moved under the wings of single-seat aircraft, where nobody could reach them in flight. Arming moved to a **combination lock**: the pilot typed a six-digit code into a keypad behind a sealed lid. That was the first step towards central control, since the pilot might only receive the code once airborne. Today the opposite extreme rules: every mechanism and procedure is tested, drilled and reviewed by several agencies.

## The Kennedy memorandum

The Cuban missile crisis of October 1962 made accidental war feel real. A Soviet submarine, B-59, was harassed by US ships dropping practice depth charges to force it up. Its captain believed war had started and wanted to fire a nuclear torpedo, but launch needed the agreement of three senior officers, and one of them, Vasily Arkhipov, refused. A **multi-person rule** may have prevented a nuclear war.

Kennedy's science adviser, Jerome Wiesner, then looked at US weapons in Europe and found:

| Threat | What Wiesner found |
|---|---|
| an ally seizes weapons in a crisis | hundreds of weapons in Greece and Turkey, which sometimes fought each other, guarded by token US forces |
| a foreign pilot flies off with one | aircraft on alert, fully armed, with only a young sentry on the runway |
| a US officer acts alone | a commander under pressure might decide Washington "would agree if they knew" |

The answer was **National Security Action Memorandum 160**: the roughly 7,000 US weapons dispersed to NATO commands had to be brought under positive US control **by technical means**, whoever held them. It was sold to Congress as protection against foreigners, but a rogue officer of one's own was high on the list.

> **Note:** the threat model included your own side. Guards, however loyal, can be overpowered or can collude; only a control built into the weapon holds when the people around it fail.

## Sensing the environment

The weapons labs were already working on a basic principle: a weapon must sense **an environment unique to its intended use** before it can arm. A ballistic warhead must experience the weightlessness of its flight, and an artillery shell the huge acceleration of being fired. On the ground, or dropped by accident, neither happens, so the weapon stays safe.

Small demolition munitions, carried by troops and set off by timers, have no such unique environment. For them, protection had to come from codes and from a special tamper-sensing container.

## Codes in batches

The next tool was a secret **arming code** that released a lock deep inside the weapon. Its weak point was maintenance: whenever a technician opened the weapon, for example to change a battery, the code might leak. So one code for every weapon was unacceptable, and codes were shared only by small **batches**.

Then doctrine changed. Massive retaliation (all or nothing) gave way to **measured response**: the President must be able to arm chosen groups, such as "all artillery in one country". That turns one top-level unlock message into many batch codes:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 200" role="img" aria-label="A top-level unlock message from the national command authority releases chosen batch codes. Batch 1 and batch 3 are released and their weapons can be armed; batch 2 is not released, so its weapons stay locked.">
    <defs><marker id="batch-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M350 48V64M110 64H590M110 64V82M350 64V82M590 64V82" />
    <path class="edge" d="M110 122V138M50 138H170M50 138V156M110 138V156M170 138V156" />
    <path class="edge" d="M350 122V138M290 138H410M290 138V156M350 138V156M410 138V156" />
    <path class="edge" d="M590 122V138M530 138H650M530 138V156M590 138V156M650 138V156" />
    <g class="node node--call"><rect x="200" y="6" width="300" height="42" rx="8" /><text x="350" y="27">unlock message</text></g>
    <g class="node node--ok"><rect x="30" y="82" width="160" height="40" rx="8" /><text x="110" y="102">batch 1 code</text></g>
    <g class="node node--muted"><rect x="270" y="82" width="160" height="40" rx="8" /><text x="350" y="102">batch 2 code</text></g>
    <g class="node node--ok"><rect x="510" y="82" width="160" height="40" rx="8" /><text x="590" y="102">batch 3 code</text></g>
    <g class="node node--proc"><rect x="28" y="156" width="44" height="36" rx="8" /><text x="50" y="174">W</text></g>
    <g class="node node--proc"><rect x="88" y="156" width="44" height="36" rx="8" /><text x="110" y="174">W</text></g>
    <g class="node node--proc"><rect x="148" y="156" width="44" height="36" rx="8" /><text x="170" y="174">W</text></g>
    <g class="node node--muted"><rect x="268" y="156" width="44" height="36" rx="8" /><text x="290" y="174">W</text></g>
    <g class="node node--muted"><rect x="328" y="156" width="44" height="36" rx="8" /><text x="350" y="174">W</text></g>
    <g class="node node--muted"><rect x="388" y="156" width="44" height="36" rx="8" /><text x="410" y="174">W</text></g>
    <g class="node node--proc"><rect x="508" y="156" width="44" height="36" rx="8" /><text x="530" y="174">W</text></g>
    <g class="node node--proc"><rect x="568" y="156" width="44" height="36" rx="8" /><text x="590" y="174">W</text></g>
    <g class="node node--proc"><rect x="628" y="156" width="44" height="36" rx="8" /><text x="650" y="174">W</text></g>
  </svg>
  <figcaption>Measured response: the top releases chosen batches (teal), the rest of the weapons stay locked</figcaption>
</figure>

Add **disarming codes** for maintenance and recovery, and the trade-off between keeping weapons safe and keeping them usable, and you get a system of real complexity. How to derive the codes safely is in [Codes & quorums]({{ site.baseurl }}{% link _sec/15-03-codes-and-quorums.md %}).

## Authorization, environment, intent

Underneath it all sits a **security policy**: what must be true before a warhead may detonate? The US answer is three conditions, all required:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 200" role="img" aria-label="Three conditions feed a gate that requires all of them: authorization from the national command authority, the right environment sensed by the weapon, and a clear act of intent by the unit commander. Only when all three are present can the weapon arm.">
    <defs><marker id="aei-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M232 33L358 86" marker-end="url(#aei-head)" />
    <path class="edge" d="M232 100H358" marker-end="url(#aei-head)" />
    <path class="edge" d="M232 167L358 114" marker-end="url(#aei-head)" />
    <path class="edge" d="M482 100H558" marker-end="url(#aei-head)" />
    <text class="edge-label" x="520" y="90">all 3</text>
    <g class="node node--proc"><rect x="2" y="6" width="230" height="54" rx="8" /><text x="117" y="24">authorization</text><text x="117" y="44">national command</text></g>
    <g class="node node--proc"><rect x="2" y="73" width="230" height="54" rx="8" /><text x="117" y="91">environment</text><text x="117" y="111">sensed by weapon</text></g>
    <g class="node node--proc"><rect x="2" y="140" width="230" height="54" rx="8" /><text x="117" y="158">intent</text><text x="117" y="178">commander's act</text></g>
    <g class="node node--call"><rect x="360" y="76" width="122" height="48" rx="8" /><text x="421" y="100">AND</text></g>
    <g class="node node--ok"><rect x="560" y="76" width="158" height="48" rx="8" /><text x="639" y="100">may arm</text></g>
  </svg>
  <figcaption>Three independent conditions, each from a different source, must agree</figcaption>
</figure>

| Condition | Comes from | How it was implemented |
|---|---|---|
| **authorization** | the national command authority: the President and lawful successors | early systems: a four-digit code entered into the weapon |
| **environment** | the weapon's own sensors | flight sensing; a special container for demolition munitions |
| **intent** | the commander of the aircraft, ship or unit | aircraft: a six-digit "use control" code; missile silos: two officers each turn a key |

Whatever the platform, intent must be a **unique signal** that can't happen by accident. The book notes that about 22 bits, derived from a six-digit code, is believed to balance usability against the risk of arming by mistake.

The pattern is useful far from weapons. Strong access decisions often combine **permission from above** (policy), **context checked by the system itself** (device state, location) and **a deliberate act by the person** (a key touch, a second approval). Each covers a failure the other two miss.

> **Key idea:** Kennedy's memo moved control from guards into the weapon itself. The policy it led to requires three independent signals, authorization, environment and intent, so no single person, accident or stolen code is enough.
