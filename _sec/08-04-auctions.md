---
title: "Auctions"
order: 4
level: economics
summary: "Five kinds of auction, why second-price auctions reward honesty, how auctions get gamed, and how online ad auctions push platforms towards clickbait and extremes."
topics: ["Vickrey auction", "bidding rings", "ad auctions", "virality"]
takeaways:
  - "English and Dutch, first-price and second-price auctions differ mainly in how you should bid."
  - "In a second-price (Vickrey) auction your bid only decides whether you win, so bid your true value."
  - "Bidding rings, signalling, shill bids and entry deterrence are attacks on an auction; design is security engineering."
  - "Ad rank is bid times quality score, so an ad five times as clickable can win with a fifth of the bid."
  - "Rewarding clicks makes clickbait and outrage cheaper to promote; treat any bidding or scoring system as an attack surface."
---

## Why auctions matter

Auctions are the standard way to find a price for something unique: art, livestock, mineral rights, bonds, radio spectrum. Many other deals, from house sales to company takeovers, are auctions in disguise. Online they matter even more: search and social media are paid for by **ad auctions** that run billions of times a day, and many marketplaces are auctions too. To understand how the Internet is funded, and how it goes wrong, you need a little auction theory.

## Five kinds of auction

| Auction | How it works | Used for | Your best bid |
|---|---|---|---|
| **English** (ascending) | the price rises until one bidder is left | art, antiques | stay in until the price reaches your value |
| **Dutch** (descending) | the price falls until someone takes it | flowers | below your value |
| **First-price sealed bid** | one secret bid each; highest wins and pays its bid (lowest wins in tenders) | TV rights, government contracts | below your value |
| **Second-price sealed bid** (Vickrey) | one secret bid each; highest wins but pays the second-highest bid | stamps, eBay-style proxy bidding, ad auctions | exactly your value |
| **All-pay** | everyone pays every round until all but one drop out | a model of war, lawsuits, startup races; charity fundraisers | depends on budgets |

Two ideas organise the table:

- **Strategic equivalence.** A Dutch auction and a first-price sealed bid give the same result: the winner pays what they bid, so in both you should **shade your bid** below what the item is worth to you. An English auction and a Vickrey auction also match each other: the winner pays about the second-highest value. But in a Vickrey auction your bid only decides *whether* you win, never *what* you pay, so the best strategy is to **bid your true value**. Bidding more risks overpaying; bidding less risks losing an item you would have gladly bought.
- **Revenue equivalence.** Under ideal conditions (bidders who don't mind risk, no collusion, the highest bidder wins, values independent of each other) every sensible auction raises the same expected revenue. Bidders simply adjust their strategy to the format. So when you design an auction, the format matters only where reality departs from these conditions, which it always does.

## How auctions go wrong

Auction design is security engineering: the bidders are adversaries looking for an edge.

| Problem | What happens | Design response |
|---|---|---|
| **bidding ring** | buyers collude to keep the price low | a first-price sealed bid: one defector can break the ring by secretly bidding a bit more |
| **entry detection** | rivals can see who is bidding; in one UK TV auction, preparing a bid meant talking to producers, so franchises with a single bidder went for almost nothing | keep bidders' identities secret; set reserve prices |
| **entry deterrence** | a takeover bidder announces it will top any other bid, so rivals don't bother | rules that limit such commitments |
| **risk aversion** | a bidder who prefers a sure $1 to a 50% chance of $2 bids higher in first-price auctions | choose the format with this in mind |
| **signalling** | in US spectrum auctions, some bidders hid zip codes in the last digits of their bids to warn rivals which areas they would fight for | round bids, anonymous bidding |
| **budget limits** | cash-limited bidders can't follow their true value | all-pay formats raise more |
| **shill bidding** | on auction sites, the seller bids on their own item through fake accounts to push the price up | account checks, fraud detection |

## Ad auctions

Google pioneered the mechanism most ad platforms use: a second-price auction adjusted for **ad quality**. Each advertiser bids **b** per click; the platform estimates a quality score **e** from relevance and predicted click-through rate; ads are ranked by **ad rank = b × e**. An ad five times as likely to be clicked can win with a fifth of the bid. The winner pays only enough to keep its rank above the next ad:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 160" role="img" aria-label="Ad auction example. You bid 10 cents with quality 5, so your ad rank is 50. A rival bids 40 cents with quality 1, so its rank is 40. Your rank of 50 beats 40, so you win, and you pay 40 divided by 5, which is 8 cents, the least that keeps your rank at 40 or more.">
    <defs><marker id="auctions-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="116" y="12">bid × quality = rank</text>
    <path class="edge" d="M232 42L296 70" marker-end="url(#auctions-head)" />
    <path class="edge" d="M232 118L296 90" marker-end="url(#auctions-head)" />
    <path class="edge" d="M460 80H516" marker-end="url(#auctions-head)" />
    <g class="node node--proc"><rect x="1" y="20" width="230" height="44" rx="8" /><text x="116" y="42">you: 10¢ × 5 = 50</text></g>
    <g class="node node--muted"><rect x="1" y="96" width="230" height="44" rx="8" /><text x="116" y="118">rival: 40¢ × 1 = 40</text></g>
    <g class="node node--call"><rect x="298" y="58" width="162" height="44" rx="8" /><text x="379" y="80">50 beats 40</text></g>
    <g class="node node--ok"><rect x="518" y="58" width="240" height="44" rx="8" /><text x="638" y="80">you pay 40 ÷ 5 = 8¢</text></g>
    <text class="edge-label" x="638" y="126">price set by the runner-up</text>
  </svg>
  <figcaption>The winner pays the lowest bid that would still have won: the runner-up's rank divided by the winner's quality</figcaption>
</figure>

Under reasonable assumptions this maximises the platform's revenue. Two updates since the book: most display-ad exchanges switched to **first-price auctions** around 2019, and in the 2024 US search case the court found that Google had been able to raise search-ad prices by tuning its auctions without losing advertisers, a sign of monopoly power. Google, Meta and Amazon take most of the world's digital ad spending.

### When quality means virality

On social media, "ad quality" slides into **virality**. If people click and share your ad, its quality score rises and you pay less per view. Clickbait and outrage are therefore cheaper to promote than sober messages; the book reports that in the 2016 US presidential election, Clinton paid much more per ad than Trump.

Delivery adds a second push. Platforms show each ad to the people most likely to click, which deepens **filter bubbles**, and as advertisers compete for "valuable" audiences, delivery can skew by gender or race even when nobody asked for it, including for jobs and housing ads. In 2022 Meta settled a US Justice Department case over housing-ad delivery and agreed to build a system to reduce that skew.

Recommendation engines have the same bias. They are tuned to maximise **time on site**, so endless feeds, follower counts and content that triggers anxiety and outrage are rewarded. Regulation has started to respond:

| Rule | What it does |
|---|---|
| EU Digital Services Act (fully applied 2024) | very large platforms must assess the risks of their recommenders, offer a feed not based on profiling, and stop ads targeted at minors or on sensitive data |
| EU political advertising regulation (from October 2025) | strict transparency and targeting limits; Google and Meta responded by stopping political ads in the EU |

The book argues that where election ads are banned on TV, as in the UK, the cleanest answer is to ban them online too, as with tobacco ads. Whether or not you agree, the pattern is general: a mechanism tuned for efficiency (revenue, clicks) can be unfair or harmful, and the people optimising it may not notice.

> **Note:** any system that allocates something valuable by bidding, ranking or scoring will be gamed. Treat the mechanism's rules as an attack surface: ask who can collude, who can fake signals (clicks, reviews, accounts), and who pays when it fails.

> **Key idea:** in a second-price auction, honest bidding is the best strategy, and that property underpins online ad markets. But collusion, signalling and fake bids break auctions, and ad auctions that reward clicks end up subsidising clickbait and extreme content.
