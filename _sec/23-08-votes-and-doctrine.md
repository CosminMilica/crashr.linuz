---
title: "Votes & doctrine"
order: 8
level: info-warfare
summary: "Influence operations borrow e-war's jamming, chaff and decoys; elections can be attacked before, during and after the vote; and the doctrine and law of cyber conflict, from the Tallinn Manual to 'defend forward'."
topics: ["influence operations", "election security", "deepfakes", "Tallinn Manual"]
takeaways:
  - "Influence operations reuse the electronic warfare playbook on minds: jamming is junk floods, chaff is many contradictory stories."
  - "An election can be beaten before the vote, at the count, or after it by destroying confidence in the result."
  - "The loser is an election's real customer, so a side that will not accept defeat needs only a pretext."
  - "Deepfakes timed to leave no time to rebut work, and the liar's dividend lets real recordings be dismissed as fake."
  - "Doctrine moved on: attribution is usually possible, and cyber weapons are one part of hybrid warfare, not a bloodless alternative."
---

## From infrastructure to politics

Between about 2011 and 2016 the focus of information operations moved from infrastructure to politics. The Arab Spring showed that social media could fuel uprisings; the regimes that survived bought Western and Israeli surveillance tools and hired former intelligence staff to track their critics at home and abroad (see [Others & attribution]({{ site.baseurl }}{% link _sec/02-04-others-and-attribution.md %})).

Russia's approach came out of its own politics. The book traces a long history of managed elections there, then the 2014 seizure of Crimea with **hybrid warfare**: soldiers without insignia, cyber attacks, propaganda, and a hack of Ukraine's election commission to announce a false winner (see [China and Russia]({{ site.baseurl }}{% link _sec/02-03-china-and-russia.md %})). In 2016 came interference in the US presidential election, which US investigations later documented: a troll farm running fake American social media accounts, and military intelligence hacking and leaking Democratic Party emails. The book argues the overall aim since the post-2014 sanctions has been to weaken the US and the EU by any available means, including support for populist movements across Europe.

## E-war tactics, aimed at minds

The book's most useful observation is that influence operations reuse the playbook of electronic warfare, with people as the receivers:

| Electronic warfare | Influence operation | Example |
|---|---|---|
| **jamming** | flood the audience with junk so trusted sources are drowned out, then call the reliable media "fake news" | if you can't stop people reading a good newspaper, make sure they don't believe it |
| **chaff** | many contradictory stories at once, so no single version can be pinned down | after flight MH17 was shot down over Ukraine in 2014, Russia pushed many rival theories in parallel |
| **decoys** | give the press something louder to chase | a politician's provocation that buries a damaging story |
| **IFF deception** | wear the opponent's colours: adopt their most popular theme as your own ("triangulation") | a party campaigning hardest on its rival's signature issue |
| **anti-radiation missile** | go after the source: block the opponent's site, cut off their funding | an opposition outlet blocked or its donors frozen |
| **mirror accusation** | accuse opponents of exactly what you are doing | the corrupt calling rivals corrupt |

The receivers are human, so the attacks exploit known biases and social instincts (see [Mental shortcuts]({{ site.baseurl }}{% link _sec/03-04-mental-shortcuts.md %})).

## An election is more than the count

Many people equate election security with a secret, verifiable tally. That matters, but it is a small part. Like a roadside bomb, an election can be beaten before the event or after it:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 200" role="img" aria-label="Three stages of an election and where each can be attacked. Before the vote: rules on who may vote and on campaign money, disinformation, and hack-and-leak operations. The vote: voter registers and the tally. After the vote: claims of fraud and court fights that undermine confidence in the result.">
    <rect class="band" x="0" y="4" width="240" height="192" rx="10" />
    <rect class="band" x="250" y="4" width="240" height="192" rx="10" />
    <rect class="band" x="500" y="4" width="240" height="192" rx="10" />
    <text class="band-label" x="16" y="22">before the vote</text>
    <text class="band-label" x="266" y="22">the vote</text>
    <text class="band-label" x="516" y="22">after the vote</text>
    <g class="node node--call"><rect x="20" y="40" width="200" height="40" rx="8" /><text x="120" y="60">rules and money</text></g>
    <g class="node node--call"><rect x="20" y="92" width="200" height="40" rx="8" /><text x="120" y="112">disinformation</text></g>
    <g class="node node--call"><rect x="20" y="144" width="200" height="40" rx="8" /><text x="120" y="164">hack and leak</text></g>
    <g class="node node--proc"><rect x="270" y="66" width="200" height="40" rx="8" /><text x="370" y="86">voter registers</text></g>
    <g class="node node--proc"><rect x="270" y="118" width="200" height="40" rx="8" /><text x="370" y="138">the tally</text></g>
    <g class="node node--call"><rect x="520" y="66" width="200" height="40" rx="8" /><text x="620" y="86">fraud claims</text></g>
    <g class="node node--call"><rect x="520" y="118" width="200" height="40" rx="8" /><text x="620" y="138">doubt in result</text></g>
  </svg>
  <figcaption>Most real attacks happen before or after polling day; the count is only the middle column</figcaption>
</figure>

- **Before the vote.** The book notes that politicians, even in mature democracies, keep trying to tilt voter registration, franchise and campaign-finance rules in their favour. In the UK's 2016 Brexit referendum both main Leave campaigns were later fined for breaking spending rules; the result stood. The book judges that the outcome owed more to domestic discontent and to the other side's mistakes than to foreign action, but that a foreign power stoking division did not help. A 2020 UK parliamentary committee report criticised the government for never assessing Russian interference in the vote.
- **The vote.** In 2016 Russian hackers got into some US state voter-registration systems but did not use that access. With thousands of separately run local voting systems, a US election is hard to steal technically, but easy to cast doubt on.
- **After the vote.** An election is like an alarm system (see [Sensors & false alarms]({{ site.baseurl }}{% link _sec/13-05-sensors-and-false-alarms.md %})): you can defeat it by destroying confidence in it. Its real customer is the **loser**, who must accept the result. A side that won't accept defeat needs only a pretext. The book notes that access to registration systems, held in reserve, could have been used to plant apparent evidence of "fraud" if the result had gone the other way.

*Update:* the book (2020) expected more polarisation whoever won that year's US election. The losing candidate disputed the 2020 result; dozens of court cases and state audits found no fraud on a scale that could change it, and the federal election security agency (CISA) called it the most secure in American history. The dispute itself still divided voters sharply, which shows the "after the vote" column at work.

### China's stance

The book describes China as mostly defensive: it treats an uncensored Internet as US subversion, and has focused on building economic, technical and intelligence strength rather than meddling abroad, with the fight over Huawei and 5G as the main flashpoint. *Update:* China-linked operations have since become more visible abroad. In 2023 Meta called the China-linked "Spamouflage" network the largest covert cross-platform influence operation it had ever taken down, though it gained little real engagement.

## Since 2020: cheaper fakes, new rules

| Development | What happened | Lesson |
|---|---|---|
| **Doppelganger** | from 2022, Russian firms cloned the websites of real European news outlets and government sites to spread fake articles; the US seized dozens of its domains in 2024, and the EU sanctioned those behind it | impersonation of trusted brands, at scale |
| **audio deepfakes** | two days before Slovakia's 2023 election, during the legal media silence period, a fake recording of a party leader discussing vote rigging spread online; in 2024 a robocall with an AI clone of President Biden's voice told New Hampshire voters to stay home, and the US FCC then ruled AI-voiced robocalls illegal | fakes timed so there is no time to rebut them |
| **the liar's dividend** | reviews of the many elections in 2024 found plenty of AI fakes but no clear case where they decided a result; a bigger effect is that real recordings can now be dismissed as fakes | doubt is the payload, as with jamming |
| **Romania 2024** | Romania's Constitutional Court annulled the presidential election after its first round, two days before the runoff, after declassified intelligence reports alleged a coordinated TikTok campaign and foreign interference behind one candidate; the election was rerun in May 2025, and the decision remains contested | an unprecedented annulment in the EU, driven by concerns about an online campaign |
| **EU Digital Services Act** | fully applicable since 2024; very large platforms must assess and reduce risks to elections, and the Commission opened proceedings against TikTok over Romania | regulators now treat election risk as a platform duty |
| **platform retreat** | in 2025 Meta ended third-party fact-checking in the US and moved to user-written "community notes", as X had done | defences depend on each platform's policy choices |

Defences against voice and video fakes are mostly procedural: provenance, verifying through a separate channel, and fast response (see [Iris, voice & more]({{ site.baseurl }}{% link _sec/17-05-iris-voice-and-more.md %})).

## Doctrine: what the field learned

Denning and Waltz counted propaganda as information warfare back in 1999, a minority view then that events have borne out. It is an old game with new tools: Roman and Mongol myths of invincibility, wartime propaganda radio, the bombing of Serbian TV in 1999. The names kept changing:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 216" role="img" aria-label="Two timelines. US military terms: information warfare in 1998, information operations in 2006, cyberspace operations in 2013, and defend forward with persistent engagement in 2018. Law and norms: the Tallinn Manual in 2013, UN norms of state behaviour in 2015, Tallinn Manual 2.0 in 2017, and a permanent UN mechanism agreed in 2025.">
    <defs><marker id="votes-doc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="4" width="760" height="100" rx="10" />
    <rect class="band" x="0" y="112" width="760" height="100" rx="10" />
    <text class="band-label" x="16" y="20">US military terms</text>
    <text class="band-label" x="16" y="128">law and norms</text>
    <path class="edge" d="M196 56H218" marker-end="url(#votes-doc-head)" />
    <path class="edge" d="M376 56H398" marker-end="url(#votes-doc-head)" />
    <path class="edge" d="M556 56H578" marker-end="url(#votes-doc-head)" />
    <path class="edge" d="M196 164H218" marker-end="url(#votes-doc-head)" />
    <path class="edge" d="M376 164H398" marker-end="url(#votes-doc-head)" />
    <path class="edge" d="M556 164H578" marker-end="url(#votes-doc-head)" />
    <g class="node node--muted"><rect x="30" y="36" width="166" height="40" rx="8" /><text x="113" y="56">info warfare</text></g>
    <g class="node node--muted"><rect x="220" y="36" width="156" height="40" rx="8" /><text x="298" y="56">info ops</text></g>
    <g class="node node--proc"><rect x="400" y="36" width="156" height="40" rx="8" /><text x="478" y="56">cyberspace ops</text></g>
    <g class="node node--call"><rect x="580" y="36" width="166" height="40" rx="8" /><text x="663" y="56">defend forward</text></g>
    <text class="edge-label" x="113" y="94">1998</text>
    <text class="edge-label" x="298" y="94">2006</text>
    <text class="edge-label" x="478" y="94">2013</text>
    <text class="edge-label" x="663" y="94">2018</text>
    <g class="node node--muted"><rect x="30" y="144" width="166" height="40" rx="8" /><text x="113" y="164">Tallinn Manual</text></g>
    <g class="node node--proc"><rect x="220" y="144" width="156" height="40" rx="8" /><text x="298" y="164">UN norms</text></g>
    <g class="node node--proc"><rect x="400" y="144" width="156" height="40" rx="8" /><text x="478" y="164">Tallinn 2.0</text></g>
    <g class="node node--ok"><rect x="580" y="144" width="166" height="40" rx="8" /><text x="663" y="164">UN mechanism</text></g>
    <text class="edge-label" x="113" y="202">2013</text>
    <text class="edge-label" x="298" y="202">2015</text>
    <text class="edge-label" x="478" y="202">2017</text>
    <text class="edge-label" x="663" y="202">2025</text>
  </svg>
  <figcaption>Military doctrine moved toward constant contact; the law moved from wartime rules toward peacetime norms</figcaption>
</figure>

The names hid blind spots: in 2016 it was nobody's job at the Pentagon to notice people in St Petersburg posing as American activists online. Several early beliefs have been dropped:

| Old belief | What experience showed |
|---|---|
| attribution is too hard | it is usually possible, given time and data (see [Others & attribution]({{ site.baseurl }}{% link _sec/02-04-others-and-attribution.md %})) |
| cyber war is a bloodless way to win ("hack their grid and they'll sue for peace") | rich, connected countries are the most exposed, and hitting civilians makes the attacker look like a war criminal |
| cyber weapons will be used on their own | Russia used them as one part of hybrid warfare in Georgia and Ukraine, next to soldiers and propaganda |
| only infrastructure matters | most operations actually carried out were propaganda and attacks on democratic processes, in the UK, US, Germany, France and elsewhere |

*Update:* the doctrine and law the book closed with have moved on:

- **Tallinn Manual 2.0** (2017) extended the analysis from armed conflict to peacetime operations: sovereignty, a state's duty not to let its territory be used for attacks on others, and when a victim may take countermeasures. Work on a third edition began in 2021.
- **UN norms.** In 2015 a UN expert group agreed eleven voluntary norms, among them not to attack other states' critical infrastructure or their incident response teams and to report vulnerabilities responsibly; the General Assembly endorsed them and later UN groups reaffirmed them. In 2025 states agreed to replace the series of temporary UN working groups with a permanent mechanism. Many states, and the African Union in 2024, have published how they think international law applies in cyberspace.
- **"Defend forward" and "persistent engagement."** Since 2018 US doctrine has assumed constant contact with adversaries below the threshold of war, so US Cyber Command operates inside foreign networks to disrupt threats before they arrive. The UK set up its National Cyber Force in 2020 with a similar remit.
- **New actors.** The book asked whether states would stay the main players. Since 2022 volunteer groups such as Ukraine's "IT Army" and state-backed "hacktivist" fronts have joined in, prompting the Red Cross to publish rules for civilian hackers in 2023. Private firms became actors too: tech companies helped defend Ukraine's networks, and Starlink terminals kept its forces connected, so a company's policy choices gained military weight.

> **Key idea:** influence operations are electronic warfare aimed at people: jamming, chaff and decoys that wear down trust rather than radar. Election security must cover the rules, the information space and acceptance of the result, not just the count, and the law of cyber conflict is slowly catching up with the constant, deniable contest below the threshold of war.
