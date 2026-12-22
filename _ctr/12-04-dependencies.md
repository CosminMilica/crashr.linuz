---
title: "Dependencies"
order: 4
level: supply-chain
summary: "How malicious code arrives through libraries (typosquatting, dependency confusion, hostile maintainers, the xz backdoor) and how lockfiles, scoped registries and a proxy limit it."
topics: ["typosquatting", "dependency confusion", "xz", "lockfiles"]
takeaways:
  - "Package installs resolve names, download whatever comes back, and often run install-time scripts, so each step can be abused."
  - "Dependency confusion wins when a resolver sees both registries; use one proxy registry per name and scope internal packages."
  - "Commit the lockfile and install from it (`npm ci`, `pip install --require-hashes`), with `--ignore-scripts` in CI."
  - "The xz backdoor lived only in release tarballs, not in Git, so prefer building from a tagged commit."
  - "A lockfile stops a new malicious version, not a package that was already bad when you added it."
---

## How code gets in

A modern application is mostly other people's code. A package manager resolves a name and a version range, downloads whatever the registry returns and often **runs scripts at install time**. Every one of those steps can be abused.

| Attack | How it works | Example |
|---|---|---|
| **Typosquatting** | publish a package with a name close to a popular one and wait for a typo or a copy-pasted command | `reqeusts` for `requests`; many cases on npm and PyPI |
| **Dependency confusion** | an internal package name is registered on the public registry with a higher version; a resolver that looks at both picks the public one | demonstrated in 2021 against dozens of large companies |
| **Maintainer takeover** | phishing, a reused password, or an expired domain that lets the attacker reset the maintainer's mail | hijacked npm releases such as `ua-parser-js` (2021) |
| **Hostile maintainer** | the owner adds malware, or hands the project to someone who does | `event-stream` (2018): a new co-maintainer added a dependency that stole wallet keys |
| **Long con** | an attacker earns trust over years, then adds a backdoor | the **xz backdoor** (2024, CVE-2024-3094) |
| **Install hooks and build scripts** | code runs on `npm install`, `pip install` of an sdist, a Go `generate` step, a Makefile | a common payload for credential theft in CI |
| **Compromised mirror or CDN** | the file you fetch is not the one that was published | defeated by hash checks |

## The xz backdoor

In 2024 a backdoor was found in the **xz** compression library (versions 5.6.0 and 5.6.1). A contributor had gained the co-maintainer's trust over about two years while the single, overworked original maintainer was under social pressure. The malicious code was hidden in test files and **only present in the release tarballs**, not in the Git tree: a modified build script extracted it during the build and patched the library so that, on some systemd-based distributions where `sshd` loads liblzma, a holder of a certain key could run code before authentication. A Microsoft engineer, Andres Freund, noticed a small increase in CPU time and delay in SSH logins and traced it. It was caught before reaching stable distributions, almost by luck. The social side is in [Free software]({{ site.baseurl }}{% link _sec/24-02-free-software-free-culture.md %}).

Lessons for a platform team:

- **Release tarballs are not the repository.** Prefer building from a tagged commit, and compare release artifacts with the source when you can.
- **Binary blobs in "tests" are a red flag**, and so is a build script nobody reads.
- **A new maintainer is a risk event** for every dependency you rely on. Track the owners of your critical dependencies, not just their CVEs.
- **Base images are dependencies too**: your container's `sshd` may not exist, but its libraries do. Image scanning would not have found this one, since it was not yet a known vulnerability.

## Resolve names in a safe order

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 200" role="img" aria-label="The build asks an internal proxy for a package. The proxy serves internal packages from the internal registry, and for names it does not own it fetches from the public registry only if the version is old enough and the hash matches the lockfile. An attacker's public package that reuses an internal name is never fetched because the internal name is reserved at the proxy.">
    <defs><marker id="dep-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 52H231" marker-end="url(#dep-head)" />
    <path class="edge" d="M421 52H501" marker-end="url(#dep-head)" />
    <path class="edge" d="M326 74V128" marker-end="url(#dep-head)" />
    <path class="edge" d="M421 150H501" marker-end="url(#dep-head)" />
    <text class="edge-label" x="186" y="40">name</text>
    <text class="edge-label" x="461" y="40">internal</text>
    <text class="edge-label" x="361" y="108">public</text>
    <text class="edge-label" x="461" y="172">blocked</text>
    <g class="node node--proc"><rect x="1" y="30" width="140" height="44" rx="8" /><text x="71" y="52">build</text></g>
    <g class="node node--ok"><rect x="231" y="30" width="190" height="44" rx="8" /><text x="326" y="52">proxy</text></g>
    <g class="node node--muted"><rect x="501" y="30" width="258" height="44" rx="8" /><text x="630" y="52">internal registry</text></g>
    <g class="node node--muted"><rect x="231" y="130" width="190" height="44" rx="8" /><text x="326" y="152">public registry</text></g>
    <g class="node node--call"><rect x="501" y="130" width="258" height="44" rx="8" /><text x="630" y="152">internal name, v99</text></g>
  </svg>
  <figcaption>One door for all packages: internal names are reserved there, public ones pass checks</figcaption>
</figure>

## Controls

| Control | What to do |
|---|---|
| **Lockfile with hashes** | commit the lockfile; install from it: `npm ci`, `pip install --require-hashes -r requirements.txt`, Go's `go.sum` with `-mod=readonly`, `cargo --locked` |
| **One registry per name** | use a registry proxy (Artifactory, Nexus, Harbor proxy cache, Athens for Go) as the **only** source; reserve your internal names and scopes there. Avoid pip's `--extra-index-url`, which merges indexes |
| **Scopes and namespaces** | publish internal npm packages under your own scope and map it to your registry (`@acme:registry=https://npm.internal.example/`); Go modules are namespaced by path, and `GOPRIVATE` keeps private paths off the public proxy |
| **Wait before adopting** | a minimum age for new versions (Renovate `minimumReleaseAge`, Dependabot cooldown settings) lets the community catch a hijacked release first |
| **No install scripts by default** | `npm ci --ignore-scripts` in CI, with an exception list; build in a container with no secrets |
| **Review new dependencies** | a new package or a new maintainer is a review item; check download counts, age, source repository and OpenSSF Scorecard results |
| **Know what you ship** | an SBOM per image (see [Scanning]({{ site.baseurl }}{% link _ctr/03-02-scanning-patching.md %})) so a bad package is a query, not a search |
| **Update bots with pins** | Renovate or Dependabot propose updates with the diff, so updates are deliberate rather than silent |

```
# .npmrc in CI
@acme:registry=https://npm.internal.example/
registry=https://npm.internal.example/       # proxy that also fronts the public registry
ignore-scripts=true
```

> **Note:** a lockfile protects you from a **new** malicious version, not from a package that was already malicious when you first added it. The first install is a decision; treat it like one.

> **Key idea:** every dependency is code you run with your own permissions: fetch it from one controlled source, pin and hash it, wait before adopting new releases, and watch who maintains the things you depend on.
