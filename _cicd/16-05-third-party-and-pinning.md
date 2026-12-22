---
title: "Third parties"
order: 5
level: securing-pipelines
summary: "Govern the actions, plugins, apps and downloaded scripts your pipeline runs: allow-lists, SHA pinning with automated updates, hash-checked downloads and a lifecycle with a deprovisioning step."
topics: ["SHA pinning", "allow-list", "Renovate", "GitHub Apps"]
takeaways:
  - "Every plug-in runs with your rights: approve it, scope it narrowly, observe it and remove it when unused."
  - "Allow-list actions centrally in organisation settings, and require full commit SHAs where the policy exists."
  - "A tag like `@v4` can move; a 40-character SHA cannot, so pin it and keep the version in a comment."
  - "Let Dependabot or Renovate update pins, with a cooldown or `minimumReleaseAge` of about seven days."
  - "Pins miss composite actions, Docker actions pulling `latest`, and `curl | bash`; check hashes on downloads."
---

## Everything you plug in runs with your rights

A CI platform grows by plug-ins: marketplace actions, Jenkins plugins, GitLab includes, OAuth apps, code-coverage uploaders, badges, chat bots. Each is someone else's code with access to your source or your jobs. OWASP calls the failure *ungoverned usage of third-party services* (CICD-SEC-8): nobody decided to trust them, nobody lists them, nobody removes them. Codecov in 2021 and the compromise of a code-analysis vendor's GitHub App are the cases the OWASP text cites; the details of the tj-actions case are in [CI & infrastructure]({{ site.baseurl }}{% link _ctr/12-05-ci-and-infrastructure.md %}).

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 154" role="img" aria-label="A four-stage loop. One: approve, vet the vendor before it gets access. Two: integrate, scope the permissions and pin the version. Three: observe, watch what permissions are actually used. Four: deprovision, remove what is unused. A return arrow marks a periodic review that goes back to the first stage.">
    <defs><marker id="tp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 30H181" marker-end="url(#tp-head)" />
    <path class="edge" d="M331 30H361" marker-end="url(#tp-head)" />
    <path class="edge" d="M511 30H541" marker-end="url(#tp-head)" />
    <path class="edge" d="M620 80V112H76V80" marker-end="url(#tp-head)" />
    <text class="edge-label" x="350" y="103">periodic review</text>
    <g class="node node--proc"><rect x="1" y="5" width="150" height="50" rx="8" /><text x="76" y="30">1 approve</text></g>
    <g class="node node--proc"><rect x="181" y="5" width="150" height="50" rx="8" /><text x="256" y="30">2 integrate</text></g>
    <g class="node node--proc"><rect x="361" y="5" width="150" height="50" rx="8" /><text x="436" y="30">3 observe</text></g>
    <g class="node node--call"><rect x="541" y="5" width="158" height="50" rx="8" /><text x="620" y="30">4 remove</text></g>
  </svg>
  <figcaption>Governance is a lifecycle, not a one-time approval</figcaption>
</figure>

| Stage | Question | Control |
|---|---|---|
| **Approve** | who maintains it, how popular, is it active, what does it ask for | a short review before the first use; a named owner |
| **Integrate** | what can it touch | the narrowest scope: one repository, read-only, no org-wide install; pinned version |
| **Observe** | what does it actually use | compare granted and used permissions; read the audit log |
| **Remove** | is it still needed | a scheduled sweep that deletes unused apps, tokens and plug-ins |

Check every kind of integration, not just the visible ones: marketplace actions, OAuth apps, GitHub Apps, personal tokens given to a bot, webhooks, and Jenkins plugins.

## Allow-list the actions

In GitHub you can decide centrally which actions may run: in the organisation or enterprise settings, allow only actions created by GitHub, by verified creators, or by a list of patterns such as `actions/*` and `aws-actions/*`. Add your own organisation's reusable actions and workflows. A workflow that uses anything else fails at start. GitHub has also added a policy to **require that actions are referenced by a full commit SHA**, so that a tag reference is refused (look for it in the Actions policy settings; the name and plan availability change). GitLab has the equivalent for `include:` sources and approved CI/CD components, and Jenkins for the plugin set.

## Pin, and let a bot update the pin

A tag like `@v4` is a pointer the maintainer, or whoever takes over the account, can move. A full commit SHA cannot be moved. Pin the 40 hex characters, and keep the readable version in a comment:

```
{% raw %}- uses: actions/checkout@<full-40-char-commit-sha>   # v7.x.y
- uses: docker/build-push-action@<full-40-char-commit-sha>   # v7.x.y{% endraw %}
```

Pins go stale, and stale pins are how people end up disabling the rule. Automate the update, and make a person review the diff of the pin bump:

```
# .github/dependabot.yml
version: 2
updates:
  - package-ecosystem: github-actions
    directory: /
    schedule: { interval: weekly }
    cooldown: { default-days: 7 }
```

```
// renovate.json
{
  "extends": ["config:recommended", "helpers:pinGitHubActionDigests"],
  "minimumReleaseAge": "7 days"
}
```

The **cooldown** (Dependabot) and `minimumReleaseAge` (Renovate) delay a new release by a few days. Most hijacked releases are found and pulled within hours or days, so a short wait removes much of the risk at no cost.

What pinning does *not* cover:

| Gap | What to do |
|---|---|
| a pinned **composite action** or reusable workflow that itself uses `@v1` inside | read the `action.yml`; fork or vendor the action if it matters; the pin protects only the top level |
| a **Docker-based** action that pulls `image: latest` | prefer actions that name an image digest, or run the tool yourself in a container you pin |
| <code>curl ... &#124; bash</code> installers, and tools downloaded in a step | download a specific version, check its hash or signature, then run it |
| a pinned action that was **malicious on the day you pinned it** | few, well-known actions; copy a ten-line step into your repository instead of depending on a one-man action |

A hash-checked download looks like this:

```
VERSION=1.2.3
curl -fsSLo tool.tgz "https://example.com/tool/v${VERSION}/tool_${VERSION}_linux_amd64.tar.gz"
echo "<expected-sha256>  tool.tgz" | sha256sum -c -
tar -xzf tool.tgz tool
```

Keep the expected hash in your repository, taken from a source you verified once (the vendor's signed checksum file or release), so a changed upload fails the build. The package-level version of this problem (lock files, hashes, internal registries) is in the Dependencies section of this course and in [Dependencies]({{ site.baseurl }}{% link _ctr/12-04-dependencies.md %}).

## Apps and tokens

| Item | Do |
|---|---|
| **GitHub Apps** | install on selected repositories, not "all"; review the requested permissions on every update; the app's installation tokens are short-lived, which is why an App beats a PAT |
| **OAuth apps** | restrict third-party access in the organisation so members cannot authorise anything without approval; audit the authorised list |
| **Bots and PATs** | one bot account per purpose, fine-grained tokens, an expiry; tokens owned by a person stop working (or break) when they leave |
| **Self-hosted plugins** | install from a pinned, reviewed list; remove the ones nobody can explain |

> **Key idea:** every plug-in is a supplier with access to your pipeline: approve it, scope it, pin it by SHA with a bot to update the pin, check what you download, and remove it when it is no longer used.
