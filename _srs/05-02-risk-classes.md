---
title: "Risk classes"
order: 2
level: least-privilege
summary: "Not everything needs the same protection: classify data and actions by impact, then decide who gets read, write and infrastructure access to each class."
topics: ["classification", "risk", "read vs write", "inventory"]
takeaways:
  - "Sort data, actions and systems by impact if misused, so the strictest controls go where the cost is highest."
  - "Three classes are often enough: public, sensitive and highly sensitive, with read, write and infrastructure access set separately."
  - "Infrastructure access is high risk in every class, because an admin can undo the protections around the data."
  - "Read is not harmless: a support tool that reads every customer record is one leaked session from a mass breach."
  - "Keep few, clear, enforced labels, and ask both what a user can reach and who can reach a resource."
---

## Protect by impact, not equally

Every control costs something: engineering time, waiting, extra steps for the people doing the work. If you guard everything as if it were the crown jewels, people route around the controls. If you guard nothing, one stolen account reaches everything. So first sort what you have by **impact if misused**.

You will want at least these kinds of things in your inventory:

- **data**: public, internal, customer, cryptographic secrets;
- **actions**: read APIs versus administrative APIs that delete, reconfigure or restart;
- **systems**: services, stores, build and deploy tooling.

A deletion endpoint belongs in a higher class than a read endpoint of the same service. A table of customer payment details belongs in a higher class than a table of public product names.

## Example classes

Three classes are often enough to start. For each one, decide the access type separately:

| Class | Read | Write | Infrastructure |
|---|---|---|---|
| Public | any employee | named owners, low risk | high risk |
| Sensitive | only groups with a business reason | owners, reviewed | high risk |
| Highly sensitive | nobody holds standing access; granted per task | only through a reviewed, audited path | high risk |

"Infrastructure access" is the power to bypass the normal controls: turn down logging, weaken encryption, open a shell on the host, restart or reconfigure the service. It is high risk in every class, because an infrastructure admin can undo the protections around the data.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 254" role="img" aria-label="Three access classes stacked from top to bottom: public, sensitive and highly sensitive. Arrows between them point downward and are labelled more controls. Public data is open to all staff. Sensitive data is limited to groups with a business purpose. Highly sensitive data has no standing access and each use is approved and audited.">
    <defs><marker id="risk-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M111 60V98" marker-end="url(#risk-head)" />
    <path class="edge" d="M111 140V178" marker-end="url(#risk-head)" />
    <text class="edge-label" x="178" y="84">more controls</text>
    <text class="edge-label" x="178" y="164">more controls</text>
    <g class="node node--muted"><rect x="1" y="20" width="220" height="40" rx="8" /><text x="111" y="40">public</text></g>
    <g class="node node--proc"><rect x="1" y="100" width="220" height="40" rx="8" /><text x="111" y="120">sensitive</text></g>
    <g class="node node--call"><rect x="1" y="180" width="220" height="40" rx="8" /><text x="111" y="200">highly sensitive</text></g>
    <g class="node node--muted"><rect x="262" y="20" width="436" height="40" rx="8" /><text x="480" y="40">open to all staff</text></g>
    <g class="node node--proc"><rect x="262" y="100" width="436" height="40" rx="8" /><text x="480" y="120">groups with a business reason</text></g>
    <g class="node node--call"><rect x="262" y="180" width="436" height="40" rx="8" /><text x="480" y="200">no standing access: approve + audit each use</text></g>
  </svg>
  <figcaption>The higher the impact, the more of the controls from the next modules apply</figcaption>
</figure>

## Read is not harmless

On the reliability side you naturally start with write and infrastructure controls: who can stop jobs, change ACLs or break a config. On the security side, read access to the wrong data can be just as damaging. A support tool that lets everyone read every customer record is one leaked session away from a mass data breach. Classify read access too.

## Make the classes usable

- **Few, clear and enforced.** Two or three labels, defined in writing, that developers can attach when they design a service. If nobody can tell which class a table belongs in, the scheme has failed.
- **Where it lives matters.** A small system can use labels in a wiki. Bigger ones put classes in a central inventory or in machine-readable tags (cloud resource tags, a data catalog), so policy and audits can use them.
- **Answer both questions.** For any user, what can they reach? For any resource, who can reach it? Cloud tools help: AWS IAM Access Analyzer and the policy analysers in other clouds answer the second one.
- **Treat source code as data too.** Most code can be broadly readable: it helps people learn, and it makes sneaking in bad code harder. Secrets and the pipeline that deploys the code are a different class.

> **Key idea:** classify data and actions by what misuse would cost, then set read, write and infrastructure access separately per class. Spend your strictest controls where the impact is highest.
