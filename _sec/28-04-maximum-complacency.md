---
title: "Maximum complacency"
order: 4
level: assurance
summary: "The economics of certification games: the Lerner-Tirole model, why owners pick the laziest certifier, certificates as liability shields, adverse selection (Trust-e), and the next steps from the EU, UK, US and insurers."
topics: ["certification games", "liability shield", "EU Cybersecurity Act", "IoT labels"]
takeaways:
  - "When the product owner picks and pays the certifier, forum shopping makes maximum complacency win."
  - "Competition improves quality only in special cases, such as NGOs certifying sustainability or elite universities."
  - "A certificate is a liability shield: Bob argues he met the standard, so everyone does the minimum."
  - "A cheap voluntary seal attracts the weak and can become a negative signal, as with Trust-e."
  - "Newer schemes judge process, updates and outside scanning (PSTI, EUCC, Bitsight), but each can be gamed too."
---

## Certification is a game

Choosing a standard is a strategic choice, not only a technical one. A bright teenager picks between a top university (risk a poor degree) and a local college (be a star); a startup between a business angel and a big-name fund; an IT vendor between certifiers. Even states play: large online firms put their EU headquarters in Ireland because of its light privacy regime and low taxes.

The most influential model comes from Josh Lerner and Jean Tirole, whose 2006 paper studies **forum shopping** (Tirole won the 2014 Nobel prize for work on market power and regulation). It is a three-stage game:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 254" role="img" aria-label="The three-stage certification game. Stage one: the sponsor, usually the vendor, selects a certifier and shops for an easy one. Stage two: the certifier studies the product and may demand changes or just sign off. Stage three: the users decide whether to buy and whether auditors accept the certificate. In most cases the owner seeks a single endorsement and resists changes, the principle of maximum complacency.">
    <defs><marker id="cplc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M202 42H278" marker-end="url(#cplc-head)" />
    <path class="edge" d="M482 42H558" marker-end="url(#cplc-head)" />
    <path class="edge" d="M380 66V108" stroke-dasharray="6 5" marker-end="url(#cplc-head)" />
    <text class="edge-label" x="240" y="30">picks</text>
    <text class="edge-label" x="520" y="30">cert.</text>
    <text class="edge-label" x="432" y="92">changes?</text>
    <g class="node node--proc"><rect x="0" y="20" width="200" height="44" rx="8" /><text x="100" y="42">1 sponsor</text></g>
    <g class="node node--call"><rect x="280" y="20" width="200" height="44" rx="8" /><text x="380" y="42">2 certifier</text></g>
    <g class="node node--muted"><rect x="560" y="20" width="200" height="44" rx="8" /><text x="660" y="42">3 users</text></g>
    <g class="node node--ok"><rect x="280" y="110" width="200" height="44" rx="8" /><text x="380" y="132">better product</text></g>
    <text class="edge-label" x="100" y="92">shops for the</text><text class="edge-label" x="100" y="112">easy ride</text>
    <text class="edge-label" x="660" y="92">buy, or auditors</text><text class="edge-label" x="660" y="112">accept it</text>
    <text class="edge-label" x="380" y="190">Usual outcome: the owner wants one endorsement and resists changes.</text>
    <text class="edge-label" x="380" y="214">Competition improves quality only in special cases.</text>
  </svg>
  <figcaption>The principle of maximum complacency: certifiers compete for sponsors, so the dashed path rarely happens</figcaption>
</figure>

In most cases **maximum complacency** wins: the owner wants a single endorsement and resists attempts to make the product better. Competition between certifiers improves quality only under special conditions:

| Case | Why competition works |
|---|---|
| NGOs competing to certify sustainable products | the certifier cares more about the outcome than the sponsor does, and no single sponsor controls the property being certified |
| elite universities | students have no market power, and employers pay a premium for good graduates, so Cambridge, Oxford and MIT compete on quality |

## A bigger ecosystem

Real markets have more actors than sponsor, certifier and user, and the games get worse.

- **Standards and patent pools.** Customers want a standard and tests for their auditors, and a second supplier. Inventors pile in; firms bargain over royalty shares, and the result is often an insecure, hard-to-fix standard (the book's example is smart meters, see [Meters gone wrong]({{ site.baseurl }}{% link _sec/14-03-meters-gone-wrong.md %})). Pools can become cartels that keep out entrants. The book also criticises the mobile industry's **NESAS** scheme, where the vendor pays for an assessment that takes only a few days.
- **Four kinds of party.** The *relying parties* (those hurt if it's hacked) may be customers, insurers or the public. The *sponsors* may be vendors, customers or trade bodies. The *testers* compete on price or quality, and so do the *accreditors* who license them. You sometimes see competition over "who certifies the certifiers".

### The certificate as a liability shield

Take Alice, who sells a product to Bob's Bank, with a certificate from Charlie the certifier. Dorothy, a Bob customer, defrauds Eve and disappears. Eve sues Bob for her money. Bob argues that he met industry standards, so he was not negligent, and that argument is stronger if Charlie signed off. Charlie's real role is not technical authority but **liability shield**. So Alice does as little as Charlie requires, and Charlie competes with other certifiers: a race to the bottom. The payment card brands' response was to create PCI to take Charlie's role, and PCI shifts liability onto merchants more than banks (see [Who pays]({{ site.baseurl }}{% link _sec/12-11-who-pays.md %})).

Lobbying can turn a certificate into a tax: EU rules give special force to signatures made with certified devices, and online signature services such as Docusign lobbied their way in. The ultimate effect, the book says, is not security but a fee; in some countries a tax return must be signed through such a service, adding to your accountant's bill.

### Should certification be voluntary?

Ben Edelman studied the **Trust-e** web-site seal and found that certified sites were more likely to try to install malware than uncertified ones. This is **adverse selection**: a voluntary, cheap seal with a low technical bar attracts the weak, while well-known brands don't bother, so the seal becomes a *negative* signal. Yet industry lobbies that talk of cutting red tape rarely want a standard or agency abolished; they try to capture it, because regulation is both a moat against startups and a liability shield.

## Next steps

The book's last look at evaluation covers where policy was heading in 2020. Where things stand now:

| Who | What | Status |
|---|---|---|
| **EU** | Cybersecurity Act (2019/881) gives ENISA a permanent mandate and sets up a certification framework with three assurance levels: basic (vendor self-assessment), substantial and high (the old EAL4-and-above kit). It covers services and processes as well as products | the first scheme, **EUCC** (based on the Common Criteria), was adopted in 2024 and applies since February 2025; see [Grading HSMs]({{ site.baseurl }}{% link _sec/18-03-grading-hsms.md %}) |
| **EU** | the Cyber Resilience Act, security rules for products with digital elements | in force since late 2024, with obligations phasing in over 2026 and 2027; see [Hostile hands]({{ site.baseurl }}{% link _sec/14-01-hostile-hands.md %}) |
| **UK** | GCHQ withdrew from the Common Criteria in 2019; it had concluded the criteria were neither necessary nor sufficient. Own product scheme CPA exists, but used mainly for smart meters. Policy moved to **process** | **PSTI** rules for consumer connected products in force since April 2024: no universal default passwords, a vulnerability-reporting contact, a stated support period |
| **US** | voluntary label for connected consumer products, the FCC **Cyber Trust Mark** | approved in 2024; voluntary, so its reach depends on how many makers sign up |
| **ETSI** | EN 303 645, baseline for consumer IoT (no default passwords, updates, a vulnerability policy) | the European standard behind several national rules |

### Process instead of product

The UK's **Cyber Essentials** is a basic scheme, with a low-cost validated self-assessment, aimed at small firms and mandatory for some government suppliers. The book's first certified customers were big banks and telecoms who wanted every tassel on their due diligence. **ISO 27001** (security management) is expensive and, in the book's view, as useless as the CC: auditors rely on what firms tell them, and most big breaches hit firms that held it. Ask: why should a small business pay tens of thousands for it, unless it needs a government contract?

### Rating firms from outside

A private answer is the security rating. **Bitsight** works like a commercial version of an intelligence agency's internet-scanning tools: it scans a firm's visible servers for unpatched systems and signs of compromise, and gives a single score. Cyber insurers, whose profits were being squeezed, adopted it instead of long questionnaires. It fits the Lerner-Tirole model: the rating firm gains from staying ahead of competitors, like an elite university. The book notes a side effect: a deliberately vulnerable capture-the-flag target in your IP range can drop your score by over 10 percent, so firms stopped sponsoring school contests. Outside-in scan ratings from several vendors are now common in insurance underwriting and supplier checks (see [Incentives & monopoly]({{ site.baseurl }}{% link _sec/08-01-incentives.md %})).

> **Note:** later in this section: reliability growth, hostile review and open source show how to measure dependability while a product is changing, which static certificates can't do.

> **Key idea:** when the owner picks and pays the certifier, certification drifts to maximum complacency and the certificate becomes a liability shield, not a quality signal. Newer schemes put their weight on process, updates and outside measurement, but each can be gamed too, so ask who benefits from the stamp.
