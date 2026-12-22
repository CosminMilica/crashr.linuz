---
title: "Dependency chain"
order: 4
level: pipeline-threats
summary: "SEC-3: dependency confusion, hijacked and typosquatted packages, why install scripts run with your secrets, and a build that fetches only what you meant."
topics: ["dependency confusion", "lockfiles", "install scripts"]
takeaways:
  - "Installs fetch and run code; in CI that job often holds tokens, cloud roles and a deploy key."
  - "Attacks: dependency confusion, hijacking, typosquatting and brandjacking."
  - "Confusion comes from two sources with no rule on which owns a name; use one internal proxy and scopes."
  - "Install only from the lockfile (`npm ci`, `--require-hashes`) and delay new versions a few days."
  - "Split the pipeline: build with `--ignore-scripts` and no secrets, then a publish job that never installs."
---

## The build downloads code and runs it

`npm install`, `pip install` and `mvn package` fetch code from the internet and, for many ecosystems, **run part of it during the install**. On a laptop that is bad. In CI it is worse, because the same job often has tokens, cloud roles and a deploy key. The malicious package usually keeps the real feature working, so nobody notices.

This module is about *how the build fetches*. What is inside the packages (known vulnerabilities, licences, SBOMs) is in [Dependencies]({{ site.baseurl }}{% link _ctr/12-04-dependencies.md %}) and in the Security Engineering course.

| Attack | How it works | Example of the shape |
|---|---|---|
| **Dependency confusion** | a public package with the same name as your private one, and a higher version number; the client prefers it | Alex Birsan's 2021 research hit many large companies this way |
| **Hijacking** | the attacker takes over a maintainer's account and publishes a new version of a real package | `ua-parser-js` and `coa` on npm, 2021 (named in the OWASP text) |
| **Typosquatting** | a package named like a popular one (`reqeusts`) | developer or script mistypes |
| **Brandjacking** | a package that looks like it belongs to a vendor (`acme-aws-helper`) | developer assumes it is official |

## Confusion, step by step

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 274" role="img" aria-label="A build job calls a package client. The client asks two registries for the package acme-lib: the internal registry has version 1.2.0 in grey, the public registry has version 99.0.0 in amber. The amber edge is labelled highest version wins and leads to an amber box: the install script runs with the job's secrets.">
    <defs><marker id="dep-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="110" width="130" height="50" rx="8" /><text x="65" y="135">build job</text></g>
    <g class="node node--proc"><rect x="170" y="110" width="150" height="50" rx="8" /><text x="245" y="135">npm install</text></g>
    <g class="node node--muted"><rect x="370" y="20" width="190" height="56" rx="8" /><text x="465" y="38.5">internal registry</text><text x="465" y="57.5">acme-lib 1.2.0</text></g>
    <g class="node node--call"><rect x="370" y="190" width="190" height="56" rx="8" /><text x="465" y="208.5">public registry</text><text x="465" y="227.5">acme-lib 99.0.0</text></g>
    <g class="node node--call"><rect x="610" y="100" width="150" height="70" rx="8" /><text x="685" y="116">install script</text><text x="685" y="135">runs with the</text><text x="685" y="154">job's secrets</text></g>
    <path class="edge" d="M130 135 L170 135" marker-end="url(#dep-head)" />
    <path class="edge" d="M320 135 L345 135 L345 48 L370 48" marker-end="url(#dep-head)" />
    <path class="edge" d="M320 135 L345 135 L345 218 L370 218" marker-end="url(#dep-head)" />
    <path class="edge" d="M560 218 L585 218 L585 135 L610 135" marker-end="url(#dep-head)" />
    <text class="edge-label" x="465" y="264">higher version wins</text>
  </svg>
  <figcaption>Dependency confusion: the client picks the higher version from the wrong registry</figcaption>
</figure>

The cause is a client configured with **two sources and no rule about which one owns which name**. Python's `--extra-index-url` and a Maven or npm setup that falls back to the public registry for anything missing are the classic cases.

Controls, from most to least effective:

| Control | How |
|---|---|
| One source: an internal proxy | clients can reach only your proxy registry (Artifactory, Nexus, a cloud registry), which mirrors public packages and hosts private ones. Private names cannot be shadowed, and you get a log of everything pulled |
| Scopes and namespaces | publish private packages under your organisation scope (`@acme/lib`); route that scope to the internal registry; claim the scope on the public registry as well |
| Lockfiles and exact versions | commit `package-lock.json`, `poetry.lock`, `go.sum` and so on, and install **from the lockfile only** (`npm ci`, `pip install --require-hashes`), so the build cannot silently move to a new version |
| Checksums and signatures | verify hashes of what you download; the lockfile holds them |
| A delay on new versions | let dependency bots wait a few days after a release before proposing it (Renovate has `minimumReleaseAge`); most hijacked versions are found and pulled within days |
| Config in the repo | commit `.npmrc`, `pip.conf` or `settings.xml`, so a developer's or a runner's machine-level setting cannot override it |
| Do not publish internal names | an internal package name in a public lockfile, error log or JavaScript bundle tells the attacker what to register |

```ini
# .npmrc, committed to the repository
@acme:registry=https://npm.internal.example/
registry=https://npm.internal.example/
```

```bash
# Python: one index only (a proxy that also serves the public packages)
pip install --index-url https://pypi.internal.example/simple/ \
            --require-hashes -r requirements.txt
```

## Install scripts and secrets

Even a correct package can run code at install time (`postinstall` in npm, `setup.py` in older Python packages). OWASP's advice is to run those scripts in a context **without secrets**.

A practical shape: split the pipeline in two jobs. The first installs and builds without any secret, and hands the result over as an artifact. The second, which has credentials, only publishes or deploys that artifact and never runs `install`.

```yaml
{% raw %}# vulnerable: install scripts run in the same job that holds the publish token
jobs:
  release:
    runs-on: ubuntu-latest
    env:
      NPM_TOKEN: ${{ secrets.NPM_TOKEN }}
    steps:
      - uses: actions/checkout@<full-40-char-commit-sha>   # v7.x.y
      - run: npm install
      - run: npm publish{% endraw %}
```

```yaml
{% raw %}# fixed: build job has no secrets and no install scripts; publish job never installs
permissions:
  contents: read
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@<full-40-char-commit-sha>   # v7.x.y
        with: { persist-credentials: false }
      - run: npm ci --ignore-scripts
      - run: npm run build && npm pack
      - uses: actions/upload-artifact@<full-40-char-commit-sha>   # v7.x.y
        with: { name: pkg, path: "*.tgz" }
  publish:
    needs: build
    runs-on: ubuntu-latest
    environment: release
    steps:
      - uses: actions/download-artifact@<full-40-char-commit-sha>   # v8.x.y
        with: { name: pkg }
      - run: npm publish ./*.tgz
        env:
          NODE_AUTH_TOKEN: ${{ secrets.NPM_TOKEN }}{% endraw %}
```

> **Note:** `--ignore-scripts` also stops packages that legitimately need a build step (native modules). Allow those by name, or run `npm rebuild <pkg>` in a step that has no secrets. In GitLab CI the same split is two jobs, with the second one using the protected variable and `artifacts:` from the first.

Complete prevention is not realistic, because there are too many package managers and settings. Add **detection**: log what the proxy served, alert on a new package name, and keep the job's egress limited so a script that runs cannot easily send data out (the PBAC module).

> **Key idea:** make the build fetch only the versions you locked, from one source that you control, and run install scripts where there is nothing to steal.
