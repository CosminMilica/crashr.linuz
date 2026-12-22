---
title: "Hard privacy"
order: 5
level: new-directions
summary: "Privacy tools meet real people: ten users with different opponents and stakes, why encryption alone is not enough, the rise and fall of crypto-phone networks (EncroChat, Sky ECC, ANOM), and the human side of whistleblowing."
topics: ["opsec", "crypto phones", "anonymity set", "whistleblowing"]
takeaways:
  - "Who you talk to shows through even when the content is encrypted, so hide the pattern as well as the message."
  - "Using a special tool is itself a signal; what matters is how many innocent people in that country use the same one."
  - "Closed crypto-phone networks are single points of failure, and ANOM showed a secure device can be sold by the police."
  - "Design from four differences: opponent intensity, incentives, the threshold of proof and the cost of failure."
  - "For journalists and sources the hard part is people, trust and training, not software."
---

## Encryption is not the whole problem

Even if you never post a thought online, who you talk to shows through: likes, contact lists and traffic data map your social graph (see [Traces & graphs]({{ site.baseurl }}{% link _sec/11-04-traces-and-graphs.md %}) and [The anonymity gap]({{ site.baseurl }}{% link _sec/11-06-anonymity-gap.md %})). That hurts people in conflict with authority, and anonymity is a normal tool of a free society: anonymous student feedback, anonymous refereeing, a cash-bought health test, a new political or religious movement that grows before it goes public. The book treats privacy and free speech as linked rights, and whistleblowers as people the law should protect.

Before technology, two people could walk out of earshot and leave no evidence of what was said, so most talk was **deniable**. Electronic communication removes that option. The book makes the problem concrete with ten people:

| Who | Problem | What makes it hard |
|---|---|---|
| missionary | talk to converts in a country that punishes apostasy | some "converts" are police; he cannot train them |
| parent | a ten-year-old told to stay anonymous online | most of the work is education, not tools |
| psychotherapist | patients now come by video call | privacy must not scare the patient |
| rights worker | organise unions under police harassment | she protects others who are not yet known |
| bank analyst | research a takeover target unseen | rivals, not states; losing money, not life |
| gay man in a hostile state | reach content and people safely | a capital offence; raids |
| magistrate | a tip line when some staff are mafia | traitors on the server side |
| people-smuggler | coordinate across borders | intelligence agencies; seized phones |
| journalist | receive a leak from a source the state will hunt | trust, training, mole hunts |
| candidate | defend a campaign of volunteers | careless insiders, family accounts |

The cases differ in four ways, and your design must start from them:

- **Intensity:** sporadic interest or a capable, motivated opponent.
- **Incentives:** some protect other people, one protects only himself, some must fear dishonest insiders and some only careless ones.
- **Threshold:** a conviction needs proof beyond reasonable doubt; mere suspicion can ruin a person in a hostile state.
- **Cost of failure:** a little money, a career, or a life.

Hiding the message is not enough, because **use of the tool is itself a signal**. If a missionary tells converts to install an obscure secure app, a national firewall can flag everyone who runs it. What matters is how many *innocent* people in that country use the same app: a small crowd means a small anonymity set, and police can simply knock on every door. His traffic must look ordinary.

## Crypto phones and their cycle

People under serious surveillance learned that even Signal or WhatsApp ([Signal]({{ site.baseurl }}{% link _sec/20-02-signal.md %})) does not cover what is found on a phone if one member of the group is arrested, and that every phone also used to chat with relatives helps map the network. So a market grew for **crypto phones**: locked-down handsets with no app store, often with camera, microphone and GPS removed, immune to standard forensic kiosks, tied to a closed network where users are identified by an ID rather than a number. Prices ran to a thousand euros or more per handset plus a similar subscription. Customers include spies, cryptocurrency operators and dissidents, and also drug dealers and money launderers. Network effects apply even to covert communities: a group needs everybody on the same system.

The pattern, the book notes, is that one system becomes the favourite, ever more of its users are police targets, and then it is taken down:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 170" role="img" aria-label="Timeline of crypto-phone takedowns. 2016: Ennetcom, servers in Canada, raided. 2017: PGP Safe, four arrests. 2018: Phantom Secure shut by US, Australian and Canadian authorities. 2020: EncroChat's server hacked by French and Dutch police, who read messages live. 2021: Sky ECC dismantled, and the FBI reveals ANOM, a platform it had secretly run.">
    <defs><marker id="phones-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M10 44H748" marker-end="url(#phones-head)" />
    <text class="edge-label" x="68" y="26">2016</text>
    <text class="edge-label" x="222" y="26">2017</text>
    <text class="edge-label" x="376" y="26">2018</text>
    <text class="edge-label" x="530" y="26">2020</text>
    <text class="edge-label" x="684" y="26">2021</text>
    <g class="node node--muted"><rect x="4" y="70" width="128" height="44" rx="8" /><text x="68" y="92">Ennetcom</text></g>
    <g class="node node--muted"><rect x="158" y="70" width="128" height="44" rx="8" /><text x="222" y="92">PGP Safe</text></g>
    <g class="node node--muted"><rect x="312" y="70" width="128" height="44" rx="8" /><text x="376" y="92">Phantom</text></g>
    <g class="node node--call"><rect x="466" y="70" width="128" height="44" rx="8" /><text x="530" y="92">EncroChat</text></g>
    <g class="node node--call"><rect x="620" y="70" width="128" height="44" rx="8" /><text x="684" y="92">Sky, ANOM</text></g>
    <text class="edge-label" x="68" y="140">raid</text>
    <text class="edge-label" x="222" y="140">arrests</text>
    <text class="edge-label" x="376" y="140">shut down</text>
    <text class="edge-label" x="530" y="140">live malware</text>
    <text class="edge-label" x="684" y="140">sting</text>
  </svg>
  <figcaption>Every market leader so far has fallen; the later cases were not raids but operations inside the system</figcaption>
</figure>

*Update since 2020:* the book's last case, **EncroChat**, was an Android-based service whose server French and Dutch police compromised in 2020, pushing malware to the handsets (the book counts about 50,000 devices) so messages were copied as they were typed; the operators warned users in June 2020, and hundreds of arrests followed across Europe. In 2021 authorities in Belgium, France and the Netherlands took down **Sky ECC**. Then the FBI, with the Australian Federal Police, revealed **ANOM**, a "secure" phone company they had secretly run themselves, distributed through criminal contacts; it led to hundreds of arrests worldwide. Courts in several countries then fought over this evidence: was it *interception* or a search of stored data, was the hacking lawful across borders, and how much may the defence learn about the method when a government keeps it secret? Many courts have so far allowed the material, but the arguments about fair trial and disclosure continue.

The lessons for a defender:

- **A closed system is a single point of failure.** Whoever controls the server controls everyone's secrets, and the vendor's customer base is a magnet for investigators.
- **You cannot audit your vendor's loyalty.** ANOM shows that "secure device" can mean "device sold by the police".
- **Policing uses the same pattern both ways.** A magistrate like the book's Graziano can run protected channels for informants, and in the 1990s the IRA's use of PGP made it easy for informers to report to handlers; the same tools serve both sides.

> **Note:** this is about *threat modelling*, not about picking a brand. For most people at risk, the safest choice is an ordinary, widely used app with disappearing messages, plus discipline about devices, SIMs and who is told what.

## Social support: the human side

A journalist who is approached by a source in government has the hardest task. When the story runs, a mole hunt starts, and the source will be hunted by police and intelligence staff.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 150" role="img" aria-label="A band showing how many people could have leaked the story. Size one: no anonymity, the source needs support. Around ten: plausible deniability, prepare for interrogation, assume all ten are compromised. A hundred or more: real anonymity, so technical protection matters.">
    <rect class="band" x="0" y="4" width="240" height="142" rx="10" />
    <rect class="band" x="250" y="4" width="240" height="142" rx="10" />
    <rect class="band" x="500" y="4" width="240" height="142" rx="10" />
    <text class="band-label" x="16" y="22">1 suspect</text>
    <text class="band-label" x="266" y="22">about 10 suspects</text>
    <text class="band-label" x="516" y="22">100 or more</text>
    <g class="node node--call"><rect x="20" y="40" width="200" height="40" rx="8" /><text x="120" y="60">no anonymity</text></g>
    <g class="node node--proc"><rect x="270" y="40" width="200" height="40" rx="8" /><text x="370" y="60">deniability</text></g>
    <g class="node node--ok"><rect x="520" y="40" width="200" height="40" rx="8" /><text x="620" y="60">anonymity</text></g>
    <text class="edge-label" x="120" y="108">give support</text>
    <text class="edge-label" x="370" y="108">rehearse questions</text>
    <text class="edge-label" x="620" y="108">tools and training</text>
  </svg>
  <figcaption>The size of the group who could have leaked decides what kind of help is useful</figcaption>
</figure>

Most of what a journalist must do is about people, not software:

- **Trust runs both ways.** The journalist has to judge the source: is there a real story, why now, is it a semi-authorised leak, or a provocation meant to discredit the paper? Is the source vulnerable and in need of emotional support? Can the story be proved enough to survive a libel suit?
- **Meet in person early**, if you can. If the source may be targeted but could stay anonymous, a **burner phone** gives a contact chain independent of home and work devices. If only about ten people could have leaked, assume all ten will have every known device examined by tea-time.
- **Training matters more than a tool.** Since the Snowden disclosures many news organisations published PGP keys, Signal numbers and **SecureDrop**, a system for uploading files anonymously; sources reach it through **Tor** and often from **Tails**, a live operating system that leaves no trace on the computer ([Tor]({{ site.baseurl }}{% link _sec/20-03-tor.md %})). A study the author co-wrote found such channels are hard to use and that papers rarely explain the hazards. *Update:* SecureDrop is maintained by the Freedom of the Press Foundation, and the Tails project merged into the Tor Project in 2024.
- **Documents betray their origin.** Colour printers embed tiny machine-identification dots (see [Marks & watermarks]({{ site.baseurl }}{% link _sec/24-07-marks-and-watermarks.md %})); they helped investigators trace Reality Winner, who leaked a document about Russian interference in the 2016 election, and who received a 63-month sentence.
- **Most whistleblowers are in a set of size one**, and their disclosures are about fraud and abuse, not state secrets. The book recalls that whistleblowers stop more serious fraud than auditors or regulators ([Fraud & insiders]({{ site.baseurl }}{% link _sec/02-06-fraud-and-insiders.md %})). What they need first is support: when several women spoke out about Harvey Weinstein, dozens more followed.

Support shapes the other cases as well. A therapist cannot open a first session with a lecture on opsec; advice has to be drip-fed. For a child, calm and understanding beat rules. And a rights worker is both a receiver of support, from overseas NGOs, and a giver of it, to recruits.

> **Key idea:** privacy tools only work inside a threat model of who the opponent is, how many people look like you, and what happens if you fail. The hardest part is people and trust, and any closed secure-communications network is a single point of failure.
