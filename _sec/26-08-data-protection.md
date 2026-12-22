---
title: "Data protection"
order: 8
level: surveillance
summary: "Why Europe and the US took different roads on privacy law: GDPR, the transatlantic transfer saga from Safe Harbour to the Data Privacy Framework, US state laws, China and India, plus freedom of information and where it collides with privacy."
topics: ["GDPR", "Schrems", "CCPA", "freedom of information"]
takeaways:
  - "A concentrated interest (firms using data) usually beats a diffuse one (each person), so regulators get neutered or captured."
  - "GDPR makes firms document every use and its legal basis in advance, with fines up to 4% of global turnover."
  - "Transatlantic transfers keep failing in court (Schrems I and II) because surveillance law, not contracts, sets real protection."
  - "The US has sector laws and state laws, not one general privacy law."
  - "Freedom of information pulls the other way and collides with privacy over old convictions and public registers."
---

For why people trade privacy away and why firms swing between complacency and panic, see [Privacy and organisations]({{ site.baseurl }}{% link _sec/08-08-privacy-and-organisations.md %}); for the limits of anonymisation see [The anonymity gap]({{ site.baseurl }}{% link _sec/11-06-anonymity-gap.md %}). This module is about the law.

## Two roads

The book's opening point is a piece of political economy: a **concentrated interest** (firms that want to use personal data) usually beats a **diffuse interest** (each person who wants control of theirs). Regulators get set up, then neutered or captured. Europe, for historical reasons including living memory of the Gestapo and the communist secret police, regulates more than the US.

The gap showed in May 2014. A US presidential advisory report argued that sensors would be everywhere, so controls should fall on *how data is used*, not on collection. Less than two weeks later the EU Court of Justice ruled, in the Google Spain case, that a man could have outdated results about his repossessed house removed from search results for his name: the so-called "right to be forgotten", later written into GDPR. Google's later fight over global delisting ended in 2019, when the court said that removal need only apply in the EU.

## European data protection

| Year | Step |
|---|---|
| 1969 | the German state of Hesse passes the first data protection law |
| 1980 to 1985 | OECD guidelines, then the Council of Europe's Convention 108 (agreed 1981, in force 1985) |
| 1995 | EU Data Protection Directive: higher minimum standards, stricter rules on sensitive data, and a ban on exporting data to places without comparable protection |
| 2016 to 2018 | **GDPR** passed in 2016, applicable from May 2018 as a regulation, so it is directly law in every member state |

The common design is a technology-neutral law, a **regulator**, and a set of rights for the **data subject**: to see their data, correct it, understand how it is processed and, in many cases, stop it being passed on. GDPR's main effect on ordinary firms is that they must document every use of personal data and the **legal basis** for each, in advance; consent must be real, not coerced or presumed. Fines can reach 4% of global turnover (or €20m, whichever is higher).

The book's grievance is enforcement. Earlier, the UK did as little as it could, and Ireland, home of many US firms' European headquarters, funded its regulator thinly. Countries such as France and Germany pushed for a regulation so that one weak regulator could not set the standard. Even so, the book notes that lobbyists inserted carve-outs, for instance for "research", and that real-time ad bidding, which broadcasts sensitive data to hundreds of firms, appears to be contrary to GDPR.

*Updates since the book:*

- **Big fines on cross-border cases.** In May 2023 the Irish regulator, after a binding decision by the European regulators' board, fined Meta €1.2 billion for sending EU users' data to the US, the largest GDPR fine to date at that time.
- **Brexit.** The UK kept GDPR as "UK GDPR", with the EU recognising its law as adequate for transfers.
- **Everyone else copied it.** Well over a hundred countries now have a data protection law. Brazil's LGPD took effect in 2020; China's **PIPL** (2021) adds consent rules, strict controls on sending data abroad and extraterritorial reach, while leaving the state's own access largely untouched; India's **Digital Personal Data Protection Act** (2023) set consent-based rules for firms and wide exemptions for government, with its rules notified in 2025 and obligations phasing in.

## The transatlantic transfer saga

GDPR and its predecessor forbid sending personal data to countries without comparable protection. The US has no such general law, and its intelligence agencies can collect foreigners' data held by US firms. The result is a repeated cycle:

<figure class="flow" style="--w: 730px">
  <svg viewBox="0 0 730 210" role="img" aria-label="The EU-US data transfer arrangements and their fates. Safe Harbour from 2000 was struck down by the EU Court of Justice in 2015 in Schrems I. Privacy Shield from 2016 was struck down in 2020 in Schrems II. The Data Privacy Framework from 2023 was challenged; in 2025 the EU General Court dismissed the challenge and an appeal followed.">
    <defs><marker id="dp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 36H283" marker-end="url(#dp-head)" />
    <path class="edge" d="M445 36H567" marker-end="url(#dp-head)" />
    <path class="edge" d="M610 70V128" marker-end="url(#dp-head)" />
    <text class="edge-label" x="222" y="16">struck down</text>
    <text class="edge-label" x="222" y="62">Schrems I</text>
    <text class="edge-label" x="506" y="16">struck down</text>
    <text class="edge-label" x="506" y="62">Schrems II</text>
    <text class="edge-label" x="682" y="104">challenged</text>
    <g class="node node--muted"><rect x="1" y="6" width="160" height="60" rx="8" /><text x="81" y="26">Safe Harbour</text><text x="81" y="48">2000 to 2015</text></g>
    <g class="node node--muted"><rect x="285" y="6" width="160" height="60" rx="8" /><text x="365" y="26">Privacy Shield</text><text x="365" y="48">2016 to 2020</text></g>
    <g class="node node--proc"><rect x="569" y="6" width="160" height="60" rx="8" /><text x="649" y="26">Data Privacy</text><text x="649" y="48">Framework 2023</text></g>
    <g class="node node--call"><rect x="549" y="130" width="180" height="60" rx="8" /><text x="639" y="150">General Court</text><text x="639" y="172">2025: upheld</text></g>
    <g class="node node--ok"><rect x="1" y="130" width="440" height="60" rx="8" /><text x="221" y="150">meanwhile: standard contractual clauses</text><text x="221" y="172">allowed, with a case-by-case transfer check</text></g>
  </svg>
  <figcaption>Each deal fell to the same objection: US surveillance law gives EU residents no effective remedy</figcaption>
</figure>

- **Schrems I (2015).** After the Snowden disclosures an Austrian lawyer, Max Schrems, argued that Facebook Ireland should not pass his data to the US, where the NSA could reach it. The EU court struck down Safe Harbour.
- **Schrems II (2020).** The replacement, Privacy Shield, added an ombudsperson but fell to the same objection. The court kept **standard contractual clauses** (contracts between exporter and importer) but said exporters must check that the destination really gives equivalent protection. The book notes that contracts cannot cure surveillance law.
- **Data Privacy Framework (2023).** The US answered with an executive order in 2022 that limits signals intelligence to what is necessary and proportionate and creates a Data Protection Review Court. The Commission adopted a new adequacy decision in July 2023. The General Court dismissed a challenge to it in September 2025, and the challenger appealed. The framework's durability depends partly on US executive orders that a future president could change.
- **Localisation.** Some firms assume that EU data will have to stay in the EU, under EU control. Cloud providers now sell EU-only "sovereign" options.

> **Note:** a transfer mechanism is only as strong as the surveillance law behind the recipient. That is why the earlier parts of this section on bulk collection and the Five Eyes decide how data may flow.

## Privacy law in the US

The US has **sector laws**, not a general one: roughly, communications and federal records are regulated while business data are not. The book's examples are the Fair Credit Reporting Act (1970), the Video Privacy Protection Act (passed after a newspaper published a judge's video rentals), the Drivers' Privacy Protection Act and HIPAA (see [Medical privacy]({{ site.baseurl }}{% link _sec/10-04-medical-privacy.md %})). Other drivers:

- **Breach disclosure laws**, in force in most states, force firms to tell victims. The book argues they work through cost: letters, reissued cards, lawsuits, lost customers, and in the worst cases the sacking of executives, as at Target in 2014.
- **The FTC** treats breaking a privacy policy as deceptive advertising. After the Cambridge Analytica scandal (data of about 87 million Facebook users harvested for political ads), it fined Facebook $5 billion in 2019.
- **California** passed the CCPA in 2018, giving rights to access, deletion and opting out of the sale of data. The book calls it a deal that tech firms negotiated to avoid a tougher ballot initiative. The European "right to be forgotten" does not fit the First Amendment.

*Updates since the book:* California voters passed a stronger law, the CPRA, in 2020. Other states followed with their own comprehensive laws, so that by 2025 roughly twenty had one, differing in details such as thresholds and opt-out rules. A federal bill reached Congress in 2022 but stalled, and no comprehensive federal law has passed. The result is a fragmented map that firms must comply with state by state, which was the book's question: copied widely, or watered down.

## Freedom of information

The other direction of flow: information tends to move from the weak to the powerful, so many countries let citizens demand state records. The US Freedom of Information Act was strengthened after Watergate (1974); the UK passed its Act in 2000, in force from 2005. Some places go further: Iceland and some Swiss cantons publish tax returns, and the book says it cuts evasion. The most radical proposal is **David Brin's "transparent society"**: surveillance cameras will exist, so the choice is whether only the authorities or everyone can see through them.

Transparency collides with privacy at several points:

| Case | The tension |
|---|---|
| **Old convictions** | many European countries expunge convictions after a time ("clean slate" laws, followed by several US states from 2019), but search engines remember; the Google Spain ruling lets a person have an expired conviction delisted, while the newspaper archive stays |
| **Offender registers** | public registers expose the guilty and, as the book says, led in the UK to riots and at least one innocent person being attacked |
| **Crime statistics** | residents resent being stigmatised, and fine-grained data can identify victims (see [Differential privacy]({{ site.baseurl }}{% link _sec/11-05-differential-privacy.md %})) |

> **Key idea:** privacy law is a fight between concentrated and diffuse interests, with Europe regulating and the US leaving most of it to sector laws and states. Data transfers across the Atlantic keep failing in court because surveillance law, not contracts, sets the real protection, while freedom of information pulls the other way and has to be balanced case by case.
