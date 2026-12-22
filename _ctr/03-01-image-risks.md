---
title: "Image risks"
order: 1
level: images
summary: "What can be wrong inside a container image: old components, bad configuration, malware, secrets baked into layers and images nobody vetted."
topics: ["image layers", "secrets in layers", "untrusted images", "NIST 800-190"]
takeaways:
  - "NIST names five image risks: vulnerable components, configuration defects, embedded malware, clear-text secrets, untrusted images."
  - "An image never changes after build, so every flaw in it ships to every container started from it."
  - "Layers are append-only: a later `rm` adds a whiteout, and the secret stays in the earlier layer."
  - "`ARG`/`ENV` secrets show in `docker history`, and `COPY . .` without `.dockerignore` carries `.env` and `.git` along."
  - "Public images are strangers' code: watch typosquatting and abandoned images, and run unvetted ones only in a throw-away setup."
---

## What an image is

An **image** is a frozen file tree plus a bit of configuration. It is stored as three kinds of object (the [OCI image format](https://github.com/opencontainers/image-spec)), each named by the SHA-256 hash of its bytes, its **digest**:

- a **manifest**: a small JSON list that points to the config and to every layer;
- a **config**: the default user, environment, entrypoint and the build history;
- **layers**: tar archives. The file tree is all layers stacked, later ones on top (see [Containers & images]({{ site.baseurl }}{% link _modules/17-02-containers.md %}) for overlay filesystems).

Why this matters for security: an image is *data you are about to run*. Whoever controls the bytes controls what runs in your cluster. And because an image never changes after it is built, every flaw in it is shipped to every container that starts from it.

## Five things that go wrong

NIST SP 800-190 groups the image risks into five. Each row is one of them, with a current example.

| Risk | What goes wrong | Typical example |
|---|---|---|
| **Vulnerable components** | The image holds old libraries or OS packages with known flaws. It was clean on build day and rots afterwards. | A base image from last year still ships an unfixed `openssl` |
| **Configuration defects** | The image is badly set up, even if all code is current. | no `USER` (runs as root), an SSH daemon, a debug shell, setuid binaries, world-writable files |
| **Embedded malware** | Someone put hostile files into a layer. | a cryptominer in a "handy" public image; a poisoned dependency pulled at build time |
| **Clear-text secrets** | Keys, tokens or passwords are inside the image. Anyone who can pull it can read them. | `.env` copied in by `COPY . .`; a cloud key in an `ENV` line |
| **Untrusted images** | You run something nobody vetted, because pulling is one command. | `docker run some-user/fix-my-app` found while debugging |

The rest of this section turns each into a defence: scanning, small images, registry controls and provenance. Running the image safely (user, mounts, flags) belongs to the Running containers section.

## Secrets that survive deletion

The most surprising item in the table is the secret you "removed". Layers are append-only: a later `rm` does not edit the layer that held the file, it adds a **whiteout** marker on top.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 276" role="img" aria-label="An image manifest points to a config and four layers. Layer 2 copies a file named tok into the image. Layer 3 runs rm tok, which only adds a whiteout marker. The file is still stored inside layer 2 and anyone who unpacks the image can read it.">
    <defs><marker id="irisk-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 136H210" />
    <path class="edge" d="M210 28V244" />
    <path class="edge" d="M210 28H250" marker-end="url(#irisk-head)" />
    <path class="edge" d="M210 82H250" marker-end="url(#irisk-head)" />
    <path class="edge" d="M210 136H250" marker-end="url(#irisk-head)" />
    <path class="edge" d="M210 190H250" marker-end="url(#irisk-head)" />
    <path class="edge" d="M210 244H250" marker-end="url(#irisk-head)" />
    <path class="edge" d="M490 136H530" marker-end="url(#irisk-head)" />
    <path class="edge" d="M490 190H530" marker-end="url(#irisk-head)" />
    <g class="node node--proc"><rect x="1" y="114" width="170" height="44" rx="8" /><text x="86" y="136">manifest</text></g>
    <g class="node node--muted"><rect x="250" y="8" width="240" height="40" rx="8" /><text x="370" y="28">config: USER, CMD</text></g>
    <g class="node node--muted"><rect x="250" y="62" width="240" height="40" rx="8" /><text x="370" y="82">layer 1: base OS</text></g>
    <g class="node node--call"><rect x="250" y="116" width="240" height="40" rx="8" /><text x="370" y="136">layer 2: COPY tok</text></g>
    <g class="node node--muted"><rect x="250" y="170" width="240" height="40" rx="8" /><text x="370" y="190">layer 3: RUN rm tok</text></g>
    <g class="node node--muted"><rect x="250" y="224" width="240" height="40" rx="8" /><text x="370" y="244">layer 4: the app</text></g>
    <g class="node node--call"><rect x="530" y="116" width="169" height="40" rx="8" /><text x="614" y="136">tok: still here</text></g>
    <g class="node node--ok"><rect x="530" y="170" width="169" height="40" rx="8" /><text x="614" y="190">.wh.tok marker</text></g>
  </svg>
  <figcaption>Deleting a file in a later layer only hides it; the earlier layer still contains it</figcaption>
</figure>

You can prove it on any image you built:

```
$ docker history --no-trunc myimage          # every build step, including ARG values and RUN lines
$ docker save myimage -o image.tar           # all layers as tar archives
$ mkdir x && tar -xf image.tar -C x
$ for l in x/blobs/sha256/*; do tar -tf "$l" 2>/dev/null | grep tmp/tok; done
tmp/tok
```

Three leaks to know:

| Where | Why it leaks |
|---|---|
| `COPY`/`ADD` of a secret file, then `rm` | the file lives on in its layer |
| `ARG` or `ENV` with a secret | the value is recorded in the config and shown by `docker history` |
| `COPY . .` without a `.dockerignore` | `.env`, `.git`, `~/.aws` copied from the build folder go along |

> **Note:** squashing the image hides the old layers but is a clean-up, not a design. The fix is to never put the secret in a layer at all: see BuildKit secret mounts in the "Small images" module.

## Reading what is inside

Before you trust an image, look at its config and contents:

```
$ docker inspect --format '{% raw %}{{.Config.User}}{% endraw %}' myimage     # empty means root
$ docker inspect --format '{% raw %}{{json .Config.Env}}{% endraw %}' myimage # secrets in the environment?
$ docker history myimage                                  # who built what, how big
$ docker run --rm --entrypoint sh myimage -c 'find / -perm -4000 -type f 2>/dev/null'   # setuid files
```

A scanner automates these checks and adds known-CVE lookups. That is the next module.

## Public images are other people's code

A public image is software from a stranger, with your database credentials a few lines later in your `docker run` line. The ways it goes wrong:

- **Typosquatting and look-alikes**: an image named almost like the real one, or a user account named like a vendor. The "official" and "verified publisher" badges on Docker Hub help, but only if you check them.
- **Abandoned images**: nobody rebuilds them, so the CVE count only grows.
- **Poisoned trusted parts**: even a respected component can be hostile. The 2024 xz backdoor reached some distribution test releases through a long social attack on a maintainer (see [Free software & free culture]({{ site.baseurl }}{% link _sec/24-02-free-software-free-culture.md %})), and a base image built from such a release would have carried it. The big picture of supply-chain attacks is covered in the Supply chain section.
- **Hostile by design**: public registries have repeatedly hosted images that run cryptominers or open a backdoor.

> **Note:** an image that "works" tells you nothing about what else it does. Treat an unvetted image like an unvetted binary: run it in a throw-away environment first, or do not run it.

## Where each risk is handled

| Risk | Defence | Module |
|---|---|---|
| Vulnerable components | scan, rebuild, redeploy | Scanning & patching |
| Configuration defects | linters, non-root user, minimal base | Small images |
| Secrets | build-time secret mounts, secret managers | Small images |
| Malware, untrusted images | trusted registries, digests, signatures | Registries, Provenance |

> **Key idea:** an image is immutable data that you run with your privileges, so every defect inside it (old code, root user, hostile files, a "deleted" secret in an earlier layer) is shipped to every container made from it.
