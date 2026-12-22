---
title: "Wiretap history"
order: 1
level: surveillance
summary: "Why governments and companies watch us, and how wiretapping law grew from telegraph monopolies through Olmstead, Katz, FISA and CALEA to bulk collection, with the unofficial taps that law never covered."
topics: ["wiretapping", "FISA", "CALEA", "bulk collection"]
takeaways:
  - "Control and tapping land wherever the single choke point is: post office, telegraph, exchange, then ISP and cloud."
  - "US law moved from Olmstead (a tap is no search) to Katz (people, not places) to Title III, FISA, CALEA and the Patriot Act."
  - "CALEA made carriers build networks that police can tap, and automation made each extra query nearly free."
  - "Court statistics miss many taps: cosy carriers, allied arbitrage, one-party consent and employers."
  - "Section 215 lapsed in 2020 but section 702 survives with expiry dates, so the fight returns at each renewal."
---

## Why a whole section on this

Governments want many things online at once: to catch criminals and terrorists, to know what rivals plan, to stop harmful content and to protect rights. These goals clash with each other and with a global network. This section covers surveillance, then (later in this section) terrorism, censorship, forensics and privacy law.

The book's starting point: the 2010s were a boom time for surveillance. 9/11 gave the motive and weakened the opposition, moving business online built the tools, and an advertising market for personal data paid for them. Companies watch our clicks and locations to target ads; states then use warrants, or simply purchases, to get the same data. Where a firm refuses (as Google did in China), the state may ban it or go after the user's own phone.

Two warnings from the book are worth keeping:

- **Technical arguments are used to scare lawmakers.** After 9/11 the UK asked to hold terror suspects for 90 days instead of 28, saying decryption would take time. The book's view is that the real bottleneck was forensic staffing. If you understand the technology, you have a duty to check such claims.
- **Terrorism took the resources.** About half of all crime is now online, yet most of the effort went to one rare crime.

## From post office to telegraph

Rulers have always controlled communications.

| Era | Control |
|---|---|
| classical and medieval | couriers checked at customs posts; kings ran or sold a **postal monopoly** |
| early modern | **Black Chambers**: state offices that opened letters and broke codes |
| telegraph | in most of Europe the telegraph was part of the post office; Britain nationalised it in 1869; the International Telegraph Union (1865) standardised the mess of national rules |
| US telegraph | Western Union, a private near-monopoly; soldiers on both sides tapped each other's lines in the Civil War, and New York police began wiretapping in 1895 |

The pattern: whoever runs the **single choke point** (post office, telegraph, phone exchange, later ISP and cloud) is where control and tapping land.

## US wiretap law, step by step

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 232" role="img" aria-label="Timeline of US surveillance law in two rows. Top row: 1928 Olmstead, wiretap is not a search; 1967 Katz, the amendment protects people; 1968 Title III, warrants for criminal taps; 1978 FISA, a court for national security taps. Bottom row: 1994 CALEA, networks must be tappable; 2001 Patriot Act and 2005 warrantless programme; 2008 FISA amendments, section 702; 2013 Snowden; 2015 Freedom Act and later 2024 reauthorisation of section 702.">
    <defs><marker id="wt-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M178 38H196" marker-end="url(#wt-head)" />
    <path class="edge" d="M378 38H396" marker-end="url(#wt-head)" />
    <path class="edge" d="M578 38H596" marker-end="url(#wt-head)" />
    <path class="edge" d="M178 158H196" marker-end="url(#wt-head)" />
    <path class="edge" d="M378 158H396" marker-end="url(#wt-head)" />
    <path class="edge" d="M578 158H596" marker-end="url(#wt-head)" />
    <g class="node node--muted"><rect x="1" y="8" width="176" height="60" rx="8" /><text x="89" y="28">1928 Olmstead</text><text x="89" y="50">no tap = no search</text></g>
    <g class="node node--proc"><rect x="201" y="8" width="176" height="60" rx="8" /><text x="289" y="28">1967 Katz</text><text x="289" y="50">people, not places</text></g>
    <g class="node node--proc"><rect x="401" y="8" width="176" height="60" rx="8" /><text x="489" y="28">1968 Title III</text><text x="489" y="50">warrant to tap</text></g>
    <g class="node node--proc"><rect x="601" y="8" width="158" height="60" rx="8" /><text x="680" y="28">1978 FISA</text><text x="680" y="50">spy court</text></g>
    <g class="node node--call"><rect x="1" y="128" width="176" height="60" rx="8" /><text x="89" y="148">1994 CALEA</text><text x="89" y="170">tappable nets</text></g>
    <g class="node node--call"><rect x="201" y="128" width="176" height="60" rx="8" /><text x="289" y="148">2001 Patriot</text><text x="289" y="170">+ secret taps</text></g>
    <g class="node node--call"><rect x="401" y="128" width="176" height="60" rx="8" /><text x="489" y="148">2008 FAA</text><text x="489" y="170">section 702</text></g>
    <g class="node node--ok"><rect x="601" y="128" width="158" height="60" rx="8" /><text x="680" y="148">2013 Snowden</text><text x="680" y="170">then 2015 Act</text></g>
    <text class="edge-label" x="380" y="218">top row: courts and warrants; bottom row: bulk access grows</text>
  </svg>
  <figcaption>US surveillance law, read left to right and top row first</figcaption>
</figure>

- **Olmstead v United States (1928):** the Supreme Court ruled that tapping a phone line outside the house was not a search, because nothing physical was entered. Justice Brandeis dissented.
- **Katz v United States (1967):** reversed it. The Fourth Amendment protects *people*, not places, so a tap needs a warrant.
- **Title III (1968):** Congress legalised federal wiretaps with court orders, after testimony on organised crime.
- **FISA (1978):** after the Nixon abuses and the Church Committee hearings, a special court (the FISC) was set up to approve taps for foreign intelligence.
- **ECPA (1986):** relaxed some Title III rules and covered stored communications.
- **CALEA (1994):** as mobile phones and call forwarding made tapping harder, the law required carriers to build networks that police can tap in ways the FBI approves. It cost over $500 million and was later extended to broadband and VoIP (2007).
- **Patriot Act (2001)**, 43 days after 9/11: easier access to stored records, "sneak and peek" searches, National Security Letters for financial, email and phone records.
- **Secret programmes (2005-07):** the press revealed warrantless taps of US residents ordered in 2002, bulk collection of call records from the big carriers, and taps at an AT&T peering centre. Qwest had refused to hand over data without a court order. In 2008 Congress gave retroactive immunity to the cooperating carriers and let the NSA tap calls with one party believed to be abroad without an individual warrant: the origin of **section 702**.

> **Note:** the book gives wiretap counts: about 1,350 orders in 1999 and 3,800 in 2017, 94% of them aimed at mobile devices, plus further FISC orders. Courts see far fewer requests than the surveillance that actually happens, because most collection is of data about calls (next module), not of the calls.

## The taps the statistics miss

Even before 9/11, analysts believed unauthorised taps were as common as authorised ones.

| Route | How it works |
|---|---|
| **Cosy carriers** | a carrier must help with a warrant, but in many countries may also help without one |
| **Intelligence arbitrage** | the NSA asks an ally to tap its own citizens and returns the favour. Snowden showed this was real: GCHQ tapped the links between Google's data centres for the NSA (see [The Five Eyes]({{ site.baseurl }}{% link _sec/02-02-five-eyes.md %})) |
| **One-party consent** | in some places a tap is free if one party consents, so calls from a payphone are fair game (the owner is the "subscriber") |
| **Employers** | a company taps its staff to detect fraud, then hands the output to police. In the UK, a clandestine scheme blacklisted construction workers who had joined unions |
| **Subpoenas for stored mail** | many countries get stored email with a subpoena instead of a warrant; a US court stopped this in 2007. Private buyers such as bail agents were still able to buy phone location histories from brokers |

## Who taps how much

Democracies use wiretaps far less than authoritarian states, but they differ widely. In the US about half the states use them. The Netherlands runs up to about a thousand at once, with a tenth of America's population, and Italy is the democratic leader because of organised crime. In the UK a domestic tap needs a ministerial warrant and cannot be evidence in court, so police use room bugs and malware on the suspect's phone instead. The book names China as the surveillance leader, with cameras, face recognition and checkpoints in minority regions.

**Automation changes the costs.** Before CALEA US police spent about $52 million a year on wiretaps. Once the capital cost is paid, an extra query costs almost nothing. In the UK, finding which phones were at three crime scenes used to cost thousands of pounds in cell-site dumps. After laws and hundreds of millions of pounds, it is a database query. As the book puts it, this changes the nature of police and intelligence work.

The shift to apps (Skype, Facebook, Signal) made taps harder again, so policy followed: build more capital capacity, and then ask for access at the endpoints.

## Since 2020

- **Section 215 ended; section 702 lived.** The bulk call-records clause of the Patriot Act, which the book says was reinstated, lapsed in March 2020 and was not renewed. Section 702 of FISA (targeting people abroad using US providers, the legal basis of Prism) was reauthorised in April 2024 by the **Reforming Intelligence and Securing America Act (RISAA)** for two years, to April 2026, after a fight over searches of its data for information about US persons. The law also widened which businesses can be ordered to assist. Like every renewal before it, it came with an expiry date, so the fight returns at each deadline.
- **UK.** The Investigatory Powers (Amendment) Act 2024 changed the 2016 law: among other things it lets the government require providers to tell it in advance about product changes that could affect its ability to assist. The 2016 power to issue **technical capability notices**, which can require a firm to keep a way to give access, is the one behind the Apple case in [Disk encryption]({{ site.baseurl }}{% link _sec/20-01-disk-encryption.md %}).
- **Courts in Europe.** In May 2021 the European Court of Human Rights ruled in *Big Brother Watch v UK* that the UK's bulk interception regime lacked safeguards, such as independent authorisation. EU data retention is covered in the next module.
- **The target moved to the telcos.** Lawful-intercept systems themselves were broken into in 2024 (Salt Typhoon): see [Signalling & switches]({{ site.baseurl }}{% link _sec/22-02-signalling-and-switches.md %}).

> **Key idea:** surveillance law follows the choke points. Each new medium (letter, telegraph, phone, ISP, cloud) was first tapped, then regulated, then built to be tappable; and once collection is automated, the limit is no longer cost but only law, oversight and the security of the tapping system itself.
