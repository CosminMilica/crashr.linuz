---
title: "Tradecraft"
order: 6
level: new-directions
summary: "Operational security for people at risk, framed defensively: using what is already there, intermittent threats, the haystack, advice per user, and why pervasive data and biometric borders are wearing out cover identities."
topics: ["opsec", "threat model", "traffic analysis", "cover identities"]
takeaways:
  - "Live off the land: use what both sides already share rather than buying special tools."
  - "Most threats are intermittent: nobody cares for years, then suddenly they do."
  - "Do not reuse identities; one username or IP address with every contact hands the next informant the list."
  - "Blend in and build a bigger haystack so your sensitive use hides inside ordinary use."
  - "Assume your records are joined: biometric borders and leaked databases make false identities ever harder to keep."
---

## Living off the land

Journalists, therapists and rights workers share one constraint: they must make the best use of what exists, not buy special tools. The book calls it **living off the land** (the same phrase hackers use for attacks that use only what is already on the target). Four questions drive the design:

| Question | Why it matters |
|---|---|
| **What do we already share?** | in the old days a gentlemen's club gave an official and a journalist a natural place to meet. Today, the question is which clubs and platforms both sides already use. Even behind China's firewall, some sites that take user content (the book names LinkedIn, GitHub and book reviews) offer encrypted ways to contact people |
| **What is the threat model, and when?** | most users face an **intermittent** threat: nobody cares for years, then suddenly they do. A secret police can only work so many files at once. A patient who becomes a celebrity suddenly attracts attention |
| **What support and capability?** | an analyst with an IT team, a magistrate with a police force, a candidate with unruly volunteers, a rights worker with nobody |
| **What will forensics find?** | police searches now meet terabytes across laptops, phones, cameras, TVs and sticks |

Two more rules come from these questions:

- **Do not reuse identities.** The missionary who uses one username or IP address with every convert hands the next informant the whole list. Same for an analyst who keeps probing one target's website with a recognisable pattern of queries.
- **Blend in.** To defeat routine traffic analysis it may be enough to have a job where everyone calls you: if the whole town phones the doctors' surgery, a call to the surgery tells little. Whether a tool is safe to use may depend on whether it is common *in that country*; the same app can give cover in one state and none in another (a firm that complies with warrants will not protect you from a government that can serve one).

### The haystack

If you don't want a needle found, build a larger haystack. Most searchers cannot examine every device, so a box of old electronic junk shelters one memory stick that holds an encrypted volume ([Disk encryption]({{ site.baseurl }}{% link _sec/20-01-disk-encryption.md %})). The same logic applies to ordinary data: ordinary, boring use of a service gives your sensitive use cover.

> **Note:** this describes how people at risk defend themselves. It is not legal advice, and its limits are real: what works depends on what the local opponent actually does, and it changes with place and time.

## Putting it together

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 170" role="img" aria-label="Four steps of operational security. One: name the opponent and when they act. Two: pick what the group already shares. Three: separate identities and devices for each role. Four: plan for the seizure of devices and for the failure of one member. Then train the group, because the group with the best operational security grows fastest.">
    <defs><marker id="trade-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M175 46H193" marker-end="url(#trade-head)" />
    <path class="edge" d="M363 46H381" marker-end="url(#trade-head)" />
    <path class="edge" d="M551 46H569" marker-end="url(#trade-head)" />
    <path class="edge" d="M655 72V110" marker-end="url(#trade-head)" />
    <g class="node node--proc"><rect x="5" y="24" width="170" height="44" rx="8" /><text x="90" y="46">1 opponent</text></g>
    <g class="node node--proc"><rect x="195" y="24" width="168" height="44" rx="8" /><text x="279" y="46">2 shared place</text></g>
    <g class="node node--proc"><rect x="383" y="24" width="168" height="44" rx="8" /><text x="467" y="46">3 separate roles</text></g>
    <g class="node node--call"><rect x="571" y="24" width="164" height="44" rx="8" /><text x="653" y="46">4 plan to fail</text></g>
    <g class="node node--ok"><rect x="455" y="112" width="280" height="44" rx="8" /><text x="595" y="134">train the whole group</text></g>
    <text class="edge-label" x="95" y="100">who, how often</text>
    <text class="edge-label" x="285" y="100">common, not odd</text>
    <text class="edge-label" x="467" y="100">one name, one job</text>
  </svg>
  <figcaption>Tradecraft is a habit of the whole group; one careless member can undo a good tool</figcaption>
</figure>

The book's advice, user by user (in each case the book frames it as what it would do):

| User | Main advice |
|---|---|
| missionary | cannot train his contacts and needs something common and inconspicuous; a widely used app may beat a special one |
| child | talk over dinner about scams and abuse, so that she slowly learns adversarial thinking; no need to make a child use Tor |
| therapist | know the risks and offer suggestions that empower the patient, without breaking trust. Informed consent is hard when the power gap is large |
| rights worker | evolves tradecraft from repeated brushes with the police and from colleagues' experience; training new recruits is part of recruiting them |
| analyst | Tor does what she needs; the danger is in careless queries that give the game away |
| gay man in a hostile state | the most exposed. Use Tor, a machine less exposed to the malware sites spread, and think in advance about what happens if raided. The book also admits that leaving may be the best answer |
| magistrate | defending a tip line against traitors on the *server* side is harder: compartment the records ([Compartments]({{ site.baseurl }}{% link _sec/10-02-compartments.md %})), use codenames for informants, and meet informants on their own channels |
| smuggler | a crypto phone can roll up the whole network when it is cracked; discipline decides who survives longest, so use ephemeral messages, change phones and SIMs, and see who is disciplined |
| journalist | needs to teach tactics to stressed sources: understanding people, threats and tools |
| candidate | short-lived, high-stakes, staffed by enthusiasts with bad habits: probably won't see his own weakness |

The book's reading is that groups with the best opsec grow fastest, and that people make mistakes however hard they try; but there are also many ways people become untraceable by accident (a phone line in a shared student house, a prepaid SIM, ISPs that keep poor logs). Technology is making opsec harder, even for states.

## Even Bond has a problem

Intelligence agencies depend on cover identities, and those are eroding. The book gives three warnings:

- **Dubai, 2010.** A 26-person Israeli team killed a Hamas official; the local authorities combined CCTV with hotel stays and border crossings and traced the group. Twelve had used British passports, some of them issued to people who had emigrated, but with the agents' photographs. Britain and Australia expelled Israeli diplomats over the passports.
- **Milan, 2003.** A cleric was kidnapped in Italy; a later report pinned it on the CIA and Italian prosecutors charged agents in their absence.
- **The OPM breach.** Chinese hackers stole the US security-clearance database, holding data on about 22 million current and former federal employees, intelligence staff included ([China & Russia]({{ site.baseurl }}{% link _sec/02-03-china-and-russia.md %})).

In a world of **biometric borders**, online passport databases and leaked or sold personal data, it is hard to travel under a false name. *Update:* the Salisbury poisoning of 2018 showed the new reality. Open-source investigators such as Bellingcat (with partners) used leaked and bought Russian databases, such as passport files and vehicle registrations, to name the officers whom British authorities accused, and to link their cover passports to military-intelligence addresses. Europe has since been rolling out an automated entry/exit system with biometrics at its external borders, and face matching is cheaper than ever ([Faces]({{ site.baseurl }}{% link _sec/17-02-faces.md %})).

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 200" role="img" aria-label="Data sources converge on a cover identity. Border cameras and biometrics, hotel and travel records, CCTV, leaked databases and registries all feed an analyst, who links the cover name to a real person.">
    <defs><marker id="bond-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M232 36H262V76H310" marker-end="url(#bond-head)" />
    <path class="edge" d="M232 88H310" marker-end="url(#bond-head)" />
    <path class="edge" d="M232 140H262V100H310" marker-end="url(#bond-head)" />
    <path class="edge" d="M232 183H284V108H310" marker-end="url(#bond-head)" />
    <path class="edge" d="M510 88H550" marker-end="url(#bond-head)" />
    <g class="node node--muted"><rect x="4" y="14" width="228" height="44" rx="8" /><text x="118" y="36">border biometrics</text></g>
    <g class="node node--muted"><rect x="4" y="66" width="228" height="44" rx="8" /><text x="118" y="88">hotel and travel</text></g>
    <g class="node node--muted"><rect x="4" y="118" width="228" height="44" rx="8" /><text x="118" y="140">CCTV</text></g>
    <g class="node node--muted"><rect x="4" y="170" width="228" height="26" rx="8" /><text x="118" y="183">leaked registries</text></g>
    <g class="node node--proc"><rect x="312" y="62" width="198" height="52" rx="8" /><text x="411" y="88">cover identity</text></g>
    <g class="node node--call"><rect x="552" y="62" width="186" height="52" rx="8" /><text x="645" y="88">real person</text></g>
    <text class="edge-label" x="411" y="150">cross-matched</text>
  </svg>
  <figcaption>A cover story that survived a single border check does not survive a cross-match of many data sets</figcaption>
</figure>

Agencies have answered in various ways: the Pentagon warned staff off consumer DNA-test kits, and some services reportedly returned to low-tech methods such as dead drops. There is no silver bullet. The defender's lesson is the same as for any at-risk person: assume your records are joined, and that the thing you must protect is not one secret but the whole pattern.

The book also warns about state systems that merge cameras, face recognition and machine learning into social control, noting that such prediction often works poorly and that the Chinese system was tested on the Uyghur population, with serious human-rights abuses and sanctions against firms involved.

> **Key idea:** good opsec is a group habit: share what is already common, keep roles and identities apart, plan for seizure and for failure of one member. And the covert world faces the same trend as everyone else: joined-up data and biometrics make false identities ever harder to keep.
