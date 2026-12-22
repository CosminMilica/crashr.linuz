---
title: "The network"
order: 1
level: dependencies
summary: "Why dependencies are a network and not a list: transitive versions, the diamond conflict, ways out of it, and what to ask before adding a library."
topics: ["transitive dependencies", "diamond dependency", "third_party"]
takeaways:
  - "Dependencies form a network of direct and transitive packages, not a list, and its authors do not talk to each other."
  - "The diamond: your app uses lib-a and lib-b, both use lib-base, and they upgrade on their own schedules."
  - "Ways out, in order: move versions, ask upstream, override locally, patch or fork, then drop the dependency."
  - "An override means your tests are the only proof it works; a fork means you carry it forever."
  - "Before adding one, check tests, maintainers, break history, stability promise and who will upgrade it; give each a named owner."
---

## A list is the wrong picture

When you add a library you do not add one thing. You add that library, **its** dependencies, and theirs. Your build sees a **network**: some nodes you chose (direct), most nodes someone else chose for you (transitive). A small web project easily pulls in hundreds of packages.

Over time every node in the network gets new versions: bug fixes, security fixes, deprecations, rewrites. The hard question is never "how do I download one package?". It is: **how do I keep a whole network of code, written by people who do not talk to each other, working together while it changes?**

Compare this with your own monorepo or your own services. When the code is yours, a change and its fix land together, and CI shows what broke. With an outside dependency you have none of that: the author cannot run your tests, and you cannot see their plans. Dependency management is source control with the coordination removed.

> **Note:** a dependency inside your own organisation is better handled as source control: one repository or shared CI, where a breaking change and the update of its callers can be one reviewed change. Move code in-house before you add a cross-team version dance. The Version control section covers monorepos.

## The diamond

The classic failure needs three layers. Your app uses `lib-a` and `lib-b`; both use `lib-base`. They are separate projects and upgrade on their own schedule.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 250" role="img" aria-label="A diamond dependency. Your app depends on lib-a and lib-b. Lib-a needs lib-base 1.x and lib-b needs lib-base 2.x. A conflict node between the two base versions shows that a build that can hold only one version cannot satisfy both.">
    <defs><marker id="dnet-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M310 54L215 100" marker-end="url(#dnet-head)" />
    <path class="edge" d="M390 54L485 100" marker-end="url(#dnet-head)" />
    <path class="edge" d="M175 144V190" marker-end="url(#dnet-head)" />
    <path class="edge" d="M525 144V190" marker-end="url(#dnet-head)" />
    <text class="edge-label" x="232" y="172">wants 1.x</text>
    <text class="edge-label" x="582" y="172">wants 2.x</text>
    <g class="node node--proc"><rect x="275" y="10" width="150" height="44" rx="8" /><text x="350" y="32">your app</text></g>
    <g class="node node--proc"><rect x="100" y="100" width="150" height="44" rx="8" /><text x="175" y="122">lib-a</text></g>
    <g class="node node--proc"><rect x="450" y="100" width="150" height="44" rx="8" /><text x="525" y="122">lib-b</text></g>
    <g class="node node--muted"><rect x="100" y="190" width="150" height="44" rx="8" /><text x="175" y="212">lib-base 1.x</text></g>
    <g class="node node--muted"><rect x="450" y="190" width="150" height="44" rx="8" /><text x="525" y="212">lib-base 2.x</text></g>
    <g class="node node--call"><rect x="300" y="190" width="100" height="44" rx="8" /><text x="350" y="212">conflict</text></g>
  </svg>
  <figcaption>Neither lib-a nor lib-b is wrong; only the person who uses both can see the problem</figcaption>
</figure>

The person who finds it is you, and you know neither project well. Whether it is a conflict at all depends on the language:

| Ecosystem | What happens with two versions of one package |
|---|---|
| Python | one version per environment: a real conflict, the resolver fails or you pick a side |
| C and C++ | one definition per symbol: two versions in one binary break the language rules and give undefined behaviour |
| Java and JVM | one version on the classpath by default; build tools pick one (Maven: nearest to your project, Gradle: highest); **shading** can rename a copy into a private namespace |
| npm | nested `node_modules`: both versions can exist, at the price of size and of types that look equal but are not |
| Go | different major versions have different import paths (`/v2`), so they can live side by side; minor versions are merged into one |
| Rust (Cargo) | several semver-incompatible versions can coexist, one per compatible range |

## Ways out

When the diamond bites, you have a short list, roughly in order of preference:

1. **Move versions.** Find a release of `lib-a` that accepts `lib-base` 2, or hold `lib-b` back to a release that still uses 1.x. This is what the version resolver does for you when it can.
2. **Ask upstream.** Open an issue or a pull request that widens the version range. Often the code works and only the declared range is too narrow.
3. **Override locally.** Most tools let you force one version (`overrides` in npm, `replace` in Go, `[patch]` in Cargo, constraints in pip). Then **your tests** are the only proof that it works.
4. **Patch or fork.** Last resort: you now own a copy and must keep merging upstream. Send the change upstream, or you carry it forever.
5. **Drop a dependency.** If one library causes repeated conflicts for a small benefit, replace it.

## Before you add one

Adding a dependency is nearly free on day one and costs something every month after. Ask these questions before you merge the line that adds it:

| Question | Why it matters |
|---|---|
| Does it have tests, and do they pass? | no tests means every upgrade is a gamble |
| Who maintains it, and how many people? | one tired volunteer is a different risk from a foundation or a company |
| How often does it break its users? | read the changelog and the issue tracker, not only the README |
| What does it promise to keep stable? | a documented API and deprecation policy, or "anything may change" |
| How much of it do you really use? | ten lines of your own code can beat a library with 40 transitive packages |
| Who will upgrade it, and when? | a dependency without an owner on your side becomes a fire drill later |

Give each important dependency a named owner on your team, just like a service. At Google, a package that one engineer copied into `third_party` for a demo became critical for thousands of projects while its two owners had long moved on; the first upgrade then came with a security deadline and a long backlog of changes at once. Plain ownership avoids that story. The security side of the decision (typosquatting, hijacked maintainers, the xz backdoor) is in [Dependencies]({{ site.baseurl }}{% link _ctr/12-04-dependencies.md %}) of the container course; this section is about the version side.

> **Key idea:** your dependencies form a network, not a list, and conflicts hide where two branches meet. Prefer less network, give every dependency an owner, and decide at "add" time what upgrading it will cost.
