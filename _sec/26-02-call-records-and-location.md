---
title: "Metadata & location"
order: 2
level: surveillance
summary: "Call data records and traffic data matter more to police than content: contact chaining, the numbers, the legal gap between content and metadata, EU data retention, and how search terms and location trails reach investigators."
topics: ["call data records", "contact chaining", "data retention", "location data"]
takeaways:
  - "Metadata is collected on far more people than content because it is cheaper, searchable and needs no warrant."
  - "Contact chaining snowballs from one person through their contacts; one NSA call-record programme cost $100m for two leads."
  - "The EU court struck down blanket data retention in 2014 and has kept narrowing it since."
  - "Search terms sit inside URLs, so the line between metadata and content blurs online."
  - "A warrant limits what the state may demand but not what it may buy; not collecting the data works better than access rules."
---

## Metadata beats content

Most communications intelligence has come from **call data records** (CDRs: who called whom, when, for how long, from which cell) and other metadata, not from wiretaps. It is cheaper to collect, easier to store and search, and it doesn't need anyone to listen.

This is old. Rulers watched who wrote to whom even when they didn't open the letters. Postage stamps (1840) made anonymous letters easy, and some governments then demanded a return address on the back. The telegraph went the other way: messages were logged by sender, receiver and length, and the totals turned out to be a good indicator of economic activity. In the First World War the volume of enemy radio traffic told commanders what was going on even when they couldn't read it.

| | Content | Traffic data (metadata) |
|---|---|---|
| what | the words, the audio | numbers, addresses, times, sizes, cells |
| legal bar (typical) | warrant | lower: a subpoena, or an officer's certification |
| analysis | read or listen, costly | automated, scales to everyone |

The book's estimate for the 1990s: traffic data were collected on about a hundred times as many people as were wiretapped. In the US, an officer can get pen-register and trap-and-trace data (numbers dialled, numbers calling) by certifying that it is relevant to an ongoing investigation, for any crime. The subscriber is not told, and there is no court supervision afterwards.

## Contact chaining

Suppose someone blows themselves up. Analysts then run a **snowball search**: take everyone the dead person communicated with, then everyone those people contacted, sometimes to a third hop. Compare the result with watch lists, and look at the few who match.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 150" role="img" aria-label="Contact chaining as a funnel. One seed phone leads to dozens of direct contacts, then to tens of thousands of second-hop contacts. These are compared against suspect lists, leaving about six people for an analyst to look at, while the software has examined the call records of tens of thousands of innocent people.">
    <defs><marker id="cc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 42H152" marker-end="url(#cc-head)" />
    <path class="edge" d="M283 42H314" marker-end="url(#cc-head)" />
    <path class="edge" d="M445 42H476" marker-end="url(#cc-head)" />
    <path class="edge" d="M607 42H638" marker-end="url(#cc-head)" />
    <g class="node node--call"><rect x="1" y="20" width="120" height="44" rx="8" /><text x="61" y="42">seed</text></g>
    <g class="node node--proc"><rect x="154" y="20" width="129" height="44" rx="8" /><text x="218" y="42">hop 1</text></g>
    <g class="node node--proc"><rect x="316" y="20" width="129" height="44" rx="8" /><text x="380" y="42">hop 2</text></g>
    <g class="node node--muted"><rect x="478" y="20" width="129" height="44" rx="8" /><text x="542" y="42">watch lists</text></g>
    <g class="node node--ok"><rect x="640" y="20" width="116" height="44" rx="8" /><text x="698" y="42">analyst</text></g>
    <text class="edge-label" x="61" y="92">1 phone</text>
    <text class="edge-label" x="218" y="92">dozens</text>
    <text class="edge-label" x="380" y="92">tens of thousands</text>
    <text class="edge-label" x="542" y="92">millions of names</text>
    <text class="edge-label" x="699" y="92">about 6 people</text>
    <text class="edge-label" x="380" y="130">software looks at everyone in the chain; a person looks at almost none</text>
  </svg>
  <figcaption>A two-hop search can examine tens of thousands of innocent people to find a handful of leads</figcaption>
</figure>

Two details matter. The US intelligence community has counted a communication as "intercepted" only when a human looks at it, so analysis by software doesn't count (UK law counts both). And in the 2017 transparency report the book cites, over 534 million call records were examined automatically in one year, up from 151 million the year before.

## What bulk collection delivered

- **2006:** the press reported that the NSA held call records from the three biggest US carriers, and that it wanted a database of every call made inside the country.
- **2013:** Snowden documents described a metadata heat-map tool that logged billions of records a month from hundreds of sources.
- **The payoff:** a declassified review found that the programme collecting US call records cost over $100 million and produced two leads and one significant investigation. The agency later said it did not want it.
- **Update:** the legal basis (section 215) lapsed in March 2020 and has not been renewed, as the [previous module]({{ site.baseurl }}{% link _sec/26-01-wiretap-history.md %}) says; the book is out of date on this. It also notes that on 4G networks the plain CDR no longer reliably names both parties, and that the action has moved from phone networks to messaging platforms. Platform logs are where the metadata now lives (see [Processing & providers]({{ site.baseurl }}{% link _sec/26-03-algorithms-and-providers.md %})).

## Data retention in the EU

The EU's 2006 **Data Retention Directive** forced member states to keep, for 6 to 24 months, the metadata of every call, text and email (including IP addresses and timing) so law enforcement could get it. In 2014 the Court of Justice of the EU struck it down in *Digital Rights Ireland*: blanket collection violates the Charter of Fundamental Rights.

What followed shows law and practice failing to meet:

| Step | What happened |
|---|---|
| UK reaction | the 2014 DRIP Act asserted the practice was lawful, with a two-year sunset; the Investigatory Powers Act 2016 then gave broad powers over any company in its jurisdiction |
| 2016 | the CJEU (*Tele2/Watson*): general and indiscriminate retention is not allowed |
| 2020 | the CJEU (*La Quadrature du Net*, *Privacy International*): general retention only for a serious and genuine national-security threat, limited in time and open to court review; targeted retention and quick freezing of data are allowed for serious crime |
| 2022 | the CJEU (*SpaceNet*): Germany's blanket retention law did not meet the test |

*Update:* in the EU, general retention of traffic data to fight crime in general is therefore not allowed on the court's reading, but states keep looking for narrower routes: targeted retention, retention of IP addresses for serious crime, freezing orders. The book also tells how the UK government wanted a central "communications database", dropped the idea in a political scandal, and was shown by Snowden in 2013 to have built it anyway.

## Search terms: where metadata ends

Online, content and metadata blur. A URL like `https://www.example.com/search?q=cannabis+cultivation` carries the search terms inside what looks like an address. The UK's 2000 surveillance law answered with the **"Big Browser" amendment**: traffic data is only what identifies the communicating machine, so for a URL everything up to the first slash. The rest is content and needs a stronger warrant.

In 2006 the US Department of Justice subpoenaed two months of search queries from several search engines, to defend a child-protection law. AOL, Microsoft and Yahoo complied quietly. Google resisted, and a judge gave the Department only a random sample of 50,000 addresses and no queries. (The AOL release that same year, in [Traces & graphs]({{ site.baseurl }}{% link _sec/11-04-traces-and-graphs.md %}), showed how identifying such logs are.)

## Location data

Location is the most revealing metadata of all, and jurisdictions treat it differently. In Britain all phone-location data counts as traffic data and officials get it easily. In the US a court said in 2000 that the cell a phone is in was enough for a warrant, since demanding triangulation would intrude more.

- **Sold by carriers.** In 2019 it came out that AT&T and Sprint had sold customers' cell-site and even GPS location to data brokers, and bounty hunters bought it. See [Rogue telcos]({{ site.baseurl }}{% link _sec/22-04-rogue-telcos.md %}) for the later fines.
- **Sold by apps.** A beer-rating app recorded time-stamped places for millions of users, and journalists used it to follow military and intelligence staff around the world.
- **Pandemic tracing.** Governments used location data to find contacts. Apple and Google built an exposure-notification system (2020) that matches random identifiers on the phones instead of sending locations to a server: a good design when the need is real.

### Since 2020

| Development | What it shows |
|---|---|
| ***Carpenter v United States*** (2018) | the US Supreme Court held that getting a week or more of historical cell-site records is a search that needs a warrant, not just a subpoena |
| **Geofence warrants** | police ask a firm for every device inside a shape on the map during a time window. Google was the main source. It announced in December 2023 that Location History would be kept on the user's device instead of its servers, and rolled that out through 2024, so it can no longer answer such warrants from that data. In 2024 a US appeals court (the Fifth Circuit) held geofence warrants unconstitutional, while other courts have allowed them: the law is unsettled |
| **Buying instead of asking** | agencies can purchase location data from brokers instead of getting a warrant. A report by the US Director of National Intelligence, released in 2023, acknowledged that intelligence agencies buy "commercially available information". A bill to close the gap (the Fourth Amendment Is Not For Sale Act) passed the House in 2024 but not the Senate |
| **Regulators** | in 2024 the US FTC took action against some location brokers for selling sensitive locations such as clinics and places of worship |

> **Note:** a warrant limits what the state may *demand*. A purchase isn't a demand, so data that would be illegal to compel can be legal to buy. Not collecting the data at all works better than rules about who may see it.

> **Key idea:** metadata is cheap to collect, easy to analyse and legally less protected, yet it maps your contacts, habits and movements. The privacy fight is therefore over metadata, retention periods and purchased data at least as much as over the content of calls.
