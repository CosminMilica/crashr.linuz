---
title: "Content store"
order: 4
level: tg-scale
summary: "How the content addressable store (CAS) avoids downloading and copying the same module source again: probes, hard links, read-only files, mutable sources and offline runs."
topics: ["CAS", "hard links", "--no-cas", "--cas-offline", "mutable"]
takeaways:
  - "The content addressable store (CAS) fetches each source once, filed by a fingerprint of its bytes, and is on by default."
  - "A cheap probe (`git ls-remote`) decides hit or miss, and units get hard links instead of copies."
  - "Store files are read-only because many units share them; set `mutable = true` for a unit that must edit its sources."
  - "Pinned sources are trusted for 24 hours without a network call; branches and plain HTTP URLs are probed every run."
  - "`--no-cas` is the escape hatch when you suspect the store; deleting the whole store is safe, part of it is not."
---

## The same source, again and again

Provider caching saves the plugins. The **content addressable store** (CAS) saves the other half: the Terraform source that every unit downloads. Fifty units that use `git::...//vpc?ref=v1.0.0` would clone the same repository fifty times. The CAS fetches it once and gives each unit the same files.

It also speeds up catalog cloning (see the Catalog module) and stack generation. It is on by default, so most of this module explains what you will see, not what you have to configure.

## Content addressing

A store is called content addressable when a file is filed under a fingerprint of its bytes, not under its name or origin. Two files with the same bytes get the same fingerprint, so they are stored once, however many sources or repositories contain them. For Git sources the fingerprint is Git's own object hash; for the other sources it is a SHA-256 of each file.

The store lives in your user cache directory and is organized like this:

```text
~/.cache/terragrunt/cas/store/
├── blobs/     file contents, one file per fingerprint
├── trees/     how a fetched source is laid out
├── git/       one bare repository per remote URL
├── probes/    recorded answers to "what does this source resolve to?"
├── gitfiles/  .git files a source asked to keep
└── synth/     trees made while generating stacks
```

| Platform | Location |
|---|---|
| Linux | `$XDG_CACHE_HOME/terragrunt/cas`, else `~/.cache/terragrunt/cas` |
| macOS | `~/Library/Caches/terragrunt/cas` |
| Windows | `%LocalAppData%\terragrunt\cas` |

Files in `blobs/` and `trees/` are named `ab/ab12...`: the first two characters are a folder, so no directory grows huge.

## Hit or miss

Before it downloads anything, Terragrunt asks the remote a cheap question, a **probe**. For Git it is `git ls-remote`, which tells which commit a tag or branch points at without transferring any objects. The answer is the cache key.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 746 214" role="img" aria-label="Source fetch with the content store. Probe the source for a cache key. If the key is in the store, hit: read the tree and hard link the files into the unit. If not, miss: fetch the source, ingest the files into the store, then hard link them into the unit.">
    <defs><marker id="cas-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="80" width="150" height="50" rx="8" /><text x="76" y="110">probe</text></g>
    <g class="node node--call"><rect x="221" y="80" width="150" height="50" rx="8" /><text x="296" y="110">in the store?</text></g>
    <g class="node node--muted"><rect x="441" y="10" width="150" height="50" rx="8" /><text x="516" y="40">fetch + ingest</text></g>
    <g class="node node--ok"><rect x="591" y="150" width="150" height="50" rx="8" /><text x="666" y="180">hard link</text></g>
    <path class="edge" d="M151 105H221" marker-end="url(#cas-head)" />
    <path class="edge" d="M371 95L441 45" marker-end="url(#cas-head)" />
    <path class="edge" d="M371 115L591 175" marker-end="url(#cas-head)" />
    <path class="edge" d="M591 45L666 150" marker-end="url(#cas-head)" />
    <text class="edge-label" x="400" y="56">miss</text>
    <text class="edge-label" x="420" y="162">hit: no download</text>
  </svg>
  <figcaption>A hit costs one small probe. A miss costs one fetch, and every later unit gets a hit</figcaption>
</figure>

On a miss, Terragrunt fetches into a bare repository kept per remote URL (shallow for a tag or branch), hashes each file into `blobs/` and records the layout in `trees/`. Units that ask for the same URL at the same time share one fetch.

## Hard links

The last step does not copy. It makes a **hard link** from the store file to the unit's cache folder: two names for one file on disk (the inode idea from the Linux course's [Inodes]({{ site.baseurl }}{% link _modules/04-06-inodes.md %}) module). The evidence is in `ls -li`, which prints the inode number first and the link count after the permissions. Two units fetched the same tag:

```console
$ ls -li app/.terragrunt-cache/*/*/modules/pet/ db/.terragrunt-cache/*/*/modules/pet/
app/.terragrunt-cache/.../modules/pet/:
90150378 -r--r--r--@ 3 ... 152 README.md
90150376 -r--r--r--@ 5 ... 449 main.tf
90150431 -rw-r--r--@ 1 ... 155 terragrunt.hcl

db/.terragrunt-cache/.../modules/pet/:
90150378 -r--r--r--@ 3 ... 152 README.md
90150376 -r--r--r--@ 5 ... 449 main.tf
90150436 -rw-r--r--@ 1 ... 154 terragrunt.hcl
```

`main.tf` and `README.md` have the same inode in both units and a link count above one: the files exist once. `terragrunt.hcl` is each unit's own file, copied from its directory, so the inodes differ.

If hard links are impossible (another filesystem, an operating system without them), Terragrunt copies instead.

### Read-only files

Because many units share the file, store files are read-only. Editing one in place would change every other unit, so the write fails with a permission error. If you really want to edit a fetched source in its cache folder, mark it `mutable`:

```hcl
terraform {
  source  = "git@github.com:acme/infrastructure-modules.git//vpc?ref=v1.0.0"
  mutable = true
}
```

The unit then gets files of its own. On APFS, btrfs and XFS with reflink support they are copy-on-write clones that cost disk space only for what you change; elsewhere they are full copies. Without the CAS, sources are plain writable copies anyway. `mutable` also exists on `unit` and `stack` blocks and on `generate` blocks.

## Controls

| Flag | Effect |
|---|---|
| `--no-cas` (`TG_NO_CAS`) | skip the store and clone sources directly; available on `run`, `stack generate`, `stack run` and `catalog` |
| `--cas-clone-depth` | the `--depth` of Git clones: `1` by default, `-1` for the full history (write it as `--cas-clone-depth=-1`) |
| `--cas-offline` | never contact a remote; answer every source from recorded probes |
| `--cas-refresh` | ignore recorded probes and ask every remote again |
| `--cas-probe-ttl 10m` | trust a recorded probe of a movable source for that long |

`--no-cas` is the way out when you suspect the store. With it, the same run produces ordinary writable files, with one inode each. Deleting the whole store is also safe when no Terragrunt process is running; it is rebuilt. Never delete only part of it.

### Probes and offline runs

Every probe answer is recorded under `probes/`, keyed by the source URL, and a recorded answer may stand in for a fresh probe only when the source cannot change underneath it:

| Source | Trusted |
|---|---|
| pinned: a Git version tag such as `v1.0.0`, an S3 object version, an OCI digest, an exact registry module version, a full Mercurial node | 24 hours |
| movable: a Git branch or `HEAD`, a plain HTTP URL, an OCI tag | never; probed on every run, unless `--cas-probe-ttl` says otherwise |

That is another reason to pin: a pinned source can be served without any network call, and a branch needs one on every run.

`--cas-offline` takes this further, for a build machine without network access. Fill the store once while online, then run offline:

```console
$ terragrunt run --all --experiment offline-cas init
$ mv ../lib ../lib.away            # the remote is now unreachable
$ terragrunt run --all --experiment offline-cas --cas-offline init
...
   Succeeded    2
```

If a source was never probed, or its files are not in the store, the run stops with an error naming that source. `--cas-offline` and `--cas-refresh` cannot be combined. To prepare a host that never goes online, run once on a connected host and copy the `store` folder to the other host's CAS directory while no Terragrunt runs, keeping permissions (`cp -a` or `tar -p`). Both hosts must use identical source URLs.

> **Note:** In Terragrunt 1.2 the three `--cas-*` probe flags need `--experiment offline-cas`. A first attempt without it fails with `--cas-offline requires the 'offline-cas' experiment to be enabled`.

## Stacks with relative sources

Authors of stacks in a catalog can write relative `source` paths between components and add `update_source_with_cas = true`. During stack generation Terragrunt rewrites them to stored `cas::` references, so the catalog is fetched once and the generated files are deterministic. The `source` must then be a literal string, and `--no-cas` is an error for that configuration. The Dependencies & stacks section covers stacks themselves.

> **Key idea:** The CAS keeps each file of each fetched source once, filed by its fingerprint, and hard links it into every unit. Pin your sources so probes can be answered from the store, use `mutable = true` for the rare unit that must edit its sources, and use `--no-cas` to rule the store out.
