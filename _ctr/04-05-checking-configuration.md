---
title: "Checking config"
order: 5
level: running-containers
summary: "CIS Docker Benchmark and docker-bench-security, what they check, how to read a report, and why a point-in-time scan is not enough."
topics: ["CIS Benchmark", "docker-bench-security", "drift", "NIST 4.4.3"]
takeaways:
  - "Follow a written standard such as the CIS Docker Benchmark and automate checks, since manual review does not scale."
  - "`docker-bench-security` prints PASS, WARN, INFO or NOTE per check; triage by risk, privileged and socket mounts first."
  - "Fix the Dockerfile, Compose file or policy, not the one running container, and record exceptions with a reason."
  - "Turn each rule into an automatic check in linters, CI, scheduled host audits and admission policy so drift cannot hide."
  - "A clean benchmark does not mean the app is safe or the images are patched."
---

## Why check at all

Everything in this section is a setting someone can get wrong: a user, a mount, a flag, a daemon option. NIST calls out **insecure runtime configurations** and asks for two things: follow a written standard, and **automate** compliance, because manual review does not scale to hundreds of short-lived containers.

The standard most people use is the **CIS Docker Benchmark**, from the Center for Internet Security. It is a long, numbered list of recommendations, each with a rationale, an audit command and a remediation. It has several editions over time that follow Docker's releases, so check the CIS site for the one that matches your Docker Engine instead of trusting a number quoted in a blog post. Its parts:

| Part | Examples of what it checks |
|---|---|
| Host configuration | a separate partition for `/var/lib/docker`, auditd rules for the Docker files and socket |
| Daemon configuration | no insecure registries, TLS if the API is on the network, user namespaces or rootless where possible, live restore, logging driver |
| Daemon files | ownership and permissions of `docker.sock`, `daemon.json` and TLS keys |
| Images and build | a non-root `USER`, `HEALTHCHECK`, no secrets in the Dockerfile, trusted base images |
| Container runtime | no `--privileged`, no sensitive host mounts, AppArmor or SELinux on, no `--pid=host`, memory and CPU limits, read-only root, `no-new-privileges`, no `docker.sock` mount |
| Operations | image and container sprawl, security patches and updates |

Most of the runtime rows are the flags of the previous modules, so the benchmark doubles as a checklist you can read straight through. CIS also publishes benchmarks for Kubernetes and the host operating system.

## docker-bench-security

**docker-bench-security** is a script from Docker's own repository that runs the benchmark's automatable checks against the host and every running container, and prints one line per check:

```
git clone https://github.com/docker/docker-bench-security.git
cd docker-bench-security
sudo sh docker-bench-security.sh
```

Each line is `[PASS]`, `[WARN]`, `[INFO]` or `[NOTE]` with the benchmark number, such as a warning that a container has no memory limit, or that a container runs with extra capabilities. The project's README also gives a one-line `docker run` that packages the script in a container; to do that it mounts host paths and the Docker socket, so it needs the same care you give any container with those rights (previous module). Run it on a host you own, and read what it asks for before you run it.

How to use the output:

1. **Triage by risk**, not by count: `--privileged`, a mounted socket and an exposed daemon port come before a missing logging option.
2. **Fix at the source**: change the Dockerfile, Compose file, daemon config or the platform policy, not the one running container.
3. **Record exceptions** with a reason: some warnings are acceptable for one system. A benchmark is advice, not law.
4. **Expect false results**: a script checks what it can see, and it cannot tell that the "database" container really is a CI runner that must be privileged.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 154" role="img" aria-label="A loop for configuration compliance: write the standard as code, scan hosts, images and running containers, review the findings, fix the source, and enforce it with admission or CI policy, then scan again continuously.">
    <defs><marker id="cc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M123 50H149" marker-end="url(#cc-head)" />
    <path class="edge" d="M273 50H299" marker-end="url(#cc-head)" />
    <path class="edge" d="M423 50H449" marker-end="url(#cc-head)" />
    <path class="edge" d="M573 50H599" marker-end="url(#cc-head)" />
    <path class="edge" d="M661 74V108H61V74" marker-end="url(#cc-head)" />
    <text class="edge-label" x="360" y="126">drift: scan again, continuously</text>
    <g class="node node--muted"><rect x="1" y="28" width="120" height="44" rx="8" /><text x="61" y="50">standard</text></g>
    <g class="node node--proc"><rect x="151" y="28" width="120" height="44" rx="8" /><text x="211" y="50">scan</text></g>
    <g class="node node--call"><rect x="301" y="28" width="120" height="44" rx="8" /><text x="361" y="50">triage</text></g>
    <g class="node node--proc"><rect x="451" y="28" width="120" height="44" rx="8" /><text x="511" y="50">fix source</text></g>
    <g class="node node--ok"><rect x="601" y="28" width="120" height="44" rx="8" /><text x="661" y="50">enforce</text></g>
  </svg>
  <figcaption>A scan is a snapshot; the loop that fixes the source and enforces the rule is what keeps it true</figcaption>
</figure>

## Beyond a one-off scan

NIST is blunt: tools that scan once "do not scale". New containers appear, flags change, someone runs a quick `--privileged` fix and forgets it. So turn each check into something that runs without a person:

| Where | Tool or setting | Catches |
|---|---|---|
| editor and CI | a Dockerfile linter (hadolint) and a misconfiguration scanner (for example Trivy's config mode) on Dockerfiles, Compose files and manifests | root user, `latest` tags, `ADD` from URLs, secrets in `ENV` |
| image build | an image scanner and a CIS-style image checker | outdated packages, missing `USER` |
| host | docker-bench-security on a schedule, or a configuration-management audit of `daemon.json` and socket permissions | daemon and file settings |
| running containers | `docker inspect` queries (see the previous module), runtime detection, cluster policy | privileged, host mounts, added capabilities |
| the platform | admission or policy engines in Kubernetes, which refuse a pod that breaks the rule (Pod security section) | everything above, at deploy time |

NIST also recommends mandatory access control (SELinux or AppArmor) and the runtime's default seccomp profile as a floor for every container, and custom profiles for risky apps. Those are covered in the Linux isolation section.

> **Note:** a clean benchmark report says the configuration follows the checklist. It does not say the application is safe, the images are patched, or nobody can reach the Docker socket from another machine.

> **Key idea:** write the standard down (start with the CIS Docker Benchmark), scan with docker-bench-security and linters, fix the source rather than the container, and turn each rule into an automatic check so drift cannot hide.
