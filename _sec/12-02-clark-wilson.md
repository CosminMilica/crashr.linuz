---
title: "Clark-Wilson"
order: 2
level: banking
summary: "The Clark-Wilson integrity model, and how to design internal controls: dual control, functional separation, and prevent, detect, recover."
topics: ["Clark-Wilson", "separation of duties", "dual control", "audit"]
takeaways:
  - "Clark-Wilson protects integrity: constrained data may only be changed by trusted transformation procedures."
  - "Access is granted as triples (user, procedure, data item), and every procedure writes to an append-only log."
  - "It guarantees invariants like balanced books, not correctness: it will not stop a payment to the wrong account."
  - "Dual control has two people approve one action; functional separation gives them complementary steps."
  - "Use prevent, detect and recover as the three legs of controls, and keep the short list of people who must be trusted anyway."
---

## An integrity policy model

Banks ran double-entry systems for decades before anyone wrote down their security policy. In 1987 a computer scientist and an accountant, David Clark and David Wilson, did it. Where Bell-LaPadula (the Multilevel security section) protects secrets, **Clark-Wilson** protects **integrity**: some data may only be changed by a fixed set of trusted procedures.

| Term | Meaning | Banking example |
|---|---|---|
| **CDI**, constrained data item | data whose integrity the system guarantees | ledgers, account balances |
| **UDI**, unconstrained data item | anything not yet trusted | a paying-in slip, a web form |
| **TP**, transformation procedure | the only way to change a CDI; it keeps the CDIs valid | a transaction that keeps the books balanced |
| **IVP**, integrity verification procedure | checks that the CDIs are valid | "do the books balance?" |
| **audit trail** | a special append-only CDI | the log every TP writes to |

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 244" role="img" aria-label="An authenticated user may run a transformation procedure only if the triple of user, procedure and data is allowed. The procedure changes the constrained data items and writes to the append-only audit trail. Raw input, an unconstrained data item, becomes constrained only through an input procedure that checks it. An integrity verification procedure checks that the constrained data is valid.">
    <defs><marker id="cw-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 122H218" marker-end="url(#cw-head)" />
    <path class="edge" d="M380 122H458" marker-end="url(#cw-head)" />
    <path class="edge" d="M380 104L458 50" marker-end="url(#cw-head)" />
    <path class="edge" d="M141 207H218" marker-end="url(#cw-head)" />
    <path class="edge" d="M380 196L458 144" marker-end="url(#cw-head)" />
    <path class="edge" d="M672 122H612" marker-end="url(#cw-head)" />
    <text class="edge-label" x="180" y="112">allowed?</text>
    <text class="edge-label" x="420" y="134">changes</text>
    <text class="edge-label" x="398" y="64">logs</text>
    <text class="edge-label" x="180" y="197">enters</text>
    <text class="edge-label" x="446" y="196">certifies</text>
    <text class="edge-label" x="642" y="108">checks</text>
    <g class="node node--muted"><rect x="460" y="10" width="150" height="54" rx="8" /><text x="535" y="27">audit trail</text><text x="535" y="47">append-only</text></g>
    <g class="node node--proc"><rect x="1" y="95" width="140" height="54" rx="8" /><text x="71" y="112">user</text><text x="71" y="132">logged in</text></g>
    <g class="node node--proc"><rect x="220" y="95" width="160" height="54" rx="8" /><text x="300" y="112">TP</text><text x="300" y="132">transaction</text></g>
    <g class="node node--ok"><rect x="460" y="95" width="150" height="54" rx="8" /><text x="535" y="112">CDIs</text><text x="535" y="132">ledgers</text></g>
    <g class="node node--call"><rect x="674" y="95" width="85" height="54" rx="8" /><text x="716" y="112">IVP</text><text x="716" y="132">balance?</text></g>
    <g class="node node--muted"><rect x="1" y="180" width="140" height="54" rx="8" /><text x="71" y="197">UDI</text><text x="71" y="217">raw input</text></g>
    <g class="node node--proc"><rect x="220" y="180" width="160" height="54" rx="8" /><text x="300" y="197">input TP</text><text x="300" y="217">checks it</text></g>
  </svg>
  <figcaption>Trusted data changes only through certified procedures, and every change leaves a record</figcaption>
</figure>

Access is granted as **triples** (user, TP, CDI), an extension of the [access matrix]({{ site.baseurl }}{% link _sec/06-01-access-matrix.md %}) in which the "right" is a whole procedure rather than read or write. The nine rules, grouped:

| Rules | Say |
|---|---|
| validity | there is an IVP for every CDI; every TP keeps CDIs valid; only TPs change CDIs; only special TPs turn UDIs into CDIs |
| access | a user may run only the TPs on the CDIs that their triples allow; the triples must enforce **separation of duties**; users are authenticated before running a TP |
| audit | every TP writes enough to an append-only log to reconstruct what it did |
| administration | only security officers may change the lists of who may do what |

What the model does and does not do:

- **It keeps state.** Unlike Bell-LaPadula, it needs memory beyond the audit trail: a payment approved by one manager and waiting for the second has to be tracked somewhere.
- **It protects invariants, not correctness.** It guarantees the books balance. It does not stop you paying money into the wrong account.
- **It dodges the hard part.** Rule 5 demands "an appropriate separation-of-duty policy" and says nothing about what that is.

## Who decides the controls

In practice the big four audit firms fill the gap. A typical company keeps a checklist of about 300 internal controls, which grows after every incident and regulation. Many are compliance rituals, and some do harm: auditors kept pushing monthly password changes long after the evidence turned against them (see [Password advice]({{ site.baseurl }}{% link _sec/03-08-password-advice.md %}); current NIST SP 800-63B guidance says not to force periodic changes at all).

The rules that drive this spending:

| Rule | Where | Requires |
|---|---|---|
| **Sarbanes-Oxley** (SOX, 2002, after Enron) | US public companies | executives certify the accounts and answer for internal controls; auditors report "material weaknesses"; whistleblowers are protected |
| **Gramm-Leach-Bliley** (GLBA, 1999) | US financial firms | safeguards for customer information |
| **ISA 315** | auditors everywhere | assess the risk of a material misstatement, whether from error or fraud, and the controls around each significant account |
| **COSO**, **COBIT**, **ISO 27001** | frameworks | a risk management cycle: assess, control, monitor, repeat |
| **DORA** (since January 2025) | EU financial firms | ICT risk management, incident reporting, resilience testing, oversight of key cloud and IT suppliers |

DORA is an update on the book. A company also keeps a **risk register** of things such as "large unauthorised payment by an insider", each with a senior owner. Many end up on the CIO's desk.

## Designing internal controls

Find the risks in two directions and use both: **top-down** from the outcomes you fear ("large unauthorised wire transfer") back to their causes, and **bottom-up** from what can fail ("a clerk is blackmailed") forward to the harm. Then split the risky work in one of two ways:

| Separation | How it works | Classic example |
|---|---|---|
| **dual control** (multi-party authorisation) | two or more people approve the same action together | two officers turning keys too far apart for one person; two managers signing a bank guarantee |
| **functional separation** | different people do complementary steps of one process | corporate purchasing, below |

Guarantees show why dual control matters: if bank A guarantees your loan at bank B, bank B watches the account while bank A carries the risk. A forged guarantee is found only when the loan goes bad, long after the money is gone.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 74" role="img" aria-label="Functional separation in purchasing: a manager decides, purchasing raises an order, stores logs the goods received, accounts matches the order, receipt and invoice, and a finance manager approves the payment.">
    <defs><marker id="cwbuy-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 37H155" marker-end="url(#cwbuy-head)" />
    <path class="edge" d="M288 37H312" marker-end="url(#cwbuy-head)" />
    <path class="edge" d="M445 37H469" marker-end="url(#cwbuy-head)" />
    <path class="edge" d="M602 37H626" marker-end="url(#cwbuy-head)" />
    <g class="node node--proc"><rect x="1" y="7" width="130" height="60" rx="8" /><text x="66" y="27">manager</text><text x="66" y="49">decides</text></g>
    <g class="node node--proc"><rect x="158" y="7" width="130" height="60" rx="8" /><text x="223" y="27">purchasing</text><text x="223" y="49">orders</text></g>
    <g class="node node--proc"><rect x="315" y="7" width="130" height="60" rx="8" /><text x="380" y="27">stores</text><text x="380" y="49">receives</text></g>
    <g class="node node--call"><rect x="472" y="7" width="130" height="60" rx="8" /><text x="537" y="27">accounts</text><text x="537" y="49">matches</text></g>
    <g class="node node--ok"><rect x="629" y="7" width="130" height="60" rx="8" /><text x="694" y="27">finance</text><text x="694" y="49">pays</text></g>
  </svg>
  <figcaption>Five people each hold one piece; accounts pays only when order, receipt and invoice agree</figcaption>
</figure>

It doesn't stop at payment: the manager sees the cost on their monthly statement, their boss reviews the division's figures, internal audit can arrive at any time, external auditors sample departments each year, and lawyers chase any money that was stolen. That is the **prevent, detect, recover** model:

| Leg | Lean on it when | Example |
|---|---|---|
| **prevent** | a fraud would be found late and the money would be hard to get back | dual signatures on bank guarantees |
| **detect** | prevention is impractical | cashiers can pocket cash, so the tray is counted every evening |
| **recover** | as the deterrent behind both | lawyers, insurance, prosecution |

### Making controls work with people

- **Fit the business and the culture.** Controls work best as natural steps of an existing process. Swiss banks have two signatures on almost everything; US banks are more relaxed.
- **Rotate and send people away.** Many banks move staff between tasks and force a one- or two-week holiday a year with no access, so a hidden fraud surfaces while its author is away.
- **Mind the compliance budget.** Staff will spend only so much effort on security rituals (see [Phishing]({{ site.baseurl }}{% link _sec/03-06-phishing.md %})). Rituals outlive their reasons; helpful juniors and bossy seniors route around controls. Well-run banks sell controls to staff as protection against blackmail and kidnap.
- **Expect gaps between departments.** Finance, HR, lawyers, auditors and IT each solve part of the problem, and things fall into the hole in the middle.

### Controls on the technical staff

You want two engineers to approve a change to a live system, just as you want two bankers to approve a big payment. That is hard:

| Obstacle | Why |
|---|---|
| single points of failure | many interfaces have one administrator account or one console |
| tedium | split-responsibility system administration is slow, so it erodes; at best make it auditable |
| state | dual approval needs pending state; programmers like atomic transactions |
| DevOps | merging development and operations may mean more trusted staff, and moves trust to code review |
| emergencies | the on-call engineer fixes the ATM system from home on a Sunday. Log it and have auditors read the logs |
| skill gap | your best engineers know more than any auditor |

So some engineer could always commit fraud: create two shadow users who approve a payment between them, or slip a payment into the queue. What catches them is usually a functional control: the books go out of balance within a day or two, and the receiving bank's anti-money-laundering checks stop the cash leaving. Functional separation beats shared control because it separates **know-how** as well as access. Its catch is that it has to be built into the application, where it is less tested than an operating system's mechanisms. On Linux, root-level work goes through [sudo]({{ site.baseurl }}{% link _modules/02-20-sudo.md %}) precisely so that it is logged per person (see [Logs]({{ site.baseurl }}{% link _modules/07-01-logs.md %})).

Some people must be trusted with everything: in a real bank perhaps thirty or forty, such as the CEO, the chief dealer and the top system administrators. Know who they are, keep the list short, pay them well and watch them discreetly.

> **Note:** dual control is fragile at boundaries between organisations. Banks in California once stopped honouring "two signatures required" on cheques after installing new sorting machines, firms won't reveal who may sign for how much, and disputes become "my two managers say we sent it" against "my two say we didn't". Today you must also assume malware may control both approvers' PCs.

> **Key idea:** Clark-Wilson says trusted data changes only through certified, logged procedures that keep invariants and split duties. Deciding *which* duties to split is the real engineering: prefer functional separation along prevent, detect, recover, and know your short list of people who must be trusted anyway.
