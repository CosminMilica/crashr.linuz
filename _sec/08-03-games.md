---
title: "Games"
order: 3
level: economics
summary: "Game theory for security: payoff matrices, dominant strategies and Nash equilibria, the prisoners' dilemma, tit-for-tat, hawks and doves, and tacit collusion."
topics: ["prisoners' dilemma", "Nash equilibrium", "tit-for-tat", "reputation"]
takeaways:
  - "A payoff matrix shows each player's gain per choice; a Nash equilibrium is where neither gains by changing alone."
  - "In the prisoners' dilemma, confessing is dominant for both, yet (deny, deny) is better for both."
  - "Security dilemmas (sharing data, filtering routes, patching) are fixed only by changing the game: laws, standards, reporting."
  - "Repeated play lets tit-for-tat win: cooperate first, then copy the last move; reputation systems create such repetition."
  - "Hawks and doves: when fighting costs more than the prize, the hawk share is v/c, so costlier attacks mean fewer attackers."
---

## Cooperate or fight

If you can't make what you want, you can either trade for it or take it. **Game theory** studies that choice: cooperation and conflict between independent decision makers who each pursue their own interest. It gives economists, biologists, political scientists and computer scientists a shared language, and it strips a decision down to its core.

A game is written as a **payoff matrix**: one player picks the row, the other the column, and each cell shows the payoff to the row player first, then to the column player. In the playground game **matching pennies**, Alice and Bob each show a coin; Alice wins Bob's penny if they differ, Bob wins hers if they match:

| Alice \ Bob | Heads | Tails |
|---|---|---|
| **Heads** | −1, +1 | +1, −1 |
| **Tails** | +1, −1 | −1, +1 |

Every cell sums to zero, so this is a **zero-sum game**: one player's gain is the other's loss. A **strategy** is just a rule that takes the state of the game and returns a move.

## Two kinds of equilibrium

In this game, whatever Bob plays, Alice does better with Bottom (2 beats 1, 1 beats 0); whatever Alice plays, Bob does better with Left:

| Alice \ Bob | Left | Right |
|---|---|---|
| **Top** | 1, 2 | 0, 1 |
| **Bottom** | **2, 1** | 1, 0 |

Each has a **dominant strategy**, best no matter what the other does, so the outcome (Bottom, Left) is a **dominant strategy equilibrium**. Often there is none, and your best move depends on what you expect the other to do:

| Alice \ Bob | Left | Right |
|---|---|---|
| **Top** | **2, 1** | 0, 0 |
| **Bottom** | 0, 0 | **1, 2** |

A pair of choices is a **Nash equilibrium** when each is the best reply to the other, so neither player gains by changing alone. This game has two, top left and bottom right. Think of a Nash equilibrium as a local optimum and a dominant strategy equilibrium as a global one.

## The prisoners' dilemma

Researchers at RAND first studied this game in 1950 to think about the US–Soviet arms race. Two suspects are questioned separately. If both stay silent, each gets 1 year on a minor charge. If one confesses, he walks free and the other gets 6 years. If both confess, each gets 3. Payoffs are years lost:

<figure class="flow" style="--w: 560px">
  <svg viewBox="0 0 560 206" role="img" aria-label="Prisoners' dilemma payoff matrix. Alfie chooses the row, Benjy the column. If both confess, each loses 3 years: this is the equilibrium. If Alfie confesses and Benjy denies, Alfie walks with 0 and Benjy loses 6. If Alfie denies and Benjy confesses, Alfie loses 6 and Benjy walks. If both deny, each loses 1 year, the best outcome for both.">
    <text class="edge-label" x="388" y="20">Benjy</text>
    <text class="edge-label" x="34" y="138">Alfie</text>
    <g class="node node--proc"><rect x="230" y="30" width="156" height="36" rx="8" /><text x="308" y="48">confess</text></g>
    <g class="node node--proc"><rect x="390" y="30" width="156" height="36" rx="8" /><text x="468" y="48">deny</text></g>
    <g class="node node--proc"><rect x="70" y="72" width="156" height="60" rx="8" /><text x="148" y="102">confess</text></g>
    <g class="node node--proc"><rect x="70" y="136" width="156" height="60" rx="8" /><text x="148" y="166">deny</text></g>
    <g class="node node--call"><rect x="230" y="72" width="156" height="60" rx="8" /><text x="308" y="92">−3, −3</text><text x="308" y="114">equilibrium</text></g>
    <g class="node node--muted"><rect x="390" y="72" width="156" height="60" rx="8" /><text x="468" y="92">0, −6</text><text x="468" y="114">Alfie walks</text></g>
    <g class="node node--muted"><rect x="230" y="136" width="156" height="60" rx="8" /><text x="308" y="156">−6, 0</text><text x="308" y="178">Benjy walks</text></g>
    <g class="node node--ok"><rect x="390" y="136" width="156" height="60" rx="8" /><text x="468" y="156">−1, −1</text><text x="468" y="178">best for both</text></g>
  </svg>
  <figcaption>Confessing is best whatever the other does, so both confess and lose 3 years instead of 1</figcaption>
</figure>

Alfie reasons: "If Benjy confesses, I'd better confess too (3 years, not 6). If Benjy denies, I should still confess (free, not 1 year)." Benjy reasons the same. Both confess: a dominant strategy equilibrium. Yet (deny, deny) is better for both: the equilibrium is not even Pareto efficient. **Individually rational choices produce a collectively bad result.** Played once, the game has no way out.

The same structure appears wherever cooperation pays for the group but defection pays for the individual: trade deals, arms control, fisheries, carbon emissions, even self-control against your future self. And in security:

| Security dilemma | "Cooperate" | "Defect" |
|---|---|---|
| sharing attack data between firms | report incidents and indicators | take others' data, share nothing |
| routing security between networks | filter bad routes (RPKI, route filtering) | skip the cost, rely on others |
| patching shared infrastructure | patch and harden your devices | leave them to join a botnet |
| vulnerability disclosure | report the bug to the vendor | sell it or keep it |

The only fix is to **change the game**: new rules or a new context that move the equilibrium. Laws, treaties, contracts, industry standards and the gangster's code of silence all do this. So do regulators who make the "defect" choice costly, for example by requiring incident reporting.

## Repeated games

If the same players meet again and again, cooperation can pay. In the 1970s and 80s Robert Axelrod ran tournaments in which programs played many rounds of prisoners' dilemma against each other. One of the best was the simplest, **tit-for-tat**: cooperate in round one, then copy whatever the other player did last round.

<figure class="flow" style="--w: 640px">
  <svg viewBox="0 0 640 160" role="img" aria-label="Six rounds of tit-for-tat. The other player moves cooperate, defect, cooperate, cooperate, defect, cooperate. Tit-for-tat starts by cooperating and then copies the other player's previous move: cooperate, cooperate, defect, cooperate, cooperate, defect.">
    <defs><marker id="games-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="185" y="18">round 1</text>
    <text class="edge-label" x="263" y="18">2</text>
    <text class="edge-label" x="341" y="18">3</text>
    <text class="edge-label" x="419" y="18">4</text>
    <text class="edge-label" x="497" y="18">5</text>
    <text class="edge-label" x="575" y="18">6</text>
    <text class="edge-label" x="70" y="54">them</text>
    <text class="edge-label" x="70" y="134">you: TFT</text>
    <path class="edge" d="M195 70L247 104" marker-end="url(#games-head)" />
    <path class="edge" d="M273 70L325 104" marker-end="url(#games-head)" />
    <path class="edge" d="M351 70L403 104" marker-end="url(#games-head)" />
    <path class="edge" d="M429 70L481 104" marker-end="url(#games-head)" />
    <path class="edge" d="M507 70L559 104" marker-end="url(#games-head)" />
    <g class="node node--ok"><rect x="150" y="30" width="70" height="40" rx="8" /><text x="185" y="50">C</text></g>
    <g class="node node--call"><rect x="228" y="30" width="70" height="40" rx="8" /><text x="263" y="50">D</text></g>
    <g class="node node--ok"><rect x="306" y="30" width="70" height="40" rx="8" /><text x="341" y="50">C</text></g>
    <g class="node node--ok"><rect x="384" y="30" width="70" height="40" rx="8" /><text x="419" y="50">C</text></g>
    <g class="node node--call"><rect x="462" y="30" width="70" height="40" rx="8" /><text x="497" y="50">D</text></g>
    <g class="node node--ok"><rect x="540" y="30" width="70" height="40" rx="8" /><text x="575" y="50">C</text></g>
    <g class="node node--ok"><rect x="150" y="110" width="70" height="40" rx="8" /><text x="185" y="130">C</text></g>
    <g class="node node--ok"><rect x="228" y="110" width="70" height="40" rx="8" /><text x="263" y="130">C</text></g>
    <g class="node node--call"><rect x="306" y="110" width="70" height="40" rx="8" /><text x="341" y="130">D</text></g>
    <g class="node node--ok"><rect x="384" y="110" width="70" height="40" rx="8" /><text x="419" y="130">C</text></g>
    <g class="node node--ok"><rect x="462" y="110" width="70" height="40" rx="8" /><text x="497" y="130">C</text></g>
    <g class="node node--call"><rect x="540" y="110" width="70" height="40" rx="8" /><text x="575" y="130">D</text></g>
  </svg>
  <figcaption>Tit-for-tat opens with C (cooperate), then echoes the other side's last move: D (defect) is punished once, then forgiven</figcaption>
</figure>

Tit-for-tat is nice (never defects first), retaliates at once and forgives at once. With **noise**, where a cooperative move is sometimes misread as defection, two tit-for-tat players can lock into endless mutual punishment, so it pays to forgive now and then. The rule is old: "an eye for an eye" is tit-for-tat, "do unto others" is a more fault-tolerant version.

What this means for security:

- **Reputation systems** turn one-off deals into repeated games. eBay ratings, and later Uber and Airbnb reviews, let honest players find each other and avoid cheats. That is why attackers fake reviews and buy aged accounts: they are trying to steal a reputation.
- Criminals play repeated games too. A ransomware gang that wants future victims to pay has a reason to hand over working decryption keys and keep its "brand".
- Defenders who will meet again, such as members of a sector's information-sharing group, cooperate far more than strangers do.

## Hawks and doves

John Maynard Smith and George Price modelled a population of aggressive **hawks** and peaceful **doves** competing for food worth **v**. Two doves share; a hawk takes everything from a dove; two hawks fight, and the fight costs the loser **c**:

| | Hawk | Dove |
|---|---|---|
| **Hawk** | (v − c)/2, (v − c)/2 | v, 0 |
| **Dove** | 0, v | v/2, v/2 |

If the prize is worth more than the fight (v > c), hawk is dominant and everyone becomes a hawk. If fighting costs more (c > v), the population settles where hawks and doves do equally well, with a share of hawks **p = v / c**. With v = 2 and c = 8, a quarter of the population are hawks.

The lesson: aggressive and peaceful types can coexist, and **the share of aggressors falls as aggression gets more expensive**. Doves do better still if they can recognise each other and deal mostly among themselves. For security, raising the cost of attacking (getting caught, losing infrastructure, losing reputation) reduces the number of attackers; it never brings it to zero. The book also uses such games to model how insurgents organise into cells.

## Tacit collusion

Evolutionary games also explain cartel-like pricing without any secret meeting. The book's example: in the UK the line to each home is a regulated monopoly costing internet providers about £6 a month, yet they all charged about £30. If one provider undercut the rest, they would all cut prices to punish it; everyone knows this, so nobody starts. Airlines on a profitable route behave the same way, and both industries use confusing tariffs and loyalty schemes to make comparison hard.

As pricing moves into algorithms, this becomes a computing problem: pricing software can learn to punish undercutting by itself. In 2024 the US Justice Department sued RealPage, alleging its rent-pricing software helped landlords align their rents. Lawyers and economists need to understand algorithms, and engineers need game theory and auction theory, covered in [Auctions]({{ site.baseurl }}{% link _sec/08-04-auctions.md %}).

> **Key idea:** a payoff matrix shows what each player gains from each choice. In a one-shot prisoners' dilemma, selfish logic makes everyone worse off; repetition, reputation and new rules change the game so that cooperation pays.
