---
title: "Cut the line"
order: 6
level: locks-and-alarms
summary: "Fire, power and the alarm path: how attackers go after the communications and the response instead of the sensors, how alarm signalling moved to IP and cellular, and the lessons alarms teach about availability."
topics: ["feature interactions", "alarm signalling", "spoofing", "service denial"]
takeaways:
  - "Attackers exploit seams with power, fire alarms and fire exits, so treat fire plus intrusion as a possible attack."
  - "Cut the line and watch: if the responders leave with a \"fault\", the attacker has hours."
  - "Supervise every path and treat loss of signal as an alarm; a panel key must not be its serial number."
  - "Insiders and coerced keyholders need dual control that makes threatening one person pointless."
  - "Use dual-path signalling with jamming alerts, and plan for mass service denial of the response force."
---

## Fire, power and other interactions

Intruder alarms and barriers interact with other building services, and attackers exploit the seams:

| Interaction | What goes wrong | Design response |
|---|---|---|
| **power** | a power cut leaves the site dark and the alarm dead | battery and generator backup, and an alarm when mains power fails |
| **fire alarm** | a fire alarm opens doors, may make the intrusion system ignore its motion sensors, and pulls the dispatcher's attention to the fire | treat fire plus intrusion at a high-value site as a possible attack; keep intrusion sensing active |
| **fire exits** | they must open from inside, so they are the natural way out for a thief | alarmed exits, cameras, delayed egress where fire law allows |
| **lockdown vs evacuation** | at a nuclear site a bomb means "nobody in or out", a fire means "evacuate"; which rule wins if a bomb starts a fire? | decide the conflict in advance, not during the incident |
| **fire suppression** | a CO<sub>2</sub> or nitrogen dump in a server room can kill untrained people (nitrogen gives no warning, because a falling oxygen level causes no panic) | use it only where intruders and visitors can be kept out; train staff |

The book's art thief, Bruno, uses the fire interaction directly: a smoke grenade left on a timer during a visit sets off the fire alarm at night, the burglar alarm or its operator stops paying attention to motion sensors, and he breaks in through a fire exit. If caught, he claims to be a public-spirited passer-by saving the town's art.

The 2019 raid on the Green Vault (Grünes Gewölbe) in Dresden followed the pattern. A fire set at a nearby power distribution box cut the streetlights and the museum's power; guards saw the intruders on CCTV and called the police, who arrived too late. The haul was first valued at up to €1 billion. Much of it was recovered in 2022, and five members of a Berlin crime family were convicted in 2023.

## Attacking the communications

A capable attacker is at least as likely to go after the alarm's communications as its sensors. The attack points run all along the path:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 222" role="img" aria-label="Alarm signalling path: sensors report to the control panel, which signals over two paths, IP or fibre and cellular, to the alarm receiving centre, which calls the response. Attacks are marked at each stage: cutting the sensor wire, spoofing the panel, cutting or jamming the paths, flooding the centre with alarms, and watching who leaves after the response arrives. Silence on a path must count as an alarm.">
    <defs><marker id="signal-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M111 120H148" marker-end="url(#signal-head)" />
    <path class="edge" d="M260 112C282 112 278 50 298 50" marker-end="url(#signal-head)" />
    <path class="edge" d="M260 128C282 128 278 190 298 190" marker-end="url(#signal-head)" />
    <path class="edge" d="M470 50C492 50 486 112 503 112" marker-end="url(#signal-head)" />
    <path class="edge" d="M470 190C492 190 486 128 503 128" marker-end="url(#signal-head)" />
    <path class="edge" d="M635 120H663" marker-end="url(#signal-head)" />
    <g class="node node--proc"><rect x="1" y="100" width="110" height="40" rx="8" /><text x="56" y="120">sensors</text></g>
    <g class="node node--proc"><rect x="150" y="100" width="110" height="40" rx="8" /><text x="205" y="120">panel</text></g>
    <g class="node node--muted"><rect x="300" y="30" width="170" height="40" rx="8" /><text x="385" y="50">IP / fibre</text></g>
    <g class="node node--muted"><rect x="300" y="170" width="170" height="40" rx="8" /><text x="385" y="190">cellular</text></g>
    <g class="node node--proc"><rect x="505" y="100" width="130" height="40" rx="8" /><text x="570" y="120">alarm centre</text></g>
    <g class="node node--ok"><rect x="665" y="100" width="94" height="40" rx="8" /><text x="712" y="120">response</text></g>
    <text class="edge-label" x="110" y="162" style="fill: var(--amber-300)">cut the wire</text>
    <text class="edge-label" x="205" y="90" style="fill: var(--amber-300)">spoof the panel</text>
    <text class="edge-label" x="385" y="108" style="fill: var(--amber-300)">cut or jam</text>
    <text class="edge-label" x="385" y="132">silence = alarm</text>
    <text class="edge-label" x="570" y="90" style="fill: var(--amber-300)">flood with alarms</text>
    <text class="edge-label" x="690" y="162" style="fill: var(--amber-300)">watch who leaves</text>
  </svg>
  <figcaption>Attacks (amber) can hit every stage between the sensor and the guard</figcaption>
</figure>

| Attack | What it exploits | Defence |
|---|---|---|
| **cut the sensor wire** during opening hours, come back at night | nobody checks the sensor between arming and the break-in | supervised wiring that alarms on a cut or short; test every zone when arming |
| **insider** bribed, seduced or coerced into opening a gap | one person can disable a control | dual control in depth: two people for alarm maintenance and testing, and procedures that make coercing one person pointless |
| **spoof the panel**: splice in a box that keeps saying "all is well" | the alarm centre trusts whatever is on the line | authenticate the panel cryptographically, with a real secret key |
| **replay** the panel's heartbeat, slightly slowed, to bank minutes of "slack" | freshness is checked loosely | tight timing on challenges or heartbeats (see [Protocols & replay]({{ site.baseurl }}{% link _sec/04-01-replay.md %})) |
| **cut the line and watch** | guards come, find a "fault", and leave it until morning | treat loss of signal as an alarm and stay until the path is restored |
| **mass service denial** | the response force has finite capacity | redundancy, anonymity of what is monitored, and planning for many alarms at once |

Some notes on each:

- **Insiders.** In the UK's biggest robbery, at a Securitas cash depot in Tonbridge in 2006, robbers posing as police took the manager and his family hostage and forced him to let them in; they took about £53m. In 2004 a gang that police blamed on the IRA held the families of two Northern Bank keyholders at gunpoint and took about £26m from its Belfast headquarters, after which the bank replaced its banknotes so the stolen notes became useless. The book suggests two questions: "How would I do this if half my staff were convicts on day release?" and "What if a few of my staff worked for a gang that decided to rob me?" The Banking section covers dual control in depth.
- **Spoofing.** In the book's example, Bruno phones a rival gallery pretending to be the alarm company and asks for the serial number on the controller, which turns out to *be* the crypto key; he buys an identical unit and splices it in. Making the key equal to the serial number is a classic blunder, because the number appears on purchase orders and invoices. Black boxes that mimic alarm lines go back at least to 1981, when thieves in Hackensack, New Jersey, kept a cut alarm line looking alive and emptied a jade importer's warehouse.
- **Crypto done badly.** Good systems either stream a cryptographic pseudorandom sequence that the centre checks, or answer encrypted challenges from the centre as in IFF (see [Relays & reflections]({{ site.baseurl }}{% link _sec/04-03-relays.md %})). Designers without protocol training still pick weak algorithms or short keys.
- **Cut the line and watch.** The most powerful attack goes after the response, not the sensor. Bruno cuts the phone line, hides, and counts the uniforms that arrive and leave. If they all leave, the custodian has decided to "fix it in the morning", and Bruno has hours. It is a standard way to attack bank vaults and has been used on computer installations.
- **Mass service denial.** In New Jersey, burglars severed three trunk phone cables, which silenced phones and alarms for thousands of homes and businesses and three police stations, and stole about $2.1m of wholesale watches. An Oklahoma deputy sheriff cut the phone service of about 50,000 Tulsa households before breaking into a narcotics warehouse. Saturating the response force this way is the burglar's equivalent of a nuclear strike (compare [Redundancy & DDoS]({{ site.baseurl }}{% link _sec/07-04-redundancy-and-ddos.md %})).

## From copper to IP and cellular

The move from phone lines to broadband changed little: the burglar cuts the DSL line (the same copper) or the cable company's line instead. Alarm services often partner with broadband providers, while sensor makers compete in cheap volume markets with little incentive to do anything sophisticated. Since the book was written, alarm signalling has moved further:

| Change | Security consequence |
|---|---|
| **dual-path signalling** (IP plus cellular) is now standard for higher-risk sites; Europe's EN 50136 grades alarm transmission systems by how fast a path failure must be reported | two independent paths beat one cut; each path's silence must itself raise an alarm |
| **cellular backup** | open to jamming: cheap jammers block mobile signals, and the book reports one was used in the 2015 Hatton Garden burglary; good communicators report jamming as an alarm |
| **2G and 3G switch-offs** | alarm communicators built for old networks went silent unless replaced: US carriers shut their 3G networks in 2022; UK networks switched 3G off between 2023 and 2025 and must retire 2G by 2033 |
| **the end of analogue phone lines** (in the UK, the copper network is being retired by 2027) | alarms and telecare devices that dial over analogue lines can fail; a digital phone line dies in a power cut unless the router has a battery |
| **remote monitoring over the Internet** | a DDoS on the alarm company, its cloud platform or its network could silence thousands of sites at once; the book suggests anonymous alarm communications, so an attacker can't tell which sites to target |

The London insurance market long required premises insured for over £20m to have two independent ways to signal, traditionally a phone line plus cellular; by 2019 some offerings used two different 4G networks, which jamming can hit together. At the top end, nuclear rules require the largest sites to have both the alarm centre and an armed response force on the premises.

### Video doorbells and cloud cameras

Cheap cloud cameras and video doorbells give everyone remote verification and evidence, but they add the cloud's weaknesses to the alarm's:

| Weak spot | Example | What helps |
|---|---|---|
| account takeover | in 2023 the US FTC settled with Ring over employees and contractors viewing customers' private videos and weak protection against credential stuffing | MFA or passkeys on camera accounts; end-to-end encryption where offered |
| the vendor's own admin access | in 2021 attackers used administrator credentials found exposed online to view about 150,000 Verkada cameras in hospitals, schools, prisons and companies | limit vendor access; ask how support staff reach your video |
| Wi-Fi jamming | US police have warned of burglars using jammers to knock wireless cameras offline | wired connections, local recording, alarms on loss of video |
| privacy | cameras record neighbours, passers-by and visitors, and footage may be shared with police | point cameras at your own property; know the vendor's sharing policy |

### Hosting centres and angry people

For a hosting centre, the network is the operation. Concrete walls don't help if your single fibre runs through a roadside cabinet. You want at least two buried fibres to two different telecom operators, using routers from two different vendors. Even then, cutting communications is the simplest way to take a site out, which is why small firms run two sites and cloud providers dozens. Ask: who wants to dig, who knows where, and would you notice in time?

Finally, many physical incidents come from angry people walking in: spouses, former employees, customers. Where firearms are common, plan for shooters.

## Lessons learned

Why does a book about computer security spend a chapter on walls, locks and alarms? Because the lessons carry over:

| Lesson | In practice |
|---|---|
| most locks can be defeated | a photo of a metal key is enough to copy it, and many locks can be bumped; card keys cloned from close by. So alarms matter |
| service denial is the hardest part of many designs | alarms are where the industry learned to handle it |
| look at the whole system | deter, detect, alarm, delay and respond together, never one gadget |
| the outer perimeter is the paradox | it is where you most want reliable detection, and where you can trust it least |
| missed alarms trade off against false alarms | this trade-off, the **receiver operating characteristic** (ROC), recurs throughout security engineering |
| keeping guards alert is hard when almost every alarm is false | the US TSA found that, with test weapons placed several times per checkpoint per shift, about 20% got past screeners, but 60 to 75% with just one test per shift. In 2015, undercover government testers got weapons or fake explosives through in 67 of 70 attempts |
| know the real threat model | many real failures come from building for Charlie and expecting it to stop Bruno; study what actually goes wrong, not what crime writers imagine |
| don't leave it all to subcontractors | critical issues fall between the cracks of specialist trades |

The same thinking reappears in tamper-resistant processors, which detect attempts to penetrate them and respond by destroying their keys: see the Tamper resistance section.

> **Key idea:** an alarm is an availability system, and the smart attacker goes after its weakest stage: the line, the panel, the response force or the guards' patience. Supervise every path, treat silence as an alarm, verify alarms, and plan the response as carefully as the sensors.
