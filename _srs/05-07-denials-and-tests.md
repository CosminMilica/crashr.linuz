---
title: "Denials & tests"
order: 7
level: least-privilege
summary: "Prove that roles can do their job and nothing more, test with the same discipline, and tell a denied caller just enough to move forward."
topics: ["policy tests", "access denied", "test environments", "scenarios"]
takeaways:
  - "Test access like code: describe each role, write allow and deny scenarios, and run them before every policy change."
  - "Policy simulators and troubleshooters evaluate a principal against a policy without performing the action."
  - "Give tests a separate environment with their own credentials, or they will test in production and bypass your controls."
  - "A 403 can mean the system worked, extra approval is possible, or the caller was wrongly denied."
  - "A denial token lets support find the rule that fired without the caller learning the policy; early on, return only tokens."
---

## Test that roles have enough and not more

A policy nobody tests drifts in two directions: people lose access they need (an outage for their work) and keep access they shouldn't. Treat access like code and write tests.

1. **Describe each role** in terms of its job: which APIs and data it needs, read or write, permanent or temporary (data analyst, customer support, on-call engineer).
2. **Write scenarios**: a role attempts an action (read one record, bulk read, write, delete, bulk delete, administer) and you state the expected result.
3. **Run them** and compare actual with expected, **before** a policy or ACL change reaches production.

```
# illustrative format, not a specific tool
role: support-agent
  - read   one customer record with open case    -> allow
  - read   customer record without a case        -> deny
  - export all customers                         -> deny
  - delete customer                              -> deny
```

Policy engines have unit-test runners for this, and cloud providers ship simulators and troubleshooters that evaluate a principal against a policy without performing the action (for example the AWS IAM policy simulator or Google Cloud's Policy Troubleshooter). If your coverage has gaps, fall back on monitoring: alert on access that is broader than the role should ever need.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 154" role="img" aria-label="Test loop for least privilege. Describe the role, write scenarios with expected results, run them against the policy before any change ships, and compare actual with expected. A mismatch sends you back to fix the policy or the scenario; a match lets the change ship.">
    <defs><marker id="den-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 40H178" marker-end="url(#den-head)" />
    <path class="edge" d="M321 40H358" marker-end="url(#den-head)" />
    <path class="edge" d="M501 40H538" marker-end="url(#den-head)" />
    <path class="edge" d="M430 62V108H71V64" marker-end="url(#den-head)" />
    <text class="edge-label" x="340" y="130">mismatch: fix the policy or the scenario</text>
    <g class="node node--proc"><rect x="1" y="20" width="140" height="40" rx="8" /><text x="71" y="40">role needs</text></g>
    <g class="node node--proc"><rect x="180" y="20" width="140" height="40" rx="8" /><text x="250" y="40">scenarios</text></g>
    <g class="node node--call"><rect x="360" y="20" width="140" height="40" rx="8" /><text x="430" y="40">run, compare</text></g>
    <g class="node node--ok"><rect x="540" y="20" width="140" height="40" rx="8" /><text x="610" y="40">ship change</text></g>
  </svg>
  <figcaption>Run the scenarios before the change, not after the incident</figcaption>
</figure>

## Test with least privilege too

The tests themselves need access. If the only place to test a config push or an analysis is production, then testers get production power and mistakes hit real users.

- Give tests **a separate environment with its own credentials**, so a bad test cannot overwrite production data.
- Ask what each tester really needs: write access or just read? An anonymised data set? Test accounts? Short-lived cloud resources created per test run?
- Beware "test accounts inside production". They are cheaper, but they muddy your audit trail and ACLs.

Start small. Separate environments and credentials, limit the type of access, limit data exposure. A good-enough test setup is worth building, because people must test somehow: if you give them no safe way, they will test in production and bypass the controls you built.

## When access is denied

With fine-grained policy, a denial can mean three different things: the system did its job; the caller can get temporary access through an extra control (such as approval, see [Extra checks]({{ site.baseurl }}{% link _srs/05-08-extra-checks.md %})); or the caller was wrongly denied, perhaps after a group change or a policy slip. The caller sees the same 403 in all three cases.

Give more detail only to callers who have earned it:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 214" role="img" aria-label="An access denied result leads to three possible responses depending on the caller. An unknown caller gets only a bare 403. A staff member with minimal privilege gets a 403 with a denial token that they can give to support or use to request temporary access. A more privileged caller gets the token, the reason and how to request the missing group.">
    <defs><marker id="den2-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 105L298 40" marker-end="url(#den2-head)" />
    <path class="edge" d="M161 105H298" marker-end="url(#den2-head)" />
    <path class="edge" d="M161 105L298 170" marker-end="url(#den2-head)" />
    <g class="node node--call"><rect x="1" y="85" width="160" height="40" rx="8" /><text x="81" y="105">access denied</text></g>
    <g class="node node--muted"><rect x="300" y="20" width="458" height="40" rx="8" /><text x="529" y="40">unknown caller: bare 403</text></g>
    <g class="node node--proc"><rect x="300" y="85" width="458" height="40" rx="8" /><text x="529" y="105">staff: 403 + denial token</text></g>
    <g class="node node--ok"><rect x="300" y="150" width="458" height="40" rx="8" /><text x="529" y="170">owner role: token + reason + fix</text></g>
  </svg>
  <figcaption>The more trusted the caller, the more the error explains</figcaption>
</figure>

A **denial token** is an opaque ID that the policy team can look up to see exactly which rule fired. It lets support diagnose a case without the caller learning the policy.

The tension: self-service reasons cut support load, but detailed denials let an attacker rebuild the policy and craft requests that slip through. Early in a rollout, return only tokens and make everyone use the support channel. Add reasons for trusted roles once you understand the traffic.

> **Key idea:** test that each role can do its job and no more, before every policy change, and run those tests in an environment with its own, smaller privileges. When access is denied, reveal reasons in proportion to the caller's trust, with an opaque token for the rest.
