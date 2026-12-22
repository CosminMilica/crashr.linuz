---
title: "Know your burglar"
order: 1
level: locks-and-alarms
summary: "Why a security engineer must care about walls, locks and alarms, why alarms are the textbook availability problem, and the four burglars you design against."
topics: ["physical security", "availability", "threat model", "insiders"]
takeaways:
  - "Physical access beats logic, so a systems person usually ends up owning the seam between locks and software."
  - "An alarm lives for availability: the burglar only needs the message to be stopped, not read or forged."
  - "Security is not a scalar: name the attacker, from Derek and Charlie up to Bruno and Abdurrahman."
  - "Do not design for a weaker attacker than you face; building for Charlie while expecting to stop Bruno is how systems fail."
  - "Insiders change every model, so plan for a few of your staff working for the other side."
---

## Why the physical side is your job too

Most security engineers work on electronic systems, but walls and locks still matter, for six reasons:

| Reason | What it means for you |
|---|---|
| risk management | a firm's overall risk includes its buildings, not just its servers |
| the seam is yours | physical and logical protection interact, and it is easier to teach a computer person the basics of locks than the reverse, so the systems person usually ends up owning the seam |
| you will be asked | clients want your opinion on installations built by contractors who don't think in systems; your advice must be informed and diplomatic |
| physical access beats logic | most information security falls to someone who can touch the device: at the factory, in shipping, before installation, or in a hotel room |
| mechanical locks are weak | many can be opened quickly and covertly (see [Metal keys]({{ site.baseurl }}{% link _sec/13-03-metal-keys.md %})) |
| electronic locks are often weaker | broken cryptography such as MIFARE Classic, or poor integration of the mechanical and digital parts (see [Cards & smart locks]({{ site.baseurl }}{% link _sec/13-04-cards-and-smart-locks.md %})) |

Much of physical security is common sense. The useful extras come from criminology and architecture (how to make crime less likely around a site) and from a rich case study: the burglar alarm.

## Alarms teach availability

To beat a burglar alarm you don't need to read or forge its messages. You only need to make it stop working, or to convince the guards that it is unreliable. If there is a burglar in the vault you don't care who else learns it (confidentiality), and you hardly care who told you (authenticity). You care that the warning gets through.

| System | Property it lives for |
|---|---|
| military messaging | confidentiality |
| bookkeeping | integrity and authenticity of records |
| **alarms** | **availability**: the message must not be stopped |

The book notes a mismatch: historically about 90% of security research was about confidentiality, 9% about authenticity and 1% about availability, while real attacks and real budgets run the other way round. Alarms are where the hard lessons about denial of service were learned first (see also [Failure models]({{ site.baseurl }}{% link _sec/07-03-failure-models.md %})).

## Same method, different materials

Physical security engineering follows the same loop as the digital kind: analyse the threats, design a system of equipment **and** procedures, test it, and evaluate it against criteria agreed with the customer. The design is driven by a five-step policy, **deter, detect, alarm, delay, respond**, covered in [Deter and delay]({{ site.baseurl }}{% link _sec/13-02-deter-and-delay.md %}).

Two points carry straight over from computer security:

- **Procedures must live in the culture.** How do you cope when your facility manager's family is taken hostage? Dual control works best when staff see it protects *them*: if one person can't open the vault, there is no point kidnapping one person's family.
- **Security must be unified.** There is little point in spending $10m on a vault holding $100m of diamonds if a crook can slip a false delivery order into your system and send a courier to collect the stones from reception. The weakest path may run through IT, the front desk or the loading bay.

## Four burglars

Security is not a scalar. "Is this lock secure?" has no answer until you add *against whom, and where?* The book borrows a working classification from a US Army expert on intrusion detection:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 170" role="img" aria-label="Four model attackers in order of rising skill and resources: Derek, an unskilled opportunist; Charlie, a skilled career burglar; Bruno, a highly skilled art thief who may have an insider; and Abdurrahman, a state-backed team. Bruno is the usual design target for banks and computer rooms.">
    <defs><marker id="burglar-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M20 152H738" marker-end="url(#burglar-head)" />
    <text class="edge-label" x="380" y="140">more skill, more money, more insider help</text>
    <text class="edge-label" x="86" y="74">unskilled</text>
    <text class="edge-label" x="86" y="92">grabs what he can sell</text>
    <text class="edge-label" x="282" y="74">skilled</text>
    <text class="edge-label" x="282" y="92">career burglar</text>
    <text class="edge-label" x="478" y="74">highly skilled</text>
    <text class="edge-label" x="478" y="92">art thief, maybe an insider</text>
    <text class="edge-label" x="674" y="74">skilled and funded</text>
    <text class="edge-label" x="674" y="92">state team</text>
    <g class="node node--muted"><rect x="1" y="10" width="170" height="40" rx="8" /><text x="86" y="30">Derek</text></g>
    <g class="node node--proc"><rect x="197" y="10" width="170" height="40" rx="8" /><text x="282" y="30">Charlie</text></g>
    <g class="node node--ok"><rect x="393" y="10" width="170" height="40" rx="8" /><text x="478" y="30">Bruno</text></g>
    <g class="node node--call"><rect x="589" y="10" width="170" height="40" rx="8" /><text x="674" y="30">Abdurrahman</text></g>
  </svg>
  <figcaption>Banks and computer rooms are usually designed with Bruno in mind</figcaption>
</figure>

| Attacker | Profile | Skill and resources | Who studies him |
|---|---|---|---|
| **Derek** | 19-year-old addict looking for a low-risk theft to fund his next fix | unskilled, opportunistic | sociologists |
| **Charlie** | 40, seven burglary convictions, years in prison; not bright but cunning, full of prison "lore"; robs small shops and suburban houses | skilled | criminologists |
| **Bruno** | "gentleman" art thief with a gallery as cover, an old conviction and a new name; does occasional covert jobs for intelligence agencies; can pick locks and tamper with alarms | highly skilled, may recruit an unskilled insider such as a cleaner | security engineers |
| **Abdurrahman** | leads a dozen agents with military training, weapons and state technical support; plants bugs and malware by covert entry, might be sent to steal nuclear material; sees himself as a good man | highly skilled, well funded, may suborn skilled insiders | the military |

Bruno is not the most capable civilian criminal (that is probably the money launderer or the malware author), but he is the one most physical defences are built against. Two warnings follow:

- **Don't design for a weaker attacker than you face.** Many terrorists are barely at Charlie's level, but you would not design a nuclear power station on that assumption. Building for Charlie while expecting to stop Bruno is how many real systems fail.
- **Physical and digital opponents blur.** Abdurrahman's job today is often covert entry to install malware or spyware (see [The Five Eyes]({{ site.baseurl }}{% link _sec/02-02-five-eyes.md %}) and [Others & attribution]({{ site.baseurl }}{% link _sec/02-04-others-and-attribution.md %})). And when your power station's dozens of contractors run their systems in the cloud, you can bet one of them is open to a capable hacker, whatever your fences look like.

> **Note:** insiders change every model. A Bruno with a bribed cleaner, or an Abdurrahman with a coerced keyholder, walks past barriers rated for outsiders. Plan for "a few of my staff work for the other side".

> **Key idea:** physical security is security engineering with heavier materials: same threat models, same need to cover the whole system. Alarms are its availability problem, and you design against a named attacker (usually Bruno), never against "burglars" in general.
