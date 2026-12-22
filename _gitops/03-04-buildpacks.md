---
title: "Buildpacks"
order: 4
level: containers
summary: "Turn source code into an image without a Dockerfile: Cloud Native Buildpacks detect your stack and build it."
topics: ["Buildpacks", "pack", "builders", "platform"]
takeaways:
  - "Buildpacks go from source to image in three phases: detect, build, export."
  - "The run image is separate from the build base, so you can rebase onto a patched one without rebuilding."
  - "`pack builder suggest` lists builders; pick one that is still maintained."
  - "Use a Dockerfile for total control or odd needs, buildpacks for a fleet of similar services."
  - "Pin the builder and take it from a trusted source, since it runs build code."
---

## Source in, image out

Cloud Native Buildpacks (CNCF project) inspect your source, choose the right buildpacks, and produce an OCI image with a sensible start command. A platform team can keep the build logic and base images current in one place, and every app gets the same treatment.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 700 48" role="img" aria-label="Buildpacks take source code, detect the language, build it with the matching buildpack, and export an OCI image.">
    <defs><marker id="g0304-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M129 22H189" marker-end="url(#g0304-arrow)" />
    <path class="edge" d="M318 22H378" marker-end="url(#g0304-arrow)" />
    <path class="edge" d="M507 22H567" marker-end="url(#g0304-arrow)" />
    <g class="node node--muted"><rect x="0" y="0" width="129" height="44" rx="8" /><text x="64" y="22">source code</text></g>
    <g class="node node--proc"><rect x="189" y="0" width="129" height="44" rx="8" /><text x="253" y="22">detect</text></g>
    <g class="node node--proc"><rect x="378" y="0" width="129" height="44" rx="8" /><text x="442" y="22">build</text></g>
    <g class="node node--ok"><rect x="567" y="0" width="129" height="44" rx="8" /><text x="631" y="22">export</text></g>
  </svg>
  <figcaption>Two phases do the work: detect picks buildpacks, build runs them</figcaption>
</figure>

| Phase | What happens |
|---|---|
| detect | each buildpack looks for its marker (`package.json`, `pom.xml`, `requirements.txt`, `go.mod`) and says yes or no |
| build | the chosen buildpacks install a runtime, fetch dependencies, compile |
| export | layers and metadata (including a bill of materials) become the image |

## Parts

| Part | Role |
|---|---|
| `pack` | the CLI; runs the build, needs a container runtime for local use |
| builder | an image that bundles buildpacks and a build base; you choose one |
| run image | the base the final app runs on, separate from the build base |
| lifecycle | the program inside the builder that runs the phases |

Because the run image is separate, an operator can **rebase** an image onto a patched run image without rebuilding the app.

## Try it

```bash
pack builder suggest
pack build site --builder <builder-image> --path .
docker run --rm -p 3000:3000 site
```

`pack builder suggest` lists builders from a few vendors (Paketo, Google, Heroku). Pick one that is still maintained and matches your language: the builder set and its stack versions change often, so check the current project pages instead of copying a tag from an old tutorial. The current `pack` release at the time of writing is v0.41.0.

## Dockerfile or buildpacks

| | Dockerfile | Buildpacks |
|---|---|---|
| Control | total | within what the builder offers |
| Skill needed per app | Dockerfile knowledge | almost none |
| Patching base layers | rebuild each app | rebase or rebuild with a new builder |
| SBOM | add a step yourself | produced by the build |
| Odd requirements | easy | may need a custom buildpack |

For a fleet of similar services, buildpacks cut repeated work. For something unusual, a Dockerfile is simpler. Either way, read [provenance]({{ site.baseurl }}{% link _ctr/03-05-provenance.md %}) for what to record about how the image was made.

> **Note:** Buildpacks run build code from the builder image. Treat the builder like any other dependency: pin it, and take it from a source you trust.

> **Key idea:** Buildpacks move the Dockerfile knowledge from every app team to a shared, patchable builder.
