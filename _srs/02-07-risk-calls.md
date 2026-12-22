---
title: "Risk calls"
order: 7
level: adversaries
summary: "Five judgements for assessing adversary risk: you may be a target, sophistication is not success, don't underestimate, attribution is hard and attackers often feel safe."
topics: ["risk assessment", "attribution", "supply chain", "prioritisation"]
takeaways:
  - "You may be a target without knowing it: small firms are used for a signing key, a build pipeline or access to customers."
  - "Attackers take the cheapest path, not the cleverest, and attribution is often uncertain."
  - "Do the basics first: phishing-resistant authentication, patching edge systems, restored backups and least privilege."
  - "Defend against how, not who: TTPs and the kill-chain stage matter more to engineering than the name."
  - "Treat your supply chain as an adversary's door, and make yourself expensive layer by layer."
---

## Turning adversary knowledge into a decision

Profiles, motives and TTPs only help when they change what you build first. Run this loop and repeat it as your product, customers and the world change:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 124" role="img" aria-label="Five steps in a row: list your assets, ask who wants them, find the cheapest way in, fix the basics first, then layer defences and detection. A dashed line returns from the last step to the first, labelled revisit when things change.">
    <defs><marker id="risk-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M136 40H155" marker-end="url(#risk-head)" />
    <path class="edge" d="M291 40H310" marker-end="url(#risk-head)" />
    <path class="edge" d="M446 40H465" marker-end="url(#risk-head)" />
    <path class="edge" d="M601 40H620" marker-end="url(#risk-head)" />
    <path class="edge" d="M689 62V104H68V64" stroke-dasharray="6 5" marker-end="url(#risk-head)" />
    <text class="edge-label" x="380" y="96">revisit when things change</text>
    <g class="node node--muted"><rect x="1" y="18" width="135" height="44" rx="8" /><text x="68" y="40">list assets</text></g>
    <g class="node node--proc"><rect x="156" y="18" width="135" height="44" rx="8" /><text x="223" y="40">who wants it</text></g>
    <g class="node node--proc"><rect x="311" y="18" width="135" height="44" rx="8" /><text x="378" y="40">cheapest way</text></g>
    <g class="node node--ok"><rect x="466" y="18" width="135" height="44" rx="8" /><text x="533" y="40">basics first</text></g>
    <g class="node node--ok"><rect x="621" y="18" width="135" height="44" rx="8" /><text x="688" y="40">layer, detect</text></g>
  </svg>
  <figcaption>Adversary risk is a loop, not a document</figcaption>
</figure>

## Five judgements

| Judgement | What it means | Example |
|---|---|---|
| **You may not know you are a target** | small or boring firms are used as a stepping stone or for what they hold: a code-signing key, a build pipeline, access to customers | in 2012 attackers broke into a software firm to sign their own malware with its certificate; in 2020 a poisoned update to a network-monitoring tool reached thousands of customers |
| **Sophistication does not predict success** | attackers take the cheapest path that reaches their goal, not the cleverest | some of the most damaging intelligence operations began with a phished password |
| **Do not underestimate them** | a well-funded attacker may pay for a rare attack if the prize justifies it | intercepting hardware in the post to implant it is a documented case, though very rare |
| **Attribution is hard** | motives and identity can be disguised | NotPetya looked like criminal ransomware in 2017; governments later attributed it to Russian state hackers, and it spread through the update channel of a Ukrainian accounting package |
| **Attackers are not always afraid** | even when you know who they are, prosecution across borders may never happen | state-backed actors are rarely extradited |

What follows from them:

1. **Do the basics first.** Phishing-resistant authentication, patching of internet-facing systems, backups you have restored and least privilege beat a rare exotic attack on a list of priorities. Worry about a firmware backdoor after these hold.
2. **Study how, not who.** Since the name behind an attack is often uncertain, defend against the TTPs and the stage in the kill chain. Who it is matters for law and politics; how it works matters for engineering.
3. **Treat your supply chain as an adversary's door.** Your build system, signing keys, vendors, open-source dependencies and update channel give an attacker leverage over everyone who trusts you.
4. **Make yourself expensive.** Against a rich attacker you cannot win outright, but each layer raises their cost and their chance of being caught. A caught attacker warns other victims.
5. **Don't ignore the small adversary.** Anonymity, time and weak law enforcement let a lone attacker do a lot of damage.

To rank which flaws to fix first, combine this view with exploit data: [Threat models & numbers]({{ site.baseurl }}{% link _sec/27-03-threat-models.md %}) explains CVSS, EPSS and the known-exploited list, and [Threat models]({{ site.baseurl }}{% link _ctr/07-04-threat-models.md %}) shows a repeatable modelling method with STRIDE.

> **Key idea:** you cannot know exactly who will attack, so work from assets, cheapest paths and behaviour. Fix the basics, assume you are worth attacking, and raise the cost layer by layer.
