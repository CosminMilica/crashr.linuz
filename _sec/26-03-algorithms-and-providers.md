---
title: "Processing & providers"
order: 3
level: surveillance
summary: "Matching bulk datasets and why data-mining for terrorists drowns in false positives, how the control point for interception moved from ISPs to cloud providers, and how the Five Eyes built a global system of systems with its attack-versus-defence dilemma."
topics: ["data mining", "base rate", "CSP", "equities issue"]
takeaways:
  - "Terrorists are a tiny fraction of any population, so even an accurate test drowns in false positives."
  - "Interception moved from ISPs to providers (Prism, CLOUD Act), which puts firms in conflict with other countries' laws."
  - "Scanning on the device is exceptional access by another route, and Apple dropped its plan after objections."
  - "An agency that attacks and defends faces the equities problem: EternalBlue leaked and caused NotPetya damage."
  - "Bandwidth grew from 11 to 704 Tbit/s, which pushes collection to providers and edge systems."
---

## Algorithmic processing

Call records are only one case of a wider habit: police matching **bulk datasets**. The earliest serious example is from Germany in the late 1970s, hunting for Baader-Meinhof safe houses. Investigators looked for rented flats with odd peaks in electricity use, where rent and bills were paid by bank transfer from many different places. The list had several hundred flats, and some of them were safe houses.

Today such tools ship with software for analysing traffic and managing big investigations. How far they are used depends on local rules: police access to pharmacy prescriptions caused rows in the UK, and US doctors worry about health data being subpoenaed from insurers. Utility bills are routinely searched for cannabis growers, and nothing stops police buying credit-reference data. A practical limit is the cost of understanding many proprietary data formats.

### The base-rate problem

Machine learning made data mining fashionable, but the maths is hostile. Terrorists are a tiny fraction of any population, so even a very accurate test drowns in false positives. A worked example (invented numbers):

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 214" role="img" aria-label="A screening example. Of 60 million people, 60 are real terrorists, which is 1 in a million. A test that catches 99 percent of terrorists and wrongly flags 1 percent of everyone else flags about 59 real terrorists and about 600,000 innocent people. So 10,000 of every 10,001 people flagged are innocent.">
    <defs><marker id="br-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M241 52H266" marker-end="url(#br-head)" />
    <path class="edge" d="M499 52H524" marker-end="url(#br-head)" />
    <path class="edge" d="M600 76L480 122" marker-end="url(#br-head)" />
    <path class="edge" d="M680 76L690 122" marker-end="url(#br-head)" />
    <g class="node node--muted"><rect x="1" y="30" width="240" height="44" rx="8" /><text x="121" y="52">60,000,000 people</text></g>
    <g class="node node--proc"><rect x="268" y="30" width="231" height="44" rx="8" /><text x="383" y="52">99% accurate test</text></g>
    <g class="node node--call"><rect x="526" y="30" width="233" height="44" rx="8" /><text x="642" y="52">flagged</text></g>
    <g class="node node--call"><rect x="330" y="124" width="250" height="44" rx="8" /><text x="455" y="146">600,000 innocent</text></g>
    <g class="node node--ok"><rect x="620" y="124" width="139" height="44" rx="8" /><text x="689" y="146">59 real</text></g>
    <text class="edge-label" x="121" y="100">1 in a million is a target</text>
    <text class="edge-label" x="383" y="100">1% false alarms</text>
    <text class="edge-label" x="380" y="204">10,000 innocent people flagged for each real one</text>
  </svg>
  <figcaption>The test is "99% accurate" and still useless: the rare class swamps it</figcaption>
</figure>

Combining sensors is hard, and if you're looking for a needle, building a bigger haystack doesn't help. Jeff Jonas, then chief scientist of a large data-mining effort, said that behaviour-based prediction of terrorist intent was so far from the needed accuracy that he saw it as little more than a machine for infringing civil liberties. The same base-rate logic applies to the biometric error rates in [Signatures & error rates]({{ site.baseurl }}{% link _sec/17-01-signatures-and-error-rates.md %}), and to hunting insiders and fraud.

### Since 2020

- **Courts and law have pushed back at some uses.** In February 2020 a Dutch court stopped SyRI, a government system that linked many databases to flag benefit fraud, because it lacked transparency and proportionality. The EU **AI Act** (2024, with the first bans applying from February 2025) prohibits, among other things, scraping faces from the internet or CCTV to build recognition databases, and predicting that a person will commit a crime based only on profiling. It allows real-time remote face identification in public places for police only in narrow, authorised cases.
- **The incentive is unchanged.** Cheap storage and model-based tools make bulk matching attractive, and the base-rate arithmetic still says most of what they flag is innocent.

## ISPs and CSPs

Tapping data at an **ISP** used to be simple: a rack of modems and a LAN to put a tap on. Now customers arrive over DSL or fibre, share addresses, and traffic is spread over switched networks with no obvious place for a tap. Many countries now require large ISPs to install equipment that copies packets of interest, or flow records, to a separate classified network. The FBI's DCSNet gave agents point-and-click access to traffic and content from cooperating phone companies. Things go wrong when police subpoena the wrong data, or give a wrong time stamp so the wrong subscriber is tied to an IP address.

Then the control point moved. A modern suspect checks email and chat at home, on a bus and in a café, using several networks. A tap at one ISP shows only that some service was used, and that traffic is encrypted. The sensible place to ask is the **communications service provider** (CSP): Google, Apple, Meta and so on.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 170" role="img" aria-label="The control point for interception moved over time. From the 1990s to the 2000s, taps at the telephone exchange and at the ISP. Once traffic was encrypted and bandwidth exploded, collection moved to service providers by court order, such as Prism and the UK Investigatory Powers Act. With end-to-end encryption it moves again, to the device itself, through hacking or by scanning the device.">
    <defs><marker id="cp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 40H221" marker-end="url(#cp-head)" />
    <path class="edge" d="M351 40H441" marker-end="url(#cp-head)" />
    <path class="edge" d="M571 40H661" marker-end="url(#cp-head)" />
    <g class="node node--muted"><rect x="1" y="14" width="130" height="52" rx="8" /><text x="66" y="40">exchange</text></g>
    <g class="node node--proc"><rect x="221" y="14" width="130" height="52" rx="8" /><text x="286" y="40">ISP</text></g>
    <g class="node node--proc"><rect x="441" y="14" width="130" height="52" rx="8" /><text x="506" y="40">cloud</text></g>
    <g class="node node--call"><rect x="661" y="14" width="98" height="52" rx="8" /><text x="710" y="40">phone</text></g>
    <text class="edge-label" x="176" y="28">DSL, wifi</text>
    <text class="edge-label" x="396" y="28">TLS, apps</text>
    <text class="edge-label" x="616" y="28">E2EE</text>
    <text class="edge-label" x="70" y="98">line warrant</text>
    <text class="edge-label" x="286" y="98">packet copies</text>
    <text class="edge-label" x="506" y="98">legal order to firm</text>
    <text class="edge-label" x="640" y="130">or malware, or scanning</text>
  </svg>
  <figcaption>Each time the traffic became harder to tap, access moved closer to the user</figcaption>
</figure>

The CSP route is why the NSA set up **Prism** (access to customer data at the big US providers) and why the UK's 2016 Investigatory Powers Act lets it order any firm to do whatever it practicably can to assist. More and more countries copy such laws, and they put providers in conflict with other countries' laws. The book quotes a senior Google lawyer: if an Indian family court orders you to hand over the Gmail of someone living in Canada, and to keep it secret for life, how do you employ people in India and still give believable privacy assurances to Canadians?

There is another source of friction: data-protection law in the EU requires due process before privacy is infringed, while US surveillance law lets agencies demand foreigners' data from US firms.

- **Schrems II (2020).** The EU Court of Justice struck down the EU-US "Privacy Shield" because of US surveillance law, and the EU and US agreed a new framework in 2023. The issue is revisited in the later part of this section.
- **CLOUD Act (2018).** US law that lets US authorities compel US providers to hand over data held abroad, and allows bilateral agreements that let foreign agencies ask US providers directly. The US-UK agreement took effect in 2022. The EU's e-evidence rules (adopted 2023) give EU authorities a similar power over providers offering services in the EU, with application from 2026.

Rich CSP data also lets sensitive facts be inferred (a handful of likes can show sexual orientation), and the same inference power was turned to political campaigning in the Cambridge Analytica scandal. How such inference should be limited for police, spies and health agencies is an open question; see [Traces & graphs]({{ site.baseurl }}{% link _sec/11-04-traces-and-graphs.md %}).

### Scanning at the device

Once access to the cloud is blocked by end-to-end encryption, one idea is to look *on the phone before encryption*. In August 2021 Apple announced a system to check photos on the device against a database of known child-abuse images before upload to iCloud. After a wave of objections from cryptographers and civil-liberty groups, it paused the plan in September 2021, and in December 2022 said it would not go ahead. Concerns: the database cannot be audited, the scanner can be pointed at other content, and a system built for one purpose attracts new demands. The EU "chat control" proposal and the UK Online Safety Act have the same shape; see [Signal]({{ site.baseurl }}{% link _sec/20-02-signal.md %}).

## The Five Eyes' system of systems

The Snowden material (see [The Five Eyes]({{ site.baseurl }}{% link _sec/02-02-five-eyes.md %})) did not come from nowhere. Earlier disclosures built the picture:

| Year | Source | What it showed |
|---|---|---|
| to 1939 | David Kahn's *The Codebreakers* | history of codebreaking |
| 1972 | Perry Fellwock, a former NSA analyst | the scale of NSA collection, from Vietnam to the Soviet space programme |
| 1974 | Frederick Winterbotham, a wartime codebreaker | the Allied breaking of German and Japanese ciphers |
| 1975 | the Church Committee | abuses such as monitoring US citizens; it led to FISA |
| 1999 | a report to the European Parliament | economic espionage; collection at cable landing sites, satellites and embassies |
| 2013 | Snowden | collection at scale, covered in the previous section |

The **system of systems** (satellites, cable taps, embassy posts, allied agencies, hacking) is what only the Five Eyes built. There are network effects in intelligence as in business: countries that once bought Soviet planes now tend to share intelligence with the US, because its network is bigger. The Snowden files show sharing with more than 60 countries. Other states, the book adds, spy as well, and often more aggressively on commercial targets; their moralising rings hollow.

The book's balanced view: signals intelligence agencies are, like armies, necessary but dangerous; a good servant and an intolerable master. The issue is accountability. Its record of value is mixed: some terrorism arrests, but electronic warfare against insurgents in Iraq was less productive, and human intelligence was starved. In the UK it took European courts to force the government to admit the scale of surveillance and to legislate controls.

### The equities issue

Agencies like the NSA have two jobs: attack other people's systems and defend their own country's. Imagine you run it and your engineers find a new Windows zero-day. If you tell Microsoft, you protect hundreds of millions of Americans. If you keep it, you can attack a much bigger foreign population. Stated like that, the answer for an attacker is obvious. A review group set up after Snowden recommended that vulnerabilities almost always be reported to vendors; the government's answer was a case-by-case process, the **Vulnerabilities Equities Process**, whose rules have been published.

The costs fall on everyone else. In 2017 a group calling itself the Shadow Brokers published stolen NSA tools, among them the **EternalBlue** exploit. It was soon used by criminals and states: in the NotPetya worm of 2017 (blamed on Russia) it caused billions of dollars of collateral damage. (The book dates this to 2016; it was 2017.) Heartbleed, the 2014 OpenSSL bug, was reported to have been used by the NSA before it was fixed, which the agency denied. France and Germany keep attack and defence in separate agencies. See also the incentive argument in [Moats & guards]({{ site.baseurl }}{% link _sec/08-07-moats-and-guards.md %}).

### Scale

Cross-border bandwidth grew from about 11 Tbit/s in 2007, when Snowden's systems were being built, to about 704 Tbit/s in 2017. This firehose pushes agencies to collect from CSPs and edge systems rather than from backbones, because collection can be aimed better there. The result is a pressure on providers that looks much like the pressure on cryptographic keys in the 1990s: the subject of the next module.

> **Key idea:** bulk data mining of rare events produces mostly false alarms, so collection grows but precision does not. And because encryption and bandwidth push interception towards providers and devices, the political fight moves with it: to what governments may demand from companies, and what agencies may keep secret instead of fixing.
