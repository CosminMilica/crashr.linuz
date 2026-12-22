---
title: "Goals & methods"
order: 4
level: secure-development
summary: "Why protection goals trade off against reward, what the numbers on safety spending show, and how waterfall, V model, spiral and agile development each manage complexity."
topics: ["risk and reward", "waterfall", "agile", "regression testing"]
takeaways:
  - "Do not only count security risk: if relaxing a control doubles sales, profit can rise more than from cutting theft."
  - "Match reliability to need: if users' internet is 99% available, 99.99% is wasted money; spend the error budget."
  - "Incidental complexity needs better tools, such as memory-safe languages; intrinsic complexity needs methodology."
  - "Waterfall suits fixed requirements or one-shot projects; most products iterate, since 70 to 80% of cost comes after release."
  - "Solve the worst problem first, and run automated regression tests at least daily."
---

## Prioritising protection goals

For a new product, or a radical change to an old one, think through the protection priorities from first principles. A safety analysis or threat model gives some numbers; refine them with data from the context.

### Risk versus reward

In a business system, security people look too much at the risk side. The book's arithmetic: a firm with sales of \$10m, gross profit of \$1m and theft losses of \$150,000 could pitch "stop theft, add 15% to profit". But if relaxing controls doubles sales and triples the loss to \$450,000, profit rises by roughly 85% instead. Shareholders prefer that.

- **Where fraud reports matters.** The retailers with the best fraud results had the fraud team reporting to **sales**, not finance. A UK online retailer might decline about 4% of baskets; cutting that to 3% is 1% more sales, which interests the marketing director far more than a cost-saving does.
- **Reliability has a price too.** If your users' own internet is 99% available, a service at 99.9% is fine and 99.99% is wasted money. Site reliability engineers set an **error budget** (here 0.1%) and spend it deliberately, even causing small failures to exercise resilience.
- **"No open CVEs" is a choice, not a law.** A firm that wrote its own infrastructure may aim for it; most cannot afford it and must prioritise (see the scoring tools in the previous module).
- **Too tight is a failure too.** Early supermarket self-checkouts that questioned customers harshly about item weights lost out to the store that started forgiving and tightened with experience. Be suspicious of anyone who only talks about "tightening security": often it is already too tight and needs a different focus.
- **Profit is the reward for risk.** Self-service shops, mail order ("satisfaction guaranteed") and, in 2020, app-based scan-and-go shopping all looked too risky once. A successful business may then have to improve security fast: the book reports that Zoom grew from about 20 million to 200 million users in March 2020 and had to mount a major security effort.

### What a life is worth

Safety trade-offs are harder. Valuing a life at lifetime earnings gives a few million dollars, yet the values revealed by actual choices vary hugely. The book cites about \$50,000 per life saved for road-junction improvements and over \$500m for train protection systems; in health, from hundreds of dollars (flu jabs, some cancer screening) to billions for the least effective measures. The reasons are mostly psychological (see [Mental shortcuts]({{ site.baseurl }}{% link _sec/03-04-mental-shortcuts.md %})).

> **Note:** a hostile actor changes the perception. A 1-in-10,000 risk from a badly designed medical device may be tolerated, while a thousand times smaller risk becomes frightening once it involves someone able to *hack* the device. Security economics of the incentive side is in [Incentives & monopoly]({{ site.baseurl }}{% link _sec/08-01-incentives.md %}).

## Methodology: managing complexity

Software projects usually run late, cost more than planned and have more bugs than expected. This **software crisis** was named in the 1960s, and "software engineering" was proposed in 1968 as building reliable, efficient software economically on sound principles. Hopes of cutting the share of failing large projects (then about 30%) did not pan out. We still see about 30% fail, but the failures are bigger: better tools carry us further up the mountain before we fall off, and the failure rate is set by managers' appetite for risk (see [Ship, then patch]({{ site.baseurl }}{% link _sec/08-05-ship-then-patch.md %}); the managerial side comes later in this section).

Two kinds of complexity need two kinds of answer:

| Kind | Example | Answer |
|---|---|---|
| **incidental** | writing a modern GUI application in assembly language | better tools: high-level languages, static analysis and other formal checks |
| **intrinsic** | a bank's tens of millions of lines, hundreds of products | methodology: split the problem into parts and limit how they interact |

Languages have security costs: many vulnerabilities come from properties of C. *Update:* since 2020 industry and several governments have pushed **memory-safe languages** such as Rust for new code, because most of the book's classic exploit patterns (see [Exploit patterns]({{ site.baseurl }}{% link _sec/06-08-exploit-patterns.md %})) vanish at the language level. There are two basic methodologies, top-down and iterative.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 300" role="img" aria-label="Two development models side by side. Left, the waterfall: requirements, specification, implementation and integration steps staircase downwards, with no feedback from system testing to the requirements. Right, iterative development: a loop of pick the worst problem, small build, run the regression tests, ship and learn, and back to the next worst problem.">
    <defs><marker id="gm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="190" y="16">waterfall: one way down</text>
    <text class="edge-label" x="590" y="16">iterative: solve the worst problem, repeat</text>
    <path class="edge" d="M105 70V92" marker-end="url(#gm-head)" />
    <path class="edge" d="M165 134V156" marker-end="url(#gm-head)" />
    <path class="edge" d="M225 198V220" marker-end="url(#gm-head)" />
    <g class="node node--proc"><rect x="10" y="30" width="190" height="40" rx="8" /><text x="105" y="50">requirements</text></g>
    <g class="node node--proc"><rect x="70" y="94" width="190" height="40" rx="8" /><text x="165" y="114">specification</text></g>
    <g class="node node--proc"><rect x="130" y="158" width="190" height="40" rx="8" /><text x="225" y="178">implementation</text></g>
    <g class="node node--call"><rect x="190" y="222" width="190" height="40" rx="8" /><text x="285" y="242">integration</text></g>
    <text class="edge-label" x="190" y="288">no system-level feedback upwards</text>
    <path class="edge" d="M580 72H620" marker-end="url(#gm-head)" />
    <path class="edge" d="M685 94V148" marker-end="url(#gm-head)" />
    <path class="edge" d="M620 170H580" marker-end="url(#gm-head)" />
    <path class="edge" d="M510 148V94" marker-end="url(#gm-head)" />
    <g class="node node--proc"><rect x="420" y="50" width="160" height="44" rx="8" /><text x="500" y="72">worst problem</text></g>
    <g class="node node--proc"><rect x="620" y="50" width="130" height="44" rx="8" /><text x="685" y="72">small build</text></g>
    <g class="node node--call"><rect x="620" y="148" width="130" height="44" rx="8" /><text x="685" y="170">run tests</text></g>
    <g class="node node--ok"><rect x="420" y="148" width="160" height="44" rx="8" /><text x="500" y="170">ship, learn</text></g>
  </svg>
  <figcaption>Waterfall flows one way from requirements; iterative development loops on a working product</figcaption>
</figure>

## Top-down design

The classic **waterfall model** (Winston Royce, 1960s, for the US Air Force) goes: requirements, specification, implementation and unit testing, integration and system testing, then operations. Requirements are written in the user's language, the specification in technical language. The first links check "are we building the right system?" (**validation**); the later ones check "are we building it right?" (**verification**). Development flows inexorably downwards. There is feedback to the previous stage, but none from system testing back to the requirements. It was mandatory for US defence systems from the 1970s to the mid-2000s and widely used in government and banking.

The **V model** used in safety-critical work (German government standard, aerospace, ISO 26262) writes the same steps in a V: down to implementation, then up through tests against the implementation, specification and requirements. It is still one-way: the requirements drive the system and acceptance proves they were met. It is the same animal in a different diagram.

The book notes that even its inventors saw it as a way to bring order to chaos, not as a rigid prescription.

| Strengths | Weaknesses |
|---|---|
| forces early clarity on goals, architecture and interfaces | assumes requirements are known up front |
| clear milestones for the project manager | late feedback: a bad requirement is found at system test |
| costs can be charged per stage and per late change | slow when technology or the environment changes |
| works with many tools | poor for user interfaces, which need prototypes |

Use it when requirements really are known (writing a compiler, or designing a cryptographic processor for a known transaction set) or when you get only one shot (a space probe). Often not: the book credits Britain's electronic-warfare success in World War II partly to scientists hacking things together quickly while German engineers built beautiful equipment six months too late.

The most common reason to iterate is that you are starting from an **existing product**. Surveys suggest 70 to 80% of a successful IT product's lifetime cost comes after it first enters service, so "the maintenance is the product". Waterfall survives inside iterative products, to manage a major new feature or a refactoring.

## Iterative design: spiral to agile

- **Spiral model** (Barry Boehm): a pre-agreed number of prototype-and-test iterations, with managers assessing the risk at each stage to decide whether to continue or cut losses. Good for demos, mock-ups, proof-of-concept attack code and security usability testbeds. The rule: **solve the worst problem you face first**, to cut project risk fastest.
- **Agile** (evolutionary development): "Solve your worst problem. Repeat." Harlan Mills taught building the smallest system that works, trying it on real users, and adding functions in small steps. The packaged-software industry converged on this in the 1990s because products were too complex to rewrite (Microsoft tried to rewrite Word more than once and gave up).

Products are then the output of a continuing process, and **each generation must be viable**, just as each generation of a species must survive. The core technology is **regression testing**: at least daily, all teams check in code, a build is made and tested automatically against a large set of inputs. It checks that what worked still works and old bugs have not returned. The current generation is the last build that passed. Systems of systems (an app and a cloud service, or parts shared across vehicles) end up with a hierarchy of builds and test regimes.

Regression testing was probably the biggest practical advance of the 1990s and early 2000s. Before it, IBM engineers reckoned about 15% of bug fixes added or reintroduced a bug. Roles changed too. IBM separated analyst, programmer and tester, so a programmer could throw buggy code over the fence. Microsoft had only **developers** who talked to the customer and fixed their own bugs, which held back careless programmers and let the careful ones write more of the code.

> **Note:** an agile process does not make a product secure by itself. It gives you quick feedback loops; what goes into them (threat models, security tests, a team that cares) is the subject of the rest of this section.

> **Key idea:** choose the protection priorities by risk and reward, not by "tighter is better", and choose the process by how well the requirements are known: waterfall when they are fixed, iterative with automated regression tests when you evolve a product, always solving the worst problem first.
