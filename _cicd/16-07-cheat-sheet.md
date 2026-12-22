---
title: "Cheat sheet"
order: 7
level: securing-pipelines
summary: "Section 16 on one page: credentials, OIDC, token permissions, runners, third parties, integrity and logging, and a closing word for the whole course."
topics: ["cheat sheet"]
---

## Securing pipelines on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/16-01-credentials.md %}">Credentials</a></h3>
    <dl>
      <dt>leak paths</dt><dd>git history, logs, image layers, artifacts, forks</dd>
      <dt>strongest</dt><dd>the app fetches its own secret at runtime</dd>
      <dt>environment</dt><dd>secrets released after reviewer and branch rules</dd>
      <dt>scan</dt><dd>pre-commit, push protection, full-history CI scan</dd>
      <dt>build secrets</dt><dd><code>RUN --mount=type=secret</code>, never <code>ARG</code></dd>
      <dt>leaked?</dt><dd>revoke first, clean history later</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/16-02-oidc-federation.md %}">OIDC federation</a></h3>
    <dl>
      <dt>token</dt><dd><code>id-token: write</code> lets a job ask for one</dd>
      <dt>policy</dt><dd>cloud-side conditions are the control</dd>
      <dt><code>sub</code></dt><dd>exact repo and environment, full value</dd>
      <dt><code>aud</code></dt><dd>always pin the audience</dd>
      <dt>wildcards</dt><dd>none on a deploy role</dd>
      <dt>GitLab</dt><dd><code>id_tokens</code> with an <code>aud</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/16-03-least-privilege.md %}">Least privilege</a></h3>
    <dl>
      <dt>default</dt><dd><code>permissions: {}</code> at workflow level</dd>
      <dt>per job</dt><dd>a job block replaces the default, list all it needs</dd>
      <dt>checkout</dt><dd><code>persist-credentials: false</code></dd>
      <dt>PR target</dt><dd>never check out the PR head in it</dd>
      <dt>split</dt><dd>untrusted build, then a trusted <code>workflow_run</code></dd>
      <dt>PATs</dt><dd>fine-grained, expiring; prefer an App</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/16-04-runners-and-systems.md %}">Runners & systems</a></h3>
    <dl>
      <dt>ephemeral</dt><dd>one job per VM or Pod: ARC, JIT, <code>--ephemeral</code></dd>
      <dt>public repo</dt><dd>never a self-hosted runner</dd>
      <dt>egress</dt><dd>allow-list via proxy, policy or runtime agent</dd>
      <dt>metadata</dt><dd>IMDSv2, hop limit 1</dd>
      <dt>no</dt><dd><code>--privileged</code>, Docker socket, SSH to nodes</dd>
      <dt>patch</dt><dd>inventory, owners, SSO and MFA on the console</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/16-05-third-party-and-pinning.md %}">Third parties</a></h3>
    <dl>
      <dt>lifecycle</dt><dd>approve, integrate, observe, remove</dd>
      <dt>allow-list</dt><dd>org policy on which actions may run</dd>
      <dt>pin</dt><dd>full commit SHA plus a version comment</dd>
      <dt>bot</dt><dd>Renovate or Dependabot, with a cooldown</dd>
      <dt>gaps</dt><dd>nested actions, image tags, <code>curl | bash</code></dd>
      <dt>downloads</dt><dd>fixed version and <code>sha256sum -c</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/16-06-integrity-and-visibility.md %}">Integrity & visibility</a></h3>
    <dl>
      <dt>chain</dt><dd>signed commit, one build, attest, verify by digest</dd>
      <dt>attest</dt><dd><code>actions/attest-build-provenance</code></dd>
      <dt>verify</dt><dd><code>gh attestation verify</code>, or admission policy</dd>
      <dt>logs</dt><dd>Git, CI, runner and cloud into one store</dd>
      <dt>alert</dt><dd>workflow edits, new runners, weakened rules, odd role use</dd>
      <dt>test</dt><dd>trigger each alert once on purpose</dd>
    </dl>
  </section>
</div>

## The whole course, in one path

A change starts as a commit in version control, is read by a reviewer, is built hermetically, climbs the test pyramid, passes static analysis and dependency checks, is packaged in a container, and moves through delivery stages to production, ideally in small steps you can roll back. Every one of those steps is code running on a machine with some identity, so the last lesson applies to all of them: give each step the least it needs, hold no secret you can avoid, trust nothing you did not pin or verify, and keep a log you can read when something goes wrong. A fast pipeline gets changes to production quickly; a hardened one makes sure that what arrives is exactly what you meant to ship.
