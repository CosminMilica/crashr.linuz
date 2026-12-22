---
title: "Sustainable security"
order: 8
level: assurance
summary: "Why patching must outlive the sale: durable goods, planned obsolescence, the EU Sale of Goods Directive and the support-period laws that followed, plus the research problems of long-lived software."
topics: ["sustainability", "support period", "Sale of Goods", "right to repair"]
takeaways:
  - "Products are now a moving target: a car needs security testing and a way to take updates, not only safety testing."
  - "The EU Sale of Goods Directive (applied from January 2022) makes security updates part of conformity for digital goods."
  - "Newer rules set support periods: CRA at least five years, ecodesign OS updates for phones, PSTI in the UK."
  - "Long-life problems include expiring roots, shortening certificate lifetimes, and compilers optimising away constant-time code."
  - "Aim for a learning system: a fix after one crash should stop it happening again."
---

## The moving target

The EU study in the previous module found its most serious long-term problem here: products stop being static. As flaws are patched, regulators face a moving target, and a car needs **security testing and a way to take updates**, not only safety testing.

Most two-year-old phones go unpatched because the maker and the network operator can't agree on who does it (compare [Ship, then patch]({{ site.baseurl }}{% link _sec/08-05-ship-then-patch.md %})). So how do you patch a 25-year-old car that has changed hands several times and been exported abroad? The car industry resisted liability for software updates beyond about six years. Yet:

- The carbon emitted making a car is about as much as it burns in fuel over its life, and the average car is scrapped at about 15 years. Cutting that to six years would be an environmental loss, and the whole electric-vehicle case assumes cars last about as long as today's.
- Sooner or later, a car with out-of-date software may fail its roadworthiness test.

Other pressures pointed the same way. Right-to-repair campaigners were angry at vendors who used "security" to block repairs (see [Policy & accessories]({{ site.baseurl }}{% link _sec/24-08-policy-and-accessories.md %}) for parts pairing). Consumer groups warned of "smart" fridges that turn into bricks when the vendor shuts down the server. **Planned obsolescence** has a history: a 1924 cartel of light-bulb makers agreed to cut bulb life from 2,500 to 1,000 hours, France made shortening product life illegal in 2015, and Apple was fined in France after admitting that a software update slowed older iPhones. The 2016 Mirai botnet, built from IoT cameras with default passwords and no patches, was the practical proof of the problem.

## Sale of Goods Directive

The EU's **Sale of Goods Directive** (2019/771) is the first law of this kind. It applies to contracts from **January 2022** (the book expected 2021). For goods "with digital elements", the seller must supply updates, including security updates, so the goods stay in conformity:

| Point | What it says |
|---|---|
| Scope | software in the goods, online services they connect to, and apps that talk to them |
| Duty | supply updates the consumer can reasonably expect, security updates included |
| Period | at least the seller's liability period (two years under the directive), and longer when a reasonable buyer would expect it |
| Reasoning | existing rules already make vendors of durable goods such as cars and washing machines supply spare parts for about ten years; the recitals say expectations for security updates may run longer |

The wording is vague on purpose, so lobbying over what "reasonable" means continues. Still, it moved update duties from a promise to a legal right.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 250" role="img" aria-label="Three horizontal bars on a common time axis from sale to end of life. The top bar, hardware lifetime, is long. The middle bar, software updates before these laws, stops early, leaving a long gap labelled unpatched years. The bottom bar, software updates under support-period laws, runs much longer and closes most of the gap.">
    <path class="edge" d="M150 20V200H680" />
    <text class="edge-label" x="150" y="16" style="text-anchor:start">sale</text>
    <text class="edge-label" x="680" y="226" style="text-anchor:end">time</text>
    <g class="node node--ok"><rect x="150" y="34" width="500" height="36" rx="8" /><text x="400" y="52">hardware still works</text></g>
    <g class="node node--call"><rect x="150" y="90" width="150" height="36" rx="8" /><text x="225" y="108">old support</text></g>
    <path class="edge" style="stroke-dasharray:6 5" d="M310 108H640" />
    <text class="edge-label" x="475" y="100">unpatched years</text>
    <g class="node node--proc"><rect x="150" y="146" width="380" height="36" rx="8" /><text x="340" y="164">support-period laws</text></g>
  </svg>
  <figcaption>Schematic: the law's aim is to shrink the gap between hardware life and software support</figcaption>
</figure>

## What came after

The book (2020) ended with hope for this direction. Since then:

| Law | Date | What it requires |
|---|---|---|
| **Cyber Resilience Act** (EU) | in force Dec 2024; reporting from Sep 2026; main duties Dec 2027 | security by design, vulnerability handling and security updates for a **support period** of at least five years unless the product is expected to last less |
| **Product Liability Directive**, revised (EU) | 2024 | software counts as a product; makers can be liable for defects, including missing security updates |
| **Ecodesign rules for smartphones and tablets** (EU) | from June 2025 | operating-system updates for at least five years after the model leaves the market, plus spare parts and battery rules |
| **Right-to-repair directive** (EU) | adopted 2024 | makers of listed product types must offer repair, at a reasonable price, after the legal guarantee ends |
| **PSTI regime** (UK) | April 2024 | no universal default passwords, a published vulnerability-reporting contact, and a stated minimum support period for consumer connectable products |

Windows 10 shows the problem outside the law. Microsoft ended free support in October 2025, and many PCs that ran it fine could not upgrade to Windows 11 because of its hardware requirements. Owners had to buy new hardware, join a one-year extended-update scheme, or run unpatched. The same arguments about waste and security came up again.

## New research directions

The book calls long-term maintenance of safe and secure software a **grand challenge** for computer science. For 60 years Moore's law made computers consumables: we tolerated slow, bloated software and complex hardware because next year's chips would be faster. That is ending, and the trash piles up: side channels like Spectre caused by deep CPU pipelines (see [Rowhammer & Spectre]({{ site.baseurl }}{% link _sec/19-04-rowhammer-and-spectre.md %})), technical debt, and monopolies that assumed a new technology would soon replace each one.

Examples of long-life problems:

| Problem | Why it hurts |
|---|---|
| **Expiring root certificates** | A CA root expires inside a TV that can't be updated, and the device is bricked; clients, not servers, must be fixed. |
| **Shorter certificate lifetimes** | Browsers cut lifetimes to push everyone to automate renewal; the industry has agreed to keep shortening them, towards about 47 days by 2029. Devices that can't update fall out. |
| **Long-lived equipment** | Substations and petrochemical plants rarely update; building systems are a hybrid, with some vendors offering 25-year-stable Linux and others pushing cloud control. |
| **Compilers undoing security** | A compiler "optimises away" constant-time code or the zeroing of keys, because it can't see the programmer's intent, and millions of machines become less secure overnight. |
| **No accident data** | Cars log control inputs and sensor data, but investigators get little of it and even less of the software's provenance. |

The pilot project of the book's authors tackled the compiler problem. C has no way to say "this must run in constant time" or "this memory must really be wiped"; they added **code annotations** and built a proof of concept as plugins for the LLVM compiler. The point is that toolsmiths should be allies of security, not accidental enemies (see [Timing & power]({{ site.baseurl }}{% link _sec/19-03-timing-and-power.md %})).

For cars the aim is a **learning system**: when a self-driving test car killed a pedestrian who was pushing a bicycle in 2018, because its software expected pedestrians only at crossings, a patch should stop it happening again. Aviation does this through mandatory accident monitoring and feedback to designers; medical devices are starting; cars have only junction fixes after several crashes. That needs laws to get fine-grained data from vendors to investigators and insurers, and balancing safety, privacy and jurisdiction. Finally, the book asks for a fresh look at **antitrust**: if Moore's law stalls, today's dominant firms may stay dominant for decades, as the railways did.

## Summary

In the old days the question was "how do we know when we're done?" Now we are never done, and anyone who says they are should not be trusted. The key points of this whole section:

- Evaluation schemes grew in separate worlds, the military Orange Book and its successors, and safety certification in healthcare, aviation and cars. Vendors game them and try to capture regulators.
- Safety and security can no longer be separated: the emphasis moves from pre-market testing to **monitoring, response and updates**, towards a learning system.
- Vendors are expected to fix products promptly, for a reasonable time. That raises costs and links security to politics, trade and sovereignty. The book predicts that the politics of security will be a growth topic in the 2020s.
- Open problems: assurance in ecosystems such as cars talking to apps and clouds, making safety and security engineers understand each other, lightweight mechanisms that improve real systems (for example, cleaning up insecure sample code, retiring unsafe library defaults) and testing of AI systems, with their biases.

> **Key idea:** security is no longer a certificate at the point of sale but a promise to keep fixing the product for as long as it is in use, and the law is now starting to enforce that promise.
