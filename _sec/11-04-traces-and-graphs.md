---
title: "Traces & graphs"
order: 4
level: inference-control
summary: "Search logs, film ratings, phone location traces and social graphs: sparse personal data is a fingerprint, and brokers sell it as 'anonymous'."
topics: ["de-anonymisation", "location data", "data brokers", "social graphs"]
takeaways:
  - "AOL search logs and the Netflix Prize data were identified from rare searches and a few ratings; the long tail is a fingerprint."
  - "Four place-and-hour points single out 95% of people in a phone network's data."
  - "An advertising ID is an identifier, not an anonymiser, because it lets anyone follow that phone."
  - "Likes, call graphs and relatives' DNA reveal traits and identity without any name in the data."
  - "Fifteen demographic attributes can re-identify 99.98% of Americans, so \"we removed the names\" is not a privacy argument."
---

## Third wave: preferences and search

By 2006 shopping, searching and recommending had moved online, and search engines made it easy to find a needle in a haystack. Two releases that year showed what that means for "anonymous" data.

| Release | What was removed | How people were found | Fallout |
|---|---|---|---|
| **AOL search logs**: 20 million queries by 657,000 users over three months, "for research" | names and IP addresses, replaced by a number per user | reporters read one number's searches (local businesses, a surname, health worries) and knocked on her door | FTC complaints; the CTO resigned; two staff fired |
| **Netflix Prize**: film ratings of about 500,000 subscribers, for a $1m algorithm contest | names | Narayanan and Shmatikov matched a few ratings and rough dates against public reviews on IMDb | a lawsuit; a second contest was cancelled in 2010 |

Two lessons:

- **Search history is your mind.** A clickstream shows what you think about, fear and plan.
- **The long tail is a fingerprint.** Ignore the hundred films everyone watches, and the rest of anyone's taste is almost unique. A few rare data points beat a hundred common ones.

Regulators in Europe and Canada answered by asking researchers for better **privacy enhancing technologies** (PETs). Researchers at Microsoft produced differential privacy, which, the book stresses, mostly explains more precisely *why* rich data cannot be anonymised for every possible question.

## Fourth wave: location

Smartphones made location data plentiful and precise. In 2013 de Montjoye and colleagues showed that four points of place and hour are enough to single out 95% of people in a phone network's data, even at cell-tower resolution. Today apps collect GPS fixes accurate to metres plus nearby Wi-Fi networks, which can place you inside a building. Location is now traded by a whole industry of brokers, sold to marketers, private investigators and bounty hunters.

You don't need a name in the data to find the person:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 176" role="img" aria-label="A location trace labelled only by an advertising ID shows where the phone spends its nights, which is home, and where it spends weekdays, which is the workplace. A home address plus an employer, looked up in public records, gives a named person.">
    <defs><marker id="traces-home-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 78L198 45" marker-end="url(#traces-home-head)" />
    <path class="edge" d="M151 98L198 131" marker-end="url(#traces-home-head)" />
    <path class="edge" d="M380 38L428 74" marker-end="url(#traces-home-head)" />
    <path class="edge" d="M380 138L428 102" marker-end="url(#traces-home-head)" />
    <path class="edge" d="M570 88H618" marker-end="url(#traces-home-head)" />
    <g class="node node--proc"><rect x="1" y="60" width="150" height="56" rx="8" /><text x="76" y="78">trace</text><text x="76" y="100">ad ID 3c9e</text></g>
    <g class="node node--muted"><rect x="200" y="10" width="180" height="56" rx="8" /><text x="290" y="28">nights here</text><text x="290" y="50">= home</text></g>
    <g class="node node--muted"><rect x="200" y="110" width="180" height="56" rx="8" /><text x="290" y="128">weekdays here</text><text x="290" y="150">= workplace</text></g>
    <g class="node node--proc"><rect x="430" y="60" width="140" height="56" rx="8" /><text x="500" y="78">address +</text><text x="500" y="100">employer</text></g>
    <g class="node node--call"><rect x="620" y="60" width="138" height="56" rx="8" /><text x="689" y="78">named</text><text x="689" y="100">person</text></g>
  </svg>
  <figcaption>Home and work together are close to unique, and both fall out of a few days of trace</figcaption>
</figure>

Location pins down far more than identity: when you leave home, which clinic, church, bar or protest you visit, who sleeps at your address.

| Case | What it showed |
|---|---|
| Strava's global heatmap (2018) | fitness-app tracks outlined military bases and patrol routes abroad |
| New York Times, 2019 | a broker's file on 12 million phones: reporters followed Pentagon staff, a president's bodyguards and rioters and police home, and saw a man move from Microsoft to Amazon |
| a Catholic newsletter, 2021 | bought app location data and identified a senior priest as a user of a gay dating app; he resigned |
| Victoria, Australia (data released 2018) | a billion "anonymised" public transport trips: one or two of your own journeys find your card, then your fellow travellers, then MPs whose trips matched their tweets; four trips, even rounded to the day, identified over a third of travellers |

Brokers say the data are anonymous because there is no name, only an **advertising ID**. But the ad ID is exactly what lets anyone target and follow that phone. Low resolution lets a casino advertise to you at a conference in Las Vegas; high resolution lets a foreign intelligence service find staff of a defence ministry who visit places they want to keep private, and follow them home.

Regulators began to act. In the US, the FTC sued the broker Kochava in 2022 for selling data that tracks people to clinics and places of worship, and in 2024 reached its first orders **banning the sale of sensitive location data**: X-Mode Social and InMarket in January, Mobilewalla and Gravy Analytics in December. A 2024 US executive order and the Justice Department rule that followed (in force from 2025) also restrict selling bulk sensitive data, precise location included, to a few "countries of concern".

## Fourth wave: social and genetic

Better inference matters as much as more data:

| Data | What it reveals |
|---|---|
| Facebook likes (Kosinski and colleagues, 2013) | with varying accuracy: sexual orientation, ethnicity, politics, religion, drinking, smoking, drug use, and with a few dozen likes your "Big Five" personality traits |
| phone call records | personality hints: extraverts call more; regular call timing hints at conscientiousness |
| an anonymised call or friend graph | its **shape**: graphs can be matched to a known social network even if they are not exact copies, re-identifying the nodes |
| your relatives' DNA | you: in 2018 investigators identified the "Golden State Killer" from DNA his distant cousins had uploaded to a genealogy site |
| a DNA testing service's relative-matching feature | in 2023 attackers logged into about 14,000 23andMe accounts with reused passwords and scraped ancestry details on about 6.9 million linked users |

The likes research led others to harvest Facebook data at scale for political campaigns: the **Cambridge Analytica** scandal (2018), which involved data on up to 87 million users and contributed to the FTC's $5 billion penalty against Facebook in 2019. The Surveillance section returns to it. Research cited in the book suggests behavioural targeting earns publishers only about 4% more than ads matched to page content, so it could perhaps be banned, but the platforms that capture most of the ad money would resist.

> **Note:** a 2019 study (Rocher, Hendrickx, de Montjoye) estimated that 15 demographic attributes are enough to re-identify 99.98% of Americans in any dataset. "We removed the names" is not a privacy argument.

More data and better models reached medicine too. A London hospital gave Google's DeepMind 1.6 million fully identifiable patient records to build a kidney-injury app, without consent; in 2017 the UK regulator ruled the hospital had broken the law, and in 2018 Google absorbed the unit. Google then faced criticism for obtaining records of tens of millions of US patients through a hospital partner.

Can anonymisation ever work? Yes, but only when you set out to answer **specific questions** with a measurable privacy loss. That is what [differential privacy]({{ site.baseurl }}{% link _sec/11-05-differential-privacy.md %}) provides.

> **Key idea:** a few rare data points (searches, ratings, places, friends, relatives) identify a person as surely as a name. Location and social data are the richest fingerprints, and an advertising ID is an identifier, not an anonymiser.
