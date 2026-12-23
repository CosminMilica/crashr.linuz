---
title: "Why many accounts"
order: 1
level: organizations
summary: "The reasons real teams split work into many AWS accounts, the design rules that keep the split manageable, and a first account set for the shop."
topics: ["multi-account", "blast radius", "account design"]
takeaways:
  - "An account is the strongest everyday wall AWS offers: identities, quotas, API rate limits and the bill all stop at it."
  - "Group accounts by function and risk (security, shared, prod, non-prod), not by your org chart."
  - "Give each production account one workload, or a few closely related ones with the same owner."
  - "Keep workloads out of the management account: SCPs do not restrict it and its mistakes reach the whole organization."
  - "Start with a few accounts and grow; automate account setup so the tenth account is as easy as the second."
---

## One account is not enough

The Accounts module in the first section showed that an [account]({{ site.baseurl }}{% link _aws/01-04-accounts.md %}) is a container, a security boundary and a bill. This section is about using that on purpose: instead of one big account, you run **many** and connect them.

Picture the shop in a single account. The production API and database, the developers' experiments, the CI runners and the audit logs all share one set of IAM identities, one set of quotas and one bill. One leaked key, one `AdministratorAccess` policy attached in a hurry, or one runaway test loop reaches everything.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 252" role="img" aria-label="Left: one account holds production, development experiments, CI runners and audit logs together, so a leaked key reaches all four. Right: four separate accounts, shop-prod, shop-dev, ci-tools and log-archive, each in its own box, so a leaked key stays in one.">
    <rect class="band" x="0" y="0" width="330" height="222" rx="10" />
    <text class="band-label" x="16" y="18">One account</text>
    <g class="node node--call"><rect x="20" y="40" width="290" height="34" rx="6" /><text x="165" y="57">prod API + DB</text></g>
    <g class="node node--proc"><rect x="20" y="84" width="290" height="34" rx="6" /><text x="165" y="101">dev experiments</text></g>
    <g class="node node--proc"><rect x="20" y="128" width="290" height="34" rx="6" /><text x="165" y="145">CI runners</text></g>
    <g class="node node--proc"><rect x="20" y="172" width="290" height="34" rx="6" /><text x="165" y="189">audit logs</text></g>
    <text class="edge-label" x="165" y="244">a leaked key reaches all four</text>
    <rect class="band" x="370" y="0" width="150" height="104" rx="10" />
    <text class="band-label" x="386" y="18">Account</text>
    <g class="node node--call"><rect x="380" y="44" width="130" height="36" rx="6" /><text x="445" y="62">shop-prod</text></g>
    <rect class="band" x="550" y="0" width="150" height="104" rx="10" />
    <text class="band-label" x="566" y="18">Account</text>
    <g class="node node--proc"><rect x="560" y="44" width="130" height="36" rx="6" /><text x="625" y="62">shop-dev</text></g>
    <rect class="band" x="370" y="118" width="150" height="104" rx="10" />
    <text class="band-label" x="386" y="136">Account</text>
    <g class="node node--proc"><rect x="380" y="162" width="130" height="36" rx="6" /><text x="445" y="180">ci-tools</text></g>
    <rect class="band" x="550" y="118" width="150" height="104" rx="10" />
    <text class="band-label" x="566" y="136">Account</text>
    <g class="node node--proc"><rect x="560" y="162" width="130" height="36" rx="6" /><text x="625" y="180">log-archive</text></g>
    <text class="edge-label" x="535" y="244">a leaked key stays in one</text>
  </svg>
  <figcaption>The same four jobs in one account and in four accounts: the wall between accounts limits what one mistake can reach</figcaption>
</figure>

## What you gain

AWS lists eight benefits. Here they are in the shop's terms.

| Benefit | What it means for the shop |
|---|---|
| **Group by purpose and owner** | the team that owns the API owns its accounts, and does not depend on how another team secures theirs |
| **Different controls per environment** | production can forbid things that development needs, with the rule attached to the account or its group |
| **Fence off sensitive data** | the orders database lives in an account few people and few roles can reach, so you restrict at the coarse account level instead of per resource |
| **Room to experiment** | sandbox and development accounts give builders freedom without touching production data |
| **Limit the blast radius** | a bad deploy, a misconfiguration or an attacker stays inside the account it started in |
| **Different operating models** | a central platform team and product teams can each run their own accounts with their own rules |
| **Manage cost** | an account is the default unit of cost allocation, so you report, budget and forecast per account before you add any tags |
| **Spread quotas and rate limits** | service quotas and API request limits are counted per account, so a noisy test cannot use up production's headroom |

## Design rules

The AWS guidance boils down to a short list. They return in the next modules.

| Rule | Why |
|---|---|
| **Organize by function, compliance need or shared controls**, not by reporting lines | org charts change; the controls you need do not |
| **Attach controls to groups of accounts, not single accounts** | one rule covers every account in the group, and troubleshooting stays simple |
| **Keep the hierarchy shallow** | Organizations allows five levels, but each extra level must earn its place |
| **Start small and expand** | begin with a few accounts and add structure when a real need appears |
| **No workloads in the management account** | privileged actions run there and SCPs do not apply to it |
| **Separate production from non-production** | a test cannot break production, and production rules can be strict |
| **One workload, or a few closely related ones, per production account** | different owners get different accounts, so access, approvals and impact stay separate |
| **Humans sign in through federation** | no per-account users with passwords or long-term keys; the Roles & federation section covers the Identity Center side |
| **Automate** | every new account starts from the same baseline without a person doing it by hand |
| **MFA everywhere** | including the root user of every account that still has one |

Plan one more thing from the start: a **break-glass** way in. If the identity provider is down, someone must still be able to reach the accounts, through a tightly guarded and monitored emergency path.

## A first account set for the shop

Do not start with twenty accounts. Start with what the rules force, and add more later.

| Account | Holds | Why separate |
|---|---|---|
| `shop-mgmt` | the organization itself: Organizations, billing, nothing else | the only account SCPs cannot restrict |
| `log-archive` | copies of audit and configuration logs from every account | nobody should be able to edit evidence |
| `security-tooling` | the consoles and administrators of the security services | read access to everything, restricted to the security team |
| `shop-prod` | the API, the PostgreSQL database, the image bucket, the order queue | production rules and a small set of people |
| `shop-staging` and `shop-dev` | the same stack for testing and development | free to change, no production data |
| `sandbox-<name>` | one per builder | disposable, with a spend budget |

The trade-off is real: every account needs its own baseline, cross-account access has to be set up, and networking between accounts takes planning. That is why the rules above mention automation, and why the next modules cover Organizations, policies and Control Tower: they are the tools that keep a dozen accounts as easy to run as one.

> **Key idea:** Use accounts as walls: split by function and risk, keep production apart from everything else, keep workloads out of the management account, and automate so that more accounts do not mean more manual work.
