---
title: "Care & Chinese walls"
order: 7
level: boundaries
summary: "Children's databases, social care and schools, where metadata itself stigmatises; then the Chinese Wall model, where what you may read depends on what you have already read."
topics: ["social care", "children's data", "Chinese Wall", "conflict of interest"]
takeaways:
  - "Metadata can stigmatise: knowing a child is in contact with certain services is harmful even without case details."
  - "Sharing across professions breaks integrity too: a social worker's \"diabetic?\" note became a diagnosis in the GP system."
  - "Chinese Wall: your first read in a conflict-of-interest class closes that class except for the company you chose."
  - "The write rule stops laundering secrets through a shared client; access control becomes stateful, depending on history."
  - "Walls are mostly manual and temporary, and a cooling-off period that is too short is the classic failure."
---

## Children's data

While building NPfIT, the UK government also built a national database of all children (**ContactPoint**), listing every professional each child was in contact with, for child protection. A study for the Information Commissioner in 2006 found the problem was the **metadata**:

| Fact on record | Effect |
|---|---|
| child X is registered with GP Y | harmless |
| child X is known to social services | teachers expect less of the child |
| child X is in contact with drug or sexual-exploitation services | deeply stigmatising |

Keeping such links visible to many staff was judged both unsafe and unlawful. In November 2007 the tax authority lost two discs holding the entire child benefit database, records on about 25 million people, which turned the issue political. After the 2010 election the new government closed ContactPoint, along with NPfIT and the ID card scheme, and later dropped "eCaf", a social-work system that demanded so much input that social workers spent more time "feeding the beast" than seeing families.

## Integrity across professions

Sharing systems between professions breaks **integrity** as well as privacy. When social workers in Oxford got access to GP records, one could type "diabetic?" as a note. The GP system read it as a diagnosis and started scheduling diabetes care; the record was append-only, so the GP had to fight the workflow, and missing targets for diabetic eye tests cost money. Each profession's records carry meanings and triggers the others don't know.

> **Note:** any automated link between different professional practices (medicine, social care, schools, police) needs long consultation and a hunt for edge cases. A field that is a question in one system can be a fact in another.

## Schools

- England's **National Pupil Database** started as census data and gradually gathered test results, behaviour, attendance, free-school-meal and in-care status.
- Schools added fingerprint scanners for attendance and library loans, and classroom CCTV.
- Scotland's **named person** scheme (2014) would have given every child a state guardian; the UK Supreme Court found its information-sharing rules unlawful in 2016, and it was dropped in 2019.
- Many small cloud providers sell services to schools, and children's data ends up everywhere. Since 2021 the UK's **Age Appropriate Design Code** sets privacy standards for online services likely to be used by children. In 2022 the regulator reprimanded the Department for Education after a screening firm used for gambling sites' age checks had been given access to a national database of learners' records.

The underlying choice: treat a pupil as a citizen in control of their data, or as a suspect to be tracked, scanned and fingerprinted. The temptation with the young is the second. The book argues that UK governments of both left and right failed here in characteristic ways: one through naive central projects and giant contracts, the other through selling data cheaply to industry, and both by misleading the public when things went wrong.

## The Chinese Wall model

Investment banks, accountants, law firms and advertising agencies serve clients who compete. Regulators require **Chinese walls**: internal rules so that nobody uses one client's secrets for a competitor. A typical rule: once you have worked for one oil company, you may not see another oil company's papers for a fixed period. David Brewer and Michael Nash formalised this in 1989.

- Each object belongs to a **company dataset**.
- Companies that compete form a **conflict-of-interest class** (all banks, all oil companies).
- Before you touch anything, you may read any company. Your first read in a class **builds the wall**: from then on, that class is closed except for the company you chose.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 260" role="img" aria-label="A consultant first reads Bank A in the banks conflict class, so Bank B and Bank C are walled off. The consultant then reads Oil X in the oil class, so Oil Y is walled off. Other classes stay open.">
    <defs><marker id="cwall-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="200" y="6" width="558" height="100" rx="10" />
    <rect class="band" x="200" y="154" width="558" height="100" rx="10" />
    <text class="band-label" x="216" y="22">Banks: one conflict class</text>
    <text class="band-label" x="216" y="170">Oil: another conflict class</text>
    <path class="edge" d="M151 118L228 72" marker-end="url(#cwall-head)" />
    <path class="edge" d="M151 142L228 202" marker-end="url(#cwall-head)" />
    <g class="node node--proc"><rect x="1" y="105" width="150" height="50" rx="8" /><text x="76" y="130">consultant</text></g>
    <g class="node node--ok"><rect x="230" y="38" width="150" height="56" rx="8" /><text x="305" y="56">Bank A</text><text x="305" y="78">1st read</text></g>
    <g class="node node--call"><rect x="410" y="38" width="150" height="56" rx="8" /><text x="485" y="56">Bank B</text><text x="485" y="78">walled off</text></g>
    <g class="node node--call"><rect x="590" y="38" width="150" height="56" rx="8" /><text x="665" y="56">Bank C</text><text x="665" y="78">walled off</text></g>
    <g class="node node--ok"><rect x="230" y="186" width="150" height="56" rx="8" /><text x="305" y="204">Oil X</text><text x="305" y="226">2nd read</text></g>
    <g class="node node--call"><rect x="410" y="186" width="150" height="56" rx="8" /><text x="485" y="204">Oil Y</text><text x="485" y="226">walled off</text></g>
    <g class="node node--muted"><rect x="590" y="186" width="150" height="56" rx="8" /><text x="665" y="204">public data</text><text x="665" y="226">always open</text></g>
  </svg>
  <figcaption>Free choice at first, mandatory afterwards: each first read closes the rest of its class</figcaption>
</figure>

Like Bell-LaPadula, the model has two rules:

| Rule | Plain words |
|---|---|
| **simple security** (read) | you may read an object only if everything you have read so far is either in a different conflict class or from the same company |
| **\*-property** (write) | you may write to an object only if you cannot read any *other* company's unsanitised data |

The write rule stops laundering through a shared client:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 72" role="img" aria-label="Ann has read Bank A data and also works on Oil X; she copies Bank A data into an Oil X file. Bob, who works for Bank B and also on Oil X, reads that file and learns Bank A's secrets.">
    <defs><marker id="cwall2-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 46H293" marker-end="url(#cwall2-head)" />
    <path class="edge" d="M465 46H587" marker-end="url(#cwall2-head)" />
    <text class="edge-label" x="232" y="36">Ann copies</text>
    <text class="edge-label" x="526" y="36">Bob reads</text>
    <g class="node node--proc"><rect x="1" y="26" width="170" height="40" rx="8" /><text x="86" y="46">Bank A data</text></g>
    <g class="node node--call"><rect x="295" y="26" width="170" height="40" rx="8" /><text x="380" y="46">Oil X file</text></g>
    <g class="node node--muted"><rect x="589" y="26" width="170" height="40" rx="8" /><text x="674" y="46">Bob, Bank B</text></g>
  </svg>
  <figcaption>The *-property forbids Ann's write: she can read Bank A, so she may not write to Oil X</figcaption>
</figure>

What makes it interesting:

- It mixes **discretion and mandate**: you choose your first client, then the system constrains you.
- It brings **separation of duty** into access control: you may do A or B, not both. Access control becomes **stateful**, depending on your history.
- **Covert channels** appear in new forms: an oil company could guess that a rival using the same bank is planning a takeover bid when the bank's oil specialists suddenly become unavailable.
- In practice the walls are **temporary**: a cooling-off period, such as two years, settles when the wall comes down.

## Walls in practice

Chinese walls are still mostly manual. One consultancy has each consultant keep a **sanitised CV**, agreed with each client ("2017–18: security requirements for a new branch accounting system at a major US retail bank"). Defence in depth follows: the manager should not send the CV to a client if in doubt; the client can spot a conflict from it; and the consultant must declare any conflict as soon as it appears.

At the micro level, what stops a bank manager reading the accounts of a good customer's rivals? Modern systems open an account only when a **security context** exists for that customer, for example after the customer has answered authentication questions on the phone. The Banking section comes back to this.

The classic failure is a **cooling-off period that is too short**. The book points to rules that keep ministers out of a sector they regulated for only six months; six months on, a former energy minister still knows everyone at the top, and firms that gained from their policies can thank them with a job. The book suggests five years.

> **Key idea:** across professions, even metadata and free-text notes can stigmatise or corrupt another system, so design shared systems with every profession involved. The Chinese Wall model makes access depend on history: your first read in a conflict class decides which competitors you may never see, and writes are limited so you can't carry secrets across.
