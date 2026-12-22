---
title: "PKI & topology"
order: 9
level: network-attack
summary: "How certificate authorities got into every browser, why governments want them, open versus closed PKI, the trust problems of web PKI and what fixed some of them, and how network topology shapes resilience and surveillance."
topics: ["certificate authorities", "PKI", "revocation", "network topology"]
takeaways:
  - "Web PKI is only as strong as the weakest of the hundred-plus CAs everyone trusts; DigiNotar's hack spied on Iranian Gmail users."
  - "Open PKI lets every CA vouch for every name; if governments may attack you, keep the PKI closed with your own CA."
  - "Fixes sit outside the CA: Certificate Transparency, browser distrust and ACME-automated certificates with shrinking lifetimes."
  - "Watch CT logs for your domains, publish a CAA record and automate renewal before lifetimes shrink further."
  - "Scale-free networks survive random failure but split when hubs go; cells limit what one arrest exposes."
---

## How CAs got into your browser

The pioneers of public-key crypto pictured **certificates** binding keys to the names of people, firms and devices (see [Certificates & TLS]({{ site.baseurl }}{% link _sec/05-07-certificates-and-tls.md %})). They expected governments or phone companies to issue them, but those were too slow. In the dotcom boom, entrepreneurs set up **certification authorities** (CAs), and Microsoft and Netscape built their root keys into browsers. A gold rush and a wave of mergers followed, as investors dreamed that every toaster would need a paid certificate to talk to the fridge.

Then governments wanted their own roots in the browsers. Once people moved to webmail over TLS, an agency that controlled a trusted CA could issue a certificate for `www.gmail.com` with its own key and sit in the middle of a target's connection. Deciding whose root to trust became political: at a 2011 conference, Anderson asked Mozilla why a Firefox update had put back a Turkish state root he had removed, and an audience member loudly objected to calling the agency behind it an intelligence organisation.

| Case | What happened | Lesson |
|---|---|---|
| **Comodo** (2011) | an attacker got certificates for big sites through a reseller | the CA said it revoked them all, and survived |
| **DigiNotar** (2011) | a Dutch CA was hacked and issued certificates for Google domains, used to spy on about 300,000 Gmail users in Iran, whose government couldn't get its own root into browsers | browsers removed its roots, and it went bankrupt; Dutch government services that used it had to scramble |
| **Thailand** (2014) | after the coup, the state's root was trusted by Windows but not by other platforms | surveillance had to use other methods against Mac users |
| **Kazakhstan** (2019) | citizens were told to install a state root | browsers blocked that root even when users installed it |

Since DigiNotar, the **root programmes** of the browser and OS vendors have kept tightening the rules and audits for CAs, and removal from the trust store is now their main sanction.

## Open and closed PKI

"Public key infrastructure" can mean two things:

| | **Open PKI** ("public (key infrastructure)") | **Closed PKI** ("(public key) infrastructure") |
|---|---|---|
| who relies on it | any application that comes along | one system or organisation |
| example | the web's CAs | a firm's internal CA for its VPN, its devices or its code signing |
| risk | every CA can vouch for every name, and some can be coerced | smaller, under your control |

If government agencies are likely to attack your service, keep the PKI **closed**, with the CA on your own premises, so that any warrant has to come to you. The book advises firms whose software runs on millions of machines to sign their updates with a **private CA**.

PKI also inherits the naming problems of distributed systems (see [Names & identity]({{ site.baseurl }}{% link _sec/07-06-names-and-identity.md %})): names are hard, and the more applications rely on one certificate, the shorter its useful life. Drop names you don't need: instead of one certificate saying "this key is Alice's" and another saying "Alice may administer x.example.com", say directly "this key may administer x.example.com".

That is part of the **one key or many** debate. One credential for everything is convenient, but you don't want to buy a sandwich with the key that can remortgage your house, especially when a device can show you one message and sign another. The X.509 standards started from the opposite view: they were designed as an electronic phone book, assuming one unique name and one key per person in a single open PKI.

## Why web PKI is fragile

| Problem | Effect |
|---|---|
| **too many roots** | browsers and operating systems ship over a hundred roots; deleting one by hand is hard (Firefox used to restore removed roots on update, and Windows doesn't let you delete its roots at all, only mark them untrusted) |
| **sloppy certificates** | firms run sites on expired certificates or ones issued to a contractor's name, so users learned to click through warnings. Browsers have since made the warnings much harder to bypass |
| **weak checks** | a CA is an authority neither on company names nor on DNS names; it mostly checks that the applicant controls the domain, by email or by a challenge file on the website. **Extended validation** checks more but isn't foolproof, and browsers stopped showing it specially around 2019, after research found nobody noticed |
| **no liability** | CAs' practice statements disclaim almost all liability |
| **revocation** | certificate revocation lists grew huge and slow to download; the online status protocol OCSP followed, but it fails open when unreachable and tells the CA which sites you visit |

Behind it all is **security economics**. In the 1990s, SSL beat a heavier protocol called SET because it was easier for developers; the costs of managing trust were dumped on users, who can't cope, and most CA engineering since has been catching up.

## Lifetimes, Let's Encrypt and transparency

In 2020 the book named three big issues. Each moved on:

**Certificate lifetimes.** Shorter certificates limit the damage of a mis-issued or stolen certificate and make revocation matter less:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 100" role="img" aria-label="Maximum lifetime of publicly trusted web certificates over time: about 8 years early on, 39 months from 2015, 825 days from 2018, 398 days from 2020, 200 days from March 2026, then on the agreed schedule 100 days from 2027 and 47 days from 2029.">
    <defs><marker id="pki-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M98 30H108" marker-end="url(#pki-head)" />
    <path class="edge" d="M206 30H216" marker-end="url(#pki-head)" />
    <path class="edge" d="M314 30H324" marker-end="url(#pki-head)" />
    <path class="edge" d="M422 30H432" marker-end="url(#pki-head)" />
    <path class="edge" d="M530 30H540" marker-end="url(#pki-head)" />
    <path class="edge" d="M638 30H648" marker-end="url(#pki-head)" />
    <g class="node node--muted"><rect x="2" y="10" width="96" height="40" rx="8" /><text x="50" y="30">8 years</text></g>
    <g class="node node--muted"><rect x="110" y="10" width="96" height="40" rx="8" /><text x="158" y="30">39 mo</text></g>
    <g class="node node--muted"><rect x="218" y="10" width="96" height="40" rx="8" /><text x="266" y="30">825 d</text></g>
    <g class="node node--proc"><rect x="326" y="10" width="96" height="40" rx="8" /><text x="374" y="30">398 d</text></g>
    <g class="node node--ok"><rect x="434" y="10" width="96" height="40" rx="8" /><text x="482" y="30">200 d</text></g>
    <g class="node node--call"><rect x="542" y="10" width="96" height="40" rx="8" /><text x="590" y="30">100 d</text></g>
    <g class="node node--call"><rect x="650" y="10" width="96" height="40" rx="8" /><text x="698" y="30">47 d</text></g>
    <text class="edge-label" x="50" y="78">early</text>
    <text class="edge-label" x="158" y="78">2015</text>
    <text class="edge-label" x="266" y="78">2018</text>
    <text class="edge-label" x="374" y="78">2020</text>
    <text class="edge-label" x="482" y="78">2026</text>
    <text class="edge-label" x="590" y="78">2027</text>
    <text class="edge-label" x="698" y="78">2029</text>
  </svg>
  <figcaption>Maximum certificate lifetime: 200 days is the limit today; 100 and 47 days are already agreed</figcaption>
</figure>

In 2020 Apple forced the 398-day limit by refusing longer certificates on its devices. *Update:* in 2025 the CA/Browser Forum voted for the steps above, ending at 47 days in 2029, with re-use of domain validation cut to 10 days. Only automated renewal can keep up. The book's warning still applies: industrial and IoT devices that can't renew certificates fall further behind.

**Let's Encrypt.** Getting a certificate used to mean shopping, proving domain control, installing and testing by hand. The nonprofit ISRG made certificates free and fully automatic in 2015, through the **ACME** protocol (RFC 8555), which commercial CAs now use too. It issued its billionth certificate in February 2020, was already the largest CA, and runs with no manual override, so it can't quietly be made to issue a certificate. The share of browser connections in plain HTTP fell from about 60% to about 20% in its first four years. Its scale cuts both ways: in March 2020 a bug forced it to replace 3 million certificates. *Update:* it now serves several hundred million websites, and over 90% of page loads in Chrome use HTTPS. It shut down its OCSP service in 2025 in favour of revocation lists, for privacy and simplicity; browsers push compact revocation data to clients themselves (Chrome's CRLSets, Firefox's CRLite).

**Certificate Transparency** (CT). After Comodo and DigiNotar, Google started public, append-only logs of certificates in 2013. CT exposed Symantec issuing certificates for domains, including Google's own, without the owners knowing, and Chrome required CT for all new certificates from 2018. Domain owners can watch the logs for certificates they never asked for.

*Updates since 2020:*

- **Distrust as the sanction.** After years of compliance failures and slow incident responses, Chrome stopped trusting new **Entrust** certificates issued after October 2024, and Mozilla and Apple followed. A large commercial CA lost its web business, as Symantec's had in 2018.
- **Post-quantum.** Major browsers have used a hybrid X25519 plus ML-KEM key exchange by default since 2024 (see [Strength & quantum]({{ site.baseurl }}{% link _sec/05-09-strength-and-quantum.md %})). That protects recorded traffic against a future quantum computer; post-quantum *signatures* in certificates are harder, because they are much larger, and were not in general use on the web in 2026.

> **Note:** your certificate is only as safe as the weakest CA every browser trusts. Watch CT logs for your domains, publish a **CAA** DNS record naming the CAs allowed to issue for you, and automate renewal before the lifetimes shrink further.

## Topology

The **topology** of a network, who connects to whom, is part of its security architecture:

| Network | Shape | Where the protection sits |
|---|---|---|
| **electricity utility** | islands of dozens to hundreds of devices in substations, each on a trusted LAN | a specialised firewall and VPN link from each island to the control centre |
| **cloud provider** | tens of thousands of machines in a data centre | certificate hierarchies, issued by the provider and its tenants, decide which VMs and containers may talk; network location grants nothing; front-end systems absorb DDoS |
| **classified government network** | large trusted networks at a given level, with separate LANs in buildings | physical separation, guards and diodes between levels |

*Update:* the cloud pattern has spread inside ordinary firms as **microsegmentation** and **service meshes**: each workload gets a short-lived certificate as its identity, and mutual TLS plus policy decides which service may call which (see workload identities in [Names & identity]({{ site.baseurl }}{% link _sec/07-06-names-and-identity.md %})).

### Hubs and cells

Topology matters just as much in **social networks**, where the nodes are people and the links are who knows whom. Such graphs are often **scale-free**: most nodes have few links and a few hubs have very many. Analysis of these graphs helps explain how diseases, crime, new technology and even macro viruses spread through address books.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 236" role="img" aria-label="Left: a network of ten people held together by two hubs, each linked to four others and to each other; losing any one ordinary person leaves it connected. Right: the same people after the two hubs are removed; the eight others are now isolated islands.">
    <text class="edge-label" x="180" y="14">hubs hold it together</text>
    <text class="edge-label" x="580" y="14">remove 2 hubs: 8 islands</text>
    <path class="edge" d="M120 125H260M120 125L45 65M120 125L45 185M120 125V45M120 125V210M260 125L335 65M260 125L335 185M260 125V45M260 125V210" />
    <g class="node node--proc"><rect x="30" y="54" width="30" height="22" rx="6" /></g>
    <g class="node node--proc"><rect x="30" y="174" width="30" height="22" rx="6" /></g>
    <g class="node node--proc"><rect x="105" y="34" width="30" height="22" rx="6" /></g>
    <g class="node node--proc"><rect x="105" y="199" width="30" height="22" rx="6" /></g>
    <g class="node node--proc"><rect x="320" y="54" width="30" height="22" rx="6" /></g>
    <g class="node node--proc"><rect x="320" y="174" width="30" height="22" rx="6" /></g>
    <g class="node node--proc"><rect x="245" y="34" width="30" height="22" rx="6" /></g>
    <g class="node node--proc"><rect x="245" y="199" width="30" height="22" rx="6" /></g>
    <g class="node node--call"><rect x="88" y="109" width="64" height="32" rx="8" /><text x="120" y="125">hub</text></g>
    <g class="node node--call"><rect x="228" y="109" width="64" height="32" rx="8" /><text x="260" y="125">hub</text></g>
    <g class="node node--proc"><rect x="430" y="54" width="30" height="22" rx="6" /></g>
    <g class="node node--proc"><rect x="430" y="174" width="30" height="22" rx="6" /></g>
    <g class="node node--proc"><rect x="505" y="34" width="30" height="22" rx="6" /></g>
    <g class="node node--proc"><rect x="505" y="199" width="30" height="22" rx="6" /></g>
    <g class="node node--proc"><rect x="720" y="54" width="30" height="22" rx="6" /></g>
    <g class="node node--proc"><rect x="720" y="174" width="30" height="22" rx="6" /></g>
    <g class="node node--proc"><rect x="645" y="34" width="30" height="22" rx="6" /></g>
    <g class="node node--proc"><rect x="645" y="199" width="30" height="22" rx="6" /></g>
    <g class="node node--muted"><rect x="488" y="109" width="64" height="32" rx="8" /><text x="520" y="125">gone</text></g>
    <g class="node node--muted"><rect x="628" y="109" width="64" height="32" rx="8" /><text x="660" y="125">gone</text></g>
  </svg>
  <figcaption>Scale-free networks shrug off random failures but fall apart when the few hubs are targeted</figcaption>
</figure>

- **Resilient to random failure.** Losing a random node almost never matters, and the hubs make the network easy to navigate.
- **Fragile under targeted attack.** Remove the few well-connected nodes and the network splits. Tyrants knew this long before the maths: kill or jail the organisers, the gentry or the intellectuals, and the rest can't coordinate.
- **Surveillance follows the hubs.** Traffic analysis of a few well-connected organisers reveals a surprising share of a movement's members (see [Traces & graphs]({{ site.baseurl }}{% link _sec/11-04-traces-and-graphs.md %})). That is why revolutionaries have long organised in **cells**, where each member knows only a few others and one arrest exposes little.

The same logic applies to your own infrastructure: a few hubs (an identity provider, a CA, a DNS provider, a VPN concentrator) make it efficient, and an attacker's best targets.

> **Key idea:** web PKI is only as strong as the weakest of the hundred-plus CAs everyone trusts, so the fixes are outside checks (Certificate Transparency, browser distrust) and automation (free certificates with ever shorter lives). Topology decides what fails: networks built around hubs survive accidents but not an opponent who goes for the hubs.
