---
title: "Attacker profiles"
order: 2
level: adversaries
summary: "Hobbyists, vulnerability researchers, governments and activists: what each wants, how they relate to a system owner and what to do about them."
topics: ["hobbyists", "researchers", "nation-state", "hacktivism"]
takeaways:
  - "Profiles are a thinking aid for asking which attackers could reach you, not a law."
  - "Give researchers a safe route: a `security.txt`, a contact address and a no-prosecution policy for good-faith reports."
  - "You may be a target through your data, your customers or your position, without knowing it."
  - "You will not out-spend a state; make yourself costly, protect the key assets first and log well enough to notice."
  - "Activists are loud: patch fast, harden DNS and third-party content paths, keep tested backups and plan for floods."
---

## Profiles, not boxes

A **profile** groups attackers by who they are and who they work for. It is a thinking aid, not a law: the lines blur, and no two attacks match. Use profiles to ask "which of these could reach us, and what would they do?" Below are the four that usually surprise teams. Crime and automation have their own module, insiders another.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 218" role="img" aria-label="Five profiles in a row, coloured by how they relate to you. Hobbyists and researchers are mostly allies, shown in teal. Governments, activists and criminals are adversaries, shown in amber. Under each profile is its usual goal and one lever you control: learn from hobbyists, give researchers a disclosure route, take the long view against governments, build resilience against activists, and raise the cost for criminals.">
    <defs><marker id="prof-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="380" y="12">mostly allies  ...  mostly adversaries</text>
    <path class="edge" d="M72 74V92" marker-end="url(#prof-head)" />
    <path class="edge" d="M226 74V92" marker-end="url(#prof-head)" />
    <path class="edge" d="M380 74V92" marker-end="url(#prof-head)" />
    <path class="edge" d="M534 74V92" marker-end="url(#prof-head)" />
    <path class="edge" d="M688 74V92" marker-end="url(#prof-head)" />
    <path class="edge" d="M72 134V152" marker-end="url(#prof-head)" />
    <path class="edge" d="M226 134V152" marker-end="url(#prof-head)" />
    <path class="edge" d="M380 134V152" marker-end="url(#prof-head)" />
    <path class="edge" d="M534 134V152" marker-end="url(#prof-head)" />
    <path class="edge" d="M688 134V152" marker-end="url(#prof-head)" />
    <g class="node node--ok"><rect x="1" y="30" width="142" height="44" rx="8" /><text x="72" y="52">hobbyists</text></g>
    <g class="node node--ok"><rect x="155" y="30" width="142" height="44" rx="8" /><text x="226" y="52">researchers</text></g>
    <g class="node node--call"><rect x="309" y="30" width="142" height="44" rx="8" /><text x="380" y="52">governments</text></g>
    <g class="node node--call"><rect x="463" y="30" width="142" height="44" rx="8" /><text x="534" y="52">activists</text></g>
    <g class="node node--call"><rect x="617" y="30" width="142" height="44" rx="8" /><text x="688" y="52">criminals</text></g>
    <g class="node node--muted"><rect x="1" y="94" width="142" height="40" rx="8" /><text x="72" y="114">curiosity</text></g>
    <g class="node node--muted"><rect x="155" y="94" width="142" height="40" rx="8" /><text x="226" y="114">find, report</text></g>
    <g class="node node--muted"><rect x="309" y="94" width="142" height="40" rx="8" /><text x="380" y="114">data, power</text></g>
    <g class="node node--muted"><rect x="463" y="94" width="142" height="40" rx="8" /><text x="534" y="114">a message</text></g>
    <g class="node node--muted"><rect x="617" y="94" width="142" height="40" rx="8" /><text x="688" y="114">profit</text></g>
    <g class="node node--proc"><rect x="1" y="154" width="142" height="40" rx="8" /><text x="72" y="174">listen</text></g>
    <g class="node node--proc"><rect x="155" y="154" width="142" height="40" rx="8" /><text x="226" y="174">disclosure</text></g>
    <g class="node node--proc"><rect x="309" y="154" width="142" height="40" rx="8" /><text x="380" y="174">long view</text></g>
    <g class="node node--proc"><rect x="463" y="154" width="142" height="40" rx="8" /><text x="534" y="174">resilience</text></g>
    <g class="node node--proc"><rect x="617" y="154" width="142" height="40" rx="8" /><text x="688" y="174">raise cost</text></g>
  </svg>
  <figcaption>Each profile has a goal and one lever you control; the first two are allies if you treat them well</figcaption>
</figure>

## Hobbyists

The first hackers were curious people who took machines apart to see how they worked, and found flaws the designers had missed. Most follow a personal ethic of not causing harm. They are useful: their questions expose assumptions, and a clear route for them to tell you what they found keeps their curiosity on your side.

## Vulnerability researchers

Researchers find flaws as a job, a side income or by accident as ordinary users. They usually follow **disclosure norms**: report privately, give the owner time to fix, then publish. Step outside those norms (reading real user data, causing harm) and the reward is gone and the act may be a crime.

- Publish a **security.txt** file and a contact address, and a written policy that promises not to prosecute good-faith reports. A bug bounty is optional; a working intake is not.
- Red teams and penetration testers play the same role with your written permission and rules of engagement.
- Reply fast and say thank you. An ignored researcher may go public.

## Governments

Governments hire attackers for intelligence gathering, policing at home, economic espionage and, in conflict, disruption of power, water, banking or defence. They have large budgets and patience, and they can buy attacks from commercial vendors. Commercial spyware sold to states has been found on the phones of journalists and activists, so "government" can also mean a government's contractor aiming at your users.

You may be a target without knowing it:

- **Your data** may be hard for them to get any other way: private messages, location, contacts. The 2018 Strava heatmap showed secret military sites because soldiers logged runs.
- **Your customers** may matter: a chip designer or a defence supplier is attacked for its designs.
- **Your position** may matter: small firms were caught in Operation Aurora (2010) without thinking of themselves as targets, and today suppliers and managed-service providers are hit to reach someone bigger.

You will not out-spend a state. The aim is to make yourself costly and risky: protect the most sensitive assets first, add layers over the years, log well enough to notice, and hope that being caught early warns other victims.

## Activists

Hacktivists use technology to push a political message. Typical acts are defacing a site, taking over a third party that serves your content (a 2015 case altered a military site through its CDN), leaking data and floods of traffic. They are loud and often take credit, and some are not skilled: public tools are enough. Ask honestly whether your project touches contested topics, hosts user content or serves groups that attract attention. If yes, patch quickly, harden your DNS and third-party content paths, keep tested backups and plan for floods (see the Denial of service section, and [Floods & reflection]({{ site.baseurl }}{% link _sec/21-02-floods-and-reflection.md %})).

> **Key idea:** match each profile to a lever you control: listen to hobbyists, give researchers a safe route, take the long view against states and prepare for loud, public attacks from activists.
