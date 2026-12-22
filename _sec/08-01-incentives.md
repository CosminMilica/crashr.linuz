---
title: "Incentives & monopoly"
order: 1
level: economics
summary: "Why security fails when the wrong people carry the cost: markets, externalities, monopoly, price discrimination and the power of today's tech giants."
topics: ["incentives", "externalities", "monopoly", "price discrimination"]
takeaways:
  - "Many security failures are wrong incentives: those who guard a system do not pay when it fails."
  - "Markets are efficient only under strict conditions; externalities, asymmetric information and monopoly break them."
  - "A competitive market pushes price down to marginal cost, which is why copyable information ends up \"free\"."
  - "A monopolist earns more by selling fewer units, leaving flats empty; price discrimination takes all the consumer surplus."
  - "Market power matters twice for security: a monopolist sets security for millions and can use it to lock rivals out."
---

## Why a security engineer needs economics

From about 2000, researchers noticed that many security failures were not technical errors but **wrong incentives**. The rule of thumb:

> When those who guard a system don't suffer when it fails, expect trouble.

Worse, many security mechanisms are designed on purpose to **shift liability** onto someone else (a bank blaming the customer, a vendor blaming the user), which removes the incentive to fix anything.

Large systems like the Internet are built by millions of owners with different interests. What you get is not what any of them planned but a **market equilibrium**: the point where the forces pulling different ways balance out. Such equilibria are often very stable. The book notes that cybercrime patterns hardly changed through the 2010s, although phones replaced laptops and servers moved to the cloud. If you try to make a system safer without understanding the incentives that hold it in place, you will usually fail.

Network insecurity behaves like air pollution: whoever connects an insecure device does not pay for the botnet it joins; everyone else does. People rarely change behaviour without an incentive to, so the questions in this section are economic ones:

| Question | Where |
|---|---|
| Why does the tech industry keep producing monopolies? | this module and [Information markets]({{ site.baseurl }}{% link _sec/08-02-information-markets.md %}) |
| Why do bad security products win? | [Information markets]({{ site.baseurl }}{% link _sec/08-02-information-markets.md %}) |
| When do people cooperate, and when do they cheat? | [Games]({{ site.baseurl }}{% link _sec/08-03-games.md %}) |
| How do the ad auctions that fund the Internet work, and fail? | [Auctions]({{ site.baseurl }}{% link _sec/08-04-auctions.md %}) |
| Why is there too much buggy software and too few jailed crooks? | later in this section |

## The classical model

Adam Smith's idea (1776): people pursuing their own interest in a free, competitive market produce what others value, and everyone gets richer. Nineteenth-century economists added a sharper result: in a competitive market, **price falls to the marginal cost**, the cost of making one more unit. Producers who cannot sell at that price leave; when demand rises, more of them come in.

This explains a lot online. Copying information costs almost nothing, so its competitive price is almost zero. That is why so many services are "free" and earn their money elsewhere, mostly from advertising.

In the 1950s Kenneth Arrow and Gérard Debreu proved that markets give efficient outcomes, but only under conditions that rarely hold. Most interesting economics, and most security economics, lives where one of them breaks:

| Condition | When it breaks | Security example |
|---|---|---|
| full property rights | **externalities**: side effects nobody pays for | an infected PC sends spam to strangers |
| complete information | **asymmetric information**: one side knows more | buyers cannot tell a secure product from an insecure one |
| many competing sellers | **monopoly** or market power | a dominant platform sets the security rules for everyone |
| rational players, cheap transactions | behaviour and friction | users click through warnings; nobody reads the contract |

An **externality** can be positive (published research helps everyone, so researchers are underpaid and we get too little of it) or negative (my coal fire warms my house and gives my neighbour the smoke). Where one player can charge above the market price, or nobody has the power to fix a shared problem, the market alone will not sort it out. The basic business strategy follows: gain market power, and push the costs of your activity onto others as far as you can.

## Monopoly

Take a university town with 1,000 apartments and students of different means: one rich student would pay $4,000 a month, a few hundred would pay $2,000, and at least 1,000 would pay $1,000. With many competing landlords the price settles at $1,000 and every apartment is let.

Now let one landlord (or a cartel) control them all. He reads the demand curve and sees he can get $1,400 if he lets only 800:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 280" role="img" aria-label="A demand curve for apartments falls from 4000 dollars for one apartment down through 1400 dollars at 800 apartments and 1000 dollars at 1000 apartments, where the supply line stands. A monopolist renting 800 apartments at 1400 dollars earns 1.12 million a month; the competitive market rents 1000 at 1000 dollars for 1.00 million. Under the monopoly, 200 apartments stay empty.">
    <defs><marker id="incentives-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M80 20V240H470" />
    <path class="edge" d="M360 30V240" />
    <path class="edge" d="M80 140H290V240" stroke-dasharray="4 5" opacity="0.7" />
    <path class="edge" d="M80 180H360" stroke-dasharray="4 5" opacity="0.7" />
    <path class="edge" d="M84 36L150 100L290 140L360 180L440 215" />
    <circle class="head" cx="290" cy="140" r="5" />
    <circle class="head" cx="360" cy="180" r="5" />
    <text class="edge-label" x="80" y="12">price</text>
    <text class="edge-label" x="360" y="22">supply</text>
    <text class="edge-label" x="190" y="84">demand</text>
    <text class="edge-label" x="42" y="40">$4000</text>
    <text class="edge-label" x="42" y="144">$1400</text>
    <text class="edge-label" x="42" y="184">$1000</text>
    <text class="edge-label" x="290" y="258">800</text>
    <text class="edge-label" x="360" y="258">1000</text>
    <text class="edge-label" x="432" y="258">apartments</text>
    <path class="edge" d="M490 80L299 137" marker-end="url(#incentives-head)" />
    <path class="edge" d="M490 162L369 179" marker-end="url(#incentives-head)" />
    <path class="edge" d="M490 222L332 236" marker-end="url(#incentives-head)" />
    <text class="edge-label" x="604" y="52">monopoly price</text>
    <g class="node node--call"><rect x="490" y="60" width="228" height="40" rx="8" /><text x="604" y="80">800 × $1400 = $1.12m</text></g>
    <text class="edge-label" x="604" y="132">competitive price</text>
    <g class="node node--ok"><rect x="490" y="140" width="228" height="40" rx="8" /><text x="604" y="160">1000 × $1000 = $1.00m</text></g>
    <g class="node node--muted"><rect x="490" y="202" width="228" height="40" rx="8" /><text x="604" y="222">200 flats stay empty</text></g>
  </svg>
  <figcaption>Restricting supply earns the monopolist more, and leaves 200 apartments empty</figcaption>
</figure>

He earns more, and 200 apartments stand empty while students who would pay $1,000 go without. That is plainly wasteful, and economists have a precise word for it:

| Term | Meaning |
|---|---|
| **Pareto improvement** | a change that makes someone better off and nobody worse off |
| **Pareto efficient** | no Pareto improvement is left. A weak test: "the king gets everything" passes it |
| **consumer surplus** | what buyers were willing to pay minus what they paid |
| **price setter / price taker** | a monopolist sets the price; a firm in a competitive market must accept it |

The monopoly fails even the weak test: letting an empty flat at any price above zero would help both the landlord and a student.

### Price discrimination

The landlord does even better if he can charge every student exactly what they will pay: $4,000 for the rich one, down to $1,000 for the last. The same students get flats, but the landlord takes **all the consumer surplus**. Merchants have always tried this: the haggling carpet seller, the airline with first, business and economy seats.

How far a firm can discriminate depends on two things: its **market power** and its **information advantage**. Technology makes every firm more like an airline: the asymmetry is less about whether you know the average price and more about **what the system knows about you** and how well it has locked you in. Personalised pricing, targeted discounts and loyalty schemes all run on data about the customer.

Discrimination provokes reaction. Nineteenth-century railways charged each customer what the traffic would bear and got regulated. Telecoms operators charged far more for text messages and calls than for data, and got undercut by WhatsApp and Skype, which carry messages and calls over data. That fight led to **net neutrality** rules, which are still contested: the US rules were repealed in 2017, restored by the FCC in 2024, and struck down by a federal appeals court in January 2025, while the EU keeps its open-internet regulation.

### Monopoly in tech

Classic antitrust looks for consumers paying higher prices. Tech giants often give their service away (Google search, Facebook) or cut prices (Amazon), which made old monopoly tests hard to apply. Yet the power is real: one dominant firm in the 1970s (IBM), two in the 1990s (Microsoft and Intel), a handful now (Google, Meta, Amazon, Apple, Microsoft, with Nvidia dominating AI chips), each leading its own field. The book argues this has hurt innovation: no new search engine since Bing (2009) and no big new social network since Instagram (2011, bought by Facebook).

Since 2020 regulators have moved:

- **EU**: the **Digital Markets Act** (gatekeepers named from 2023, duties binding since 2024) names "gatekeepers" (Alphabet, Amazon, Apple, ByteDance, Meta, Microsoft, Booking) and imposes duties such as allowing rival app stores and data portability. The EU has also fined tech firms repeatedly under competition law.
- **US**: in 2024 a federal court ruled that Google illegally maintained a monopoly in search, mainly through payments to be the default search engine on phones and browsers. In 2025 another court found Google monopolised parts of the ad-tech market.
- **New competition**: AI chat assistants now answer many questions people used to type into a search engine, the first serious challenge to search in years.

Why the information industries tip towards monopoly in the first place is the subject of [Information markets]({{ site.baseurl }}{% link _sec/08-02-information-markets.md %}).

> **Note:** for security, market power matters twice. A monopolist decides the security of millions of users with little pressure to do better, and it can use "security" features to lock customers and competitors out.

> **Key idea:** systems fail when those who could protect them don't bear the cost of failure. Markets work only under strict conditions; externalities, asymmetric information and monopoly break them, and the tech industry has all three.
