---
title: "Integrity & visibility"
order: 6
level: securing-pipelines
summary: "Prove what the pipeline produced (build once, attest, verify by digest) and see what happens to it: audit logs, central storage and the few alerts that matter."
topics: ["attestations", "audit log", "SIEM", "drift"]
takeaways:
  - "Integrity means nothing changes unnoticed between developer and production: signed commits, one build, a deployed digest."
  - "`actions/attest-build-provenance` signs provenance with the job OIDC identity; verify with `gh attestation verify`."
  - "A signature says who built it, not that it is safe; a signed compromised dependency is still compromised."
  - "Ship audit logs of Git, CI, runners and cloud to one place with synced clocks, and test the alerts."
  - "Alert on workflow edits, weakened branch protection, new runners or keys, odd role assumptions, and deploys with no merge."
---

## Integrity: nothing changes between steps

OWASP's *improper artifact integrity validation* (CICD-SEC-9) is any place where a file can change on the way from a developer to production without anyone noticing: a commit pushed by a stolen account, a build step that patches the source (SUNBURST), a script downloaded fresh on every run (Codecov), an artifact replaced in the registry, a manifest edited after review.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 84" role="img" aria-label="A chain of five stages. A signed commit goes into one build. The build output is attested and signed. It is stored in the registry under a digest. The deploy step verifies signature and provenance before it runs. The same digest travels the whole way.">
    <defs><marker id="iv-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M125 30H145" marker-end="url(#iv-head)" />
    <path class="edge" d="M269 30H289" marker-end="url(#iv-head)" />
    <path class="edge" d="M413 30H433" marker-end="url(#iv-head)" />
    <path class="edge" d="M557 30H577" marker-end="url(#iv-head)" />
    <text class="edge-label" x="350" y="74">one build, one digest, checked at every hand-over</text>
    <g class="node node--proc"><rect x="1" y="5" width="124" height="50" rx="8" /><text x="63" y="30">commit</text></g>
    <g class="node node--proc"><rect x="145" y="5" width="124" height="50" rx="8" /><text x="207" y="30">build</text></g>
    <g class="node node--call"><rect x="289" y="5" width="124" height="50" rx="8" /><text x="351" y="30">attest</text></g>
    <g class="node node--muted"><rect x="433" y="5" width="124" height="50" rx="8" /><text x="495" y="30">registry</text></g>
    <g class="node node--ok"><rect x="577" y="5" width="122" height="50" rx="8" /><text x="638" y="30">verify</text></g>
  </svg>
  <figcaption>Integrity is a chain: each hand-over is checked against the one before</figcaption>
</figure>

| Control | What it stops | Where it is explained |
|---|---|---|
| **Signed commits** plus a branch rule that requires them | a push with a stolen password but no signing key | the Version control section |
| **Build once, promote the digest** | a rebuild at deploy time that differs from what was tested | the Release strategies section; `image@sha256:...`, never a tag, in the deploy manifest |
| **Provenance and signatures** | an artifact that did not come from your builder | [SLSA & provenance]({{ site.baseurl }}{% link _ctr/12-02-slsa-provenance.md %}) |
| **Verification at deploy** | an unsigned or foreign image reaching the cluster | [Verify at admission]({{ site.baseurl }}{% link _ctr/12-06-admission-verification.md %}) |
| **Hash-checked downloads** | a changed installer or script | the previous module |
| **Drift detection** | a resource in the cloud that is not in the signed infrastructure code | plan on a schedule and alert on any difference ([Drift]({{ site.baseurl }}{% link _tf/16-06-drift.md %}) in the Terraform course); GitOps controllers do this continuously |

Those two container-course modules explain what provenance is and how to verify it; do not rebuild that here. What the pipeline owner adds is the *producing* side in the workflow. GitHub's attestation action creates and signs the provenance with the job's OIDC identity:

```
{% raw %}permissions: {}

jobs:
  release:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      packages: write
      id-token: write           # keyless signing identity
      attestations: write       # store the attestation
    steps:
      - uses: actions/checkout@<full-40-char-commit-sha>   # v7.x.y
        with: { persist-credentials: false }
      - id: push
        uses: docker/build-push-action@<full-40-char-commit-sha>   # v7.x.y
        with:
          push: true
          tags: ghcr.io/acme/shop:${{ github.sha }}
      - uses: actions/attest-build-provenance@<full-40-char-commit-sha>   # v4.x.y
        with:
          subject-name: ghcr.io/acme/shop
          subject-digest: ${{ steps.push.outputs.digest }}
          push-to-registry: true{% endraw %}
```

A consumer checks it with `gh attestation verify oci://ghcr.io/acme/shop@sha256:<digest> --owner acme`, or a cluster policy does it at admission. Provenance only helps if the builder is hard to tamper with, which brings you back to ephemeral runners and a workflow that is not editable by every developer.

> **Note:** a signature says *who built this*, not *that it is safe*. A signed build of a compromised dependency is still compromised. Integrity controls narrow the attacker's room; scanning and review still do their part.

## Visibility: you cannot investigate what you did not log

OWASP's last risk (CICD-SEC-10) is the one that turns every other failure into a long one: without logs you do not know that a token was used, who changed a workflow, or which jobs ran the compromised action. The default is often *not logged*, or logged in a place nobody reads and kept 90 days.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 219" role="img" aria-label="Four log sources on the left: the Git host audit log, the CI audit and job logs, runner and egress logs, and the cloud audit trail. All go into one central log store or SIEM. The store feeds alerts that go to an owner who must respond.">
    <defs><marker id="vis-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M251 25H290V110H330" marker-end="url(#vis-head)" />
    <path class="edge" d="M251 80H290V110H330" marker-end="url(#vis-head)" />
    <path class="edge" d="M251 135H290V110H330" marker-end="url(#vis-head)" />
    <path class="edge" d="M251 190H290V110H330" marker-end="url(#vis-head)" />
    <path class="edge" d="M490 110H560" marker-end="url(#vis-head)" />
    <g class="node node--muted"><rect x="1" y="5" width="250" height="40" rx="8" /><text x="126" y="25">Git host audit log</text></g>
    <g class="node node--muted"><rect x="1" y="60" width="250" height="40" rx="8" /><text x="126" y="80">CI audit + job logs</text></g>
    <g class="node node--muted"><rect x="1" y="115" width="250" height="40" rx="8" /><text x="126" y="135">runner + egress logs</text></g>
    <g class="node node--muted"><rect x="1" y="170" width="250" height="40" rx="8" /><text x="126" y="190">cloud audit trail</text></g>
    <g class="node node--proc"><rect x="330" y="70" width="160" height="80" rx="8" /><text x="410" y="110">log store</text></g>
    <g class="node node--call"><rect x="560" y="85" width="139" height="50" rx="8" /><text x="630" y="110">alerts</text></g>
  </svg>
  <figcaption>Correlation across systems is the point: one event is rarely suspicious on its own</figcaption>
</figure>

Step by step:

1. **Inventory** every system with a CI role, including the Jenkins in a corner and the plug-in services.
2. **Turn on** the log sources; most are off or partial by default. On GitHub the organisation **audit log** records settings changes, secret and runner changes, app installs and permission changes, and enterprise accounts can **stream** it to a store. Keep job logs short-lived but the audit log long enough for an investigation, as your policy requires.
3. **Ship them in a parseable format** (JSON or syslog) to one place, with the clock in sync, so the events of the Git host, the CI tool and the cloud can be lined up.
4. **Write a few alerts** that match what the previous modules protect.
5. **Test the alerts.** Change a protected setting in a test organisation and see whether anyone is told.

| Alert on | Because |
|---|---|
| a workflow file changed on a protected branch outside review | pipeline tampering |
| a new self-hosted runner, runner group, deploy key, PAT or app was added | a persistence or a foothold |
| branch protection or an environment rule was weakened or disabled | prelude to an unreviewed push |
| a secret was created, read in bulk or changed | exfiltration or backdoor |
| the cloud audit trail shows `AssumeRoleWithWebIdentity` from an unexpected `sub`, region or time | a trust policy that is too wide, or a stolen job token |
| a runner made an outbound connection that is not on the allow-list | an exfiltration attempt |
| a deploy happened with no matching merge, approval or digest | a bypass of the flow |

> **Note:** more logging can mean more leakage. Debug modes such as `ACTIONS_STEP_DEBUG` print more of the environment, and anything a job prints is stored in the log. Keep debug off by default, and treat the log store as holding sensitive data: limit who reads it.

> **Key idea:** make each hand-over of an artifact verifiable (signed commit, one build, attested digest, checked at deploy), and send the audit logs of Git, CI, runners and cloud to one place with a few tested alerts, so a compromise is both harder and shorter.
