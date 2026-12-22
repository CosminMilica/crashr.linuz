---
title: "Censorship & filters"
order: 6
level: surveillance
summary: "State censorship from China's three-layer system to internet shutdowns, then platform filtering: hate speech and terrorist-content rules, the EU, UK and Australian laws, moderation costs, and the book's view of radicalisation."
topics: ["censorship", "Great Firewall", "content moderation", "radicalisation"]
takeaways:
  - "Attention is now scarce, so a modern censor can drown a message as well as silence the speaker."
  - "China censors at three layers: the border, the application (domestic firms do it) and social flooding with approved speech."
  - "Shutdowns are the simplest censorship and the hardest to evade; a VPN does nothing when the whole network is off."
  - "Democracies now make platforms do the removing, under the DSA, the EU one-hour rule and the Online Safety Act."
  - "Overblocking deletes evidence, and the book doubts filtering stops radicalisation, which is social, not content-driven."
---

Censorship has two faces: **state censorship**, and **filtering by service companies**, often because a state or a law told them to. For the network mechanics (blocklists, DNS tricks, deep packet inspection) see [Filtering]({{ site.baseurl }}{% link _sec/21-06-filtering.md %}); this module is about policy and what works.

The book makes one framing point. When speech was scarce, censors tried to silence the speaker. Now **attention** is scarce, so a modern censor can also drown the message, and everyone can be a publisher.

## Authoritarian regimes

China is the book's main example. It argues that the system now works at three levels:

| Layer | What it does | Defence of the user |
|---|---|---|
| **Perimeter** | IP blocklists at border routers, DNS poisoning, keyword filtering by deep packet inspection, blocking of Tor and VPNs; in 2020 it began dropping TLS connections that hide the site name (encrypted SNI) | VPNs and Tor that imitate ordinary traffic ([Tor]({{ site.baseurl }}{% link _sec/20-03-tor.md %})) |
| **Application** | foreign services are blocked unless they cooperate; domestic firms (Tencent, Alibaba, Baidu) fill the gap and do both surveillance and censorship | none for ordinary users: the border is now the firm |
| **Social** | paid and volunteer commenters flood the space with approved speech; monitoring of the online and physical worlds is merged (cameras with face recognition) | none: it works on attention, not on blocking |

The book describes the Xinjiang system, which links online behaviour (such as having a VPN) to detention, and notes that several US and other governments sanctioned its contractors. It describes the Arab Spring of 2010 and 2011 as a lesson in both directions: social media helped organise protests, but only Tunisia ended up a democracy, and autocrats concluded that they should copy China. The book is unsure how much the Internet mattered compared with satellite television such as Al-Jazeera.

### Since 2020: blunter tools

- **Shutdowns.** Cutting access is now routine. India has been the most frequent user in the world year after year (mostly regional shutdowns, often in the name of public order), and Iran restricted mobile internet and blocked Instagram and WhatsApp during the protests of 2022. Myanmar's junta used shutdowns after its 2021 coup. A shutdown also hurts the economy and hides evidence of abuses.
- **Russia stopped being the open case.** The book calls Russia's Internet fairly open. After the invasion of Ukraine in February 2022 it blocked Facebook, Instagram and Twitter (now X), and has since throttled other foreign services and promoted a state-backed messenger, following the "sovereign internet" law of 2019.
- **Pressure on firms.** As the book notes for Vietnam in 2020, a state can slow a service down until the company agrees to remove content.

> **Note:** shutdowns and blocking are the simplest censorship, and the hardest to evade. A VPN does nothing when the whole network is off.

## Hate speech and platform filtering

Democracies disagree about speech. The US First Amendment protects a great deal; Germany and France ban Nazi material and incitement. The shift in the last decade is that law now makes the **platforms** do the removing:

| Law | Where | What it requires |
|---|---|---|
| **NetzDG** (2018) | Germany | large platforms must remove clearly illegal content within 24 hours or face fines up to €50m; since 2024 mostly superseded by the DSA |
| **Terrorist Content Online Regulation** (applied from June 2022) | EU | a national authority can order removal, and the host must act within **one hour** |
| **Digital Services Act** (fully applicable from February 2024) | EU | notice-and-action for illegal content, a duty on the biggest platforms to assess and reduce systemic risks, audits, fines up to 6% of global turnover; it keeps the EU's "no general monitoring" rule |
| **Online Safety Act** (2023) | UK | duties on services to find and remove illegal content and to protect children, enforced by Ofcom; its child-safety duties started to apply in 2025 and include age checks |
| **Under-16 social media minimum age** | Australia | accounts for under-16s must be blocked by the platforms; in force from December 2025 |
| **Section 230** (1996) | USA | platforms are not treated as the publisher of user posts, and may moderate in good faith; the 2018 sex-trafficking exception trimmed it, and its core survived Supreme Court cases in 2023 |

For takedown systems in copyright see [Policy & accessories]({{ site.baseurl }}{% link _sec/24-08-policy-and-accessories.md %}); for influence operations and the DSA's election duties see [Votes & doctrine]({{ site.baseurl }}{% link _sec/23-08-votes-and-doctrine.md %}).

Privacy and censorship pull against each other. Facebook's former security chief described a **spectrum** that the book quotes:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 150" role="img" aria-label="A spectrum from private to moderated. On the left, end-to-end encrypted chat, where users expect privacy and the service cannot read content. In the middle, large groups and channels, where expectations are unclear and the hard cases sit. On the right, public feeds and broadcast, where users expect moderation. A bar underneath runs from expect privacy to expect moderation.">
    <defs><marker id="spec-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M350 112H3" marker-end="url(#spec-head)" />
    <path class="edge" d="M350 112H697" marker-end="url(#spec-head)" />
    <text class="edge-label" x="350" y="144">expectation moves from privacy to moderation</text>
    <text class="edge-label" x="105" y="76">service cannot read</text>
    <text class="edge-label" x="350" y="76">the hard cases</text>
    <text class="edge-label" x="595" y="76">service must moderate</text>
    <g class="node node--ok"><rect x="1" y="4" width="210" height="44" rx="8" /><text x="106" y="26">end-to-end chat</text></g>
    <g class="node node--call"><rect x="245" y="4" width="210" height="44" rx="8" /><text x="350" y="26">groups, channels</text></g>
    <g class="node node--proc"><rect x="489" y="4" width="210" height="44" rx="8" /><text x="594" y="26">public feeds</text></g>
  </svg>
  <figcaption>Wherever a service cannot read the content, filtering by the service is impossible; the argument is about the middle</figcaption>
</figure>

The book raises other problems with filtering at scale:

- **Overblocking and lost evidence.** Banning every video of a killing also deletes evidence of local crimes and of human-rights abuses abroad. Keyword filters have been wrong since AOL barred the residents of Scunthorpe in the 1990s.
- **Human cost.** Behind the AI classifiers are thousands of moderators, often in poorer countries, who watch the worst material all day.
- **Private justice.** A handful of firms act as censor, prosecutor and judge for billions of people, without the due process we expect of a state, and are seen to favour the powerful. The book calls this unsustainable. The DSA's complaint rights and audits are a regulatory answer.
- **Algorithms.** Systems that maximise engagement promote fear and outrage; the book cites critics of recommenders and a former Facebook staffer who dealt with political manipulation in poorer countries without oversight.

## Radicalisation

The book is sceptical that blocking and reporting schemes work. It makes three points:

1. **Content is not the root.** It argues that young people who joined extremist groups were typically lonely, rejected or searching for an identity, and fell in with small groups that offered community and ideals. The pattern is similar for jihadist groups, white supremacist groups and gangs, and similar to joining sports clubs or bands. Studies of terrorists find that people mostly join for solidarity, not politics, so a group can answer a peace offer with more violence.
2. **Exclusion backfires.** Recruits need to see themselves as the good guys; treating a whole community as suspect confirms their story. The UK duty on teachers and lecturers to report students at risk (the Prevent scheme) is, the book argues, against the criminological evidence and applied unevenly. Prevent is contested, and its supporters point to early referrals that helped people; read this as the book's position.
3. **What it prefers.** Enforce existing laws on incitement to murder, let police watch traffic to the worst sites, leave other political material open, and invest in education. The book holds up Finland, which has taught critical thinking and media literacy in schools since 2014, and a university environment where everyone can find a group to belong to.

> **Key idea:** states censor with blocking, shutdowns and floods of approved speech, while democracies now make platforms do the removing, under laws such as the DSA, the EU one-hour rule and the Online Safety Act. The book doubts that filtering stops radicalisation, and prefers enforcing existing law, education and belonging.
