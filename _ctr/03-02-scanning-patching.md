---
title: "Scanning & patching"
order: 2
level: images
summary: "Find known vulnerabilities in images with Trivy and Grype, gate builds on the result, and fix by rebuilding and redeploying, never by patching a running container."
topics: ["Trivy", "Grype", "SBOM", "rebuild don't patch"]
takeaways:
  - "An image rots as new CVEs appear, so scan at build, in the registry on a schedule, at deploy and while running."
  - "A scanner is a gate only with an exit code: `trivy --exit-code 1` or `grype --fail-on high`."
  - "Triage by fixed or not, reachability (VEX), and exploitation signals (CISA KEV, EPSS); severity alone is not risk."
  - "Fix by rebuilding with `docker build --pull --no-cache` and redeploying, never `apt-get upgrade` inside a running container."
  - "Automate with Renovate or Dependabot and scheduled rebuilds; an SBOM is only a list until something reads it."
---

## Why images need scanning

An image is clean on the day you build it and slowly goes bad: new CVEs are published against the packages inside it while the image itself never changes. Old host-based scanners do not help much, because they look at a long-lived machine, not at a pile of short-lived containers. You need a scanner that reads the **image**, in your pipeline, and runs again later.

A **vulnerability scanner** does three things:

1. It unpacks the image and builds an inventory: OS packages (`dpkg`, `apk`, `rpm` databases) and language dependencies (`go.mod` data embedded in Go binaries, `package-lock.json`, Python `dist-info`, Java JARs).
2. It looks each component up in vulnerability databases (distribution security trackers, the GitHub advisory database, NVD).
3. It prints a list: component, installed version, CVE, severity, and the **fixed version** if one exists.

For CVE and CVSS themselves see [The vulnerability cycle]({{ site.baseurl }}{% link _sec/27-07-vulnerability-cycle.md %}).

## Tools

| Tool | Notes |
|---|---|
| **Trivy** (Aqua) | one binary: vulnerabilities, secrets, misconfigurations (`trivy config`), licences, SBOM output. Used inside Harbor. |
| **Grype** (Anchore) | vulnerabilities only; pairs with **Syft**, which makes the SBOM |
| **Docker Scout** | built into Docker Desktop and Docker Hub; compares an image to its base |
| Registry scanners | Amazon ECR, Google Artifact Registry, Azure and others scan on push |
| Clair, older tools | still around, less used for new set-ups |

Both main tools are free and run as a container or a single binary. Basic use:

```
$ trivy image myapp:1.4.2                                   # all findings
$ trivy image --severity HIGH,CRITICAL --ignore-unfixed \
      --exit-code 1 myapp:1.4.2                             # CI gate: fail on fixable HIGH+
$ trivy image --scanners secret myapp:1.4.2                 # look for keys and tokens
$ trivy config .                                            # Dockerfiles, Kubernetes YAML, Terraform

$ grype myapp:1.4.2 --fail-on high                          # same idea with Grype
```

> **Note:** an exit code makes a scanner a **gate**. Without `--exit-code 1` (Trivy) or `--fail-on` (Grype) the command prints a report and the pipeline stays green.

## Where to scan

The pipeline scans at four points, each catching a different failure.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 216" role="img" aria-label="Pipeline: build, then scan, then push to the registry, then a deploy gate, then the cluster. A failed deploy gate rejects the image. When a new CVE is published, the registry's periodic rescan triggers a rebuild on a fixed base image, which loops back to build.">
    <defs><marker id="scan-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M101 62H151" marker-end="url(#scan-head)" />
    <path class="edge" d="M251 62H301" marker-end="url(#scan-head)" />
    <path class="edge" d="M421 62H471" marker-end="url(#scan-head)" />
    <path class="edge" d="M601 62H651" marker-end="url(#scan-head)" />
    <path class="edge" d="M361 84V150" marker-end="url(#scan-head)" />
    <path class="edge" d="M536 84V150" marker-end="url(#scan-head)" />
    <path class="edge" d="M301 172H51V84" marker-end="url(#scan-head)" />
    <text class="edge-label" x="276" y="50">pass</text>
    <text class="edge-label" x="446" y="50">pull</text>
    <text class="edge-label" x="626" y="50">ok</text>
    <text class="edge-label" x="410" y="122">new CVE</text>
    <text class="edge-label" x="566" y="122">bad</text>
    <text class="edge-label" x="176" y="160">fixed base image</text>
    <g class="node node--proc"><rect x="1" y="40" width="100" height="44" rx="8" /><text x="51" y="62">build</text></g>
    <g class="node node--call"><rect x="151" y="40" width="100" height="44" rx="8" /><text x="201" y="62">scan</text></g>
    <g class="node node--muted"><rect x="301" y="40" width="120" height="44" rx="8" /><text x="361" y="62">registry</text></g>
    <g class="node node--call"><rect x="471" y="40" width="130" height="44" rx="8" /><text x="536" y="62">deploy gate</text></g>
    <g class="node node--ok"><rect x="651" y="40" width="108" height="44" rx="8" /><text x="705" y="62">cluster</text></g>
    <g class="node node--proc"><rect x="301" y="150" width="120" height="44" rx="8" /><text x="361" y="172">rebuild</text></g>
    <g class="node node--muted"><rect x="471" y="150" width="130" height="44" rx="8" /><text x="536" y="172">reject</text></g>
  </svg>
  <figcaption>A scan in the build, a rescan of what is stored, and a check before deploy; a new CVE sends an old image back to the build</figcaption>
</figure>

| Point | Catches |
|---|---|
| **Build (CI)** | a fresh image with known flaws; fail the build before it is pushed |
| **Registry, on a schedule** | images that were clean at build time but have new CVEs now; NIST also asks for vulnerability data to be visible centrally |
| **Deploy gate** | an unscanned or failed image reaching production (an admission policy in Kubernetes, see the Pod security section) |
| **Running workloads** | images that have been running for months; rescan what is deployed and alert |

A daily rescan of what runs in production is a sensible default; tune it to your risk.

## Reading results

A long list is normal. Sort it before you react:

- **Fixed or not.** `--ignore-unfixed` hides CVEs with no patch yet. You cannot fix those by rebuilding, so track them separately instead of blocking every build.
- **Is it reachable?** A flaw in a package that your program never calls is real but low priority. A **VEX** statement ("affected" / "not affected" with a reason) records such a decision in a machine-readable way, so it is not argued again at every scan. Trivy and Grype can read VEX documents.
- **Severity is not risk.** CVSS describes the flaw, not your system. Combine it with whether an exploit is known to be used (the CISA KEV catalogue) and the EPSS score, which estimates exploitation probability.
- **Exceptions need an owner and an end date.** A permanent ignore file turns into a hole.

Scanners miss things too. They only know *published* CVEs, so a zero-day or a backdoor is invisible. Binaries without package metadata can hide components. And a scanner's database ages: update it on every run.

## Rebuild, don't patch

Containers are replaced, not repaired. The wrong fix:

```
$ docker exec -it web sh -c 'apt-get update && apt-get upgrade -y'   # do not do this
```

It changes one container, is lost at the next restart or scale-out, is not reviewed, and leaves the image in the registry vulnerable. The right fix:

1. Update the cause: the base image tag or digest, or the vulnerable dependency in your lock file.
2. Rebuild with fresh layers: `docker build --pull --no-cache -t myapp:1.4.3 .` (`--pull` fetches the newest base, `--no-cache` stops Docker reusing an old `apt-get upgrade` layer).
3. Scan, push, and roll out the new image. The orchestrator replaces the old containers.

Make it automatic, because a patch you must remember is a patch you will skip:

- A bot such as Renovate or Dependabot opens a pull request when the base image or a dependency has a new version (also for digests, see the Provenance module).
- A **scheduled rebuild** (for example weekly) picks up OS fixes even when your code did not change.
- Use a base from a source that publishes fixes quickly, and keep the number of base images small so one update fixes many services.

> **Note:** "rebuild" only helps if the newer package is actually in the repository you install from. If the distribution has not fixed it yet, the scan will still fail: that is when an exception with an end date is correct.

## SBOMs at a glance

An **SBOM** (software bill of materials) is the inventory the scanner builds, saved as a file. Two formats dominate: **SPDX** and **CycloneDX**. They let you answer "which images contain library X?" without unpacking anything, and let you rescan old inventories when a new CVE appears. How SBOMs fit into signing and SLSA is in [DevSecOps]({{ site.baseurl }}{% link _sec/27-06-devsecops.md %}).

```
$ syft myapp:1.4.2 -o spdx-json > sbom.spdx.json              # make an SBOM with Syft
$ trivy image --format cyclonedx --output sbom.cdx.json myapp:1.4.2
$ grype sbom:sbom.spdx.json --fail-on high                    # scan the file, no image needed
$ docker buildx build --sbom=true --provenance=mode=max \
      -t registry.example.com/myapp:1.4.3 --push .            # BuildKit attaches both to the image
```

> **Note:** an SBOM is only a list. It protects nobody until a process reads it and reacts to what it finds.

> **Key idea:** scan the image at build, in the registry and before deploy; gate on fixable HIGH and CRITICAL findings; and fix by rebuilding from a newer base and redeploying, never by patching a running container.
