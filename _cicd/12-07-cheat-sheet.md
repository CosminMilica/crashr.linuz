---
title: "Cheat sheet"
order: 7
level: containers-in-ci
summary: "Section 12 on one page: adoption order, Dockerfile and cache rules, builders, tags and digests, pipeline shape, Deployment settings and release strategies."
topics: ["cheat sheet"]
---

## Containers in CI on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/12-01-why-containers.md %}">Why containers</a></h3>
    <dl>
      <dt>one image</dt><dd>built once, same on laptop, CI and production</dd>
      <dt><code>docker compose up</code></dt><dd>whole app for dev; <code>--wait</code> in CI</dd>
      <dt><code>services:</code></dt><dd>disposable databases for a CI job</dd>
      <dt>job <code>container:</code></dt><dd>pins the build tools by image</dd>
      <dt>order</dt><dd>Dockerfile, Compose, e2e in CI, auto staging, production</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/12-02-fast-builds.md %}">Fast builds</a></h3>
    <dl>
      <dt>cache rule</dt><dd>first changed step rebuilds everything after it</dd>
      <dt>order</dt><dd>manifest, install, then <code>COPY . .</code></dd>
      <dt><code>--target test</code></dt><dd>multi-stage as separate build targets</dd>
      <dt>cache mount</dt><dd><code>RUN --mount=type=cache</code> keeps downloads out of layers</dd>
      <dt><code>--cache-to ...,mode=max</code></dt><dd>export the cache; runners start empty</dd>
      <dt>backends</dt><dd>registry, <code>gha</code>, local dir</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/12-03-builders-and-tags.md %}">Builders &amp; tags</a></h3>
    <dl>
      <dt>Buildx</dt><dd>default on an ephemeral runner</dd>
      <dt>rootless BuildKit, Buildah</dt><dd>no privileged daemon in Kubernetes CI</dd>
      <dt>kaniko</dt><dd>archived June 2025; not for new pipelines</dd>
      <dt>tag</dt><dd>commit SHA for people; never <code>latest</code></dd>
      <dt>digest</dt><dd>deploy and sign this</dd>
      <dt>promote</dt><dd>re-tag the tested image, never rebuild</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/12-04-image-pipeline.md %}">Image pipeline</a></h3>
    <dl>
      <dt>PRs</dt><dd>build and test, never push</dd>
      <dt>main</dt><dd>push, output the digest</dd>
      <dt>smoke test</dt><dd>run the built image, poll health</dd>
      <dt>scan</dt><dd>the built image, not the base</dd>
      <dt><code>permissions:</code></dt><dd>read by default, <code>packages: write</code> on the push job</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/12-05-deployments.md %}">Deployments</a></h3>
    <dl>
      <dt>declarative</dt><dd><code>kubectl apply</code> of YAML in Git</dd>
      <dt>Deployment</dt><dd>owns ReplicaSets, which own pods</dd>
      <dt><code>maxSurge</code> / <code>maxUnavailable</code></dt><dd>pace; <code>1</code> / <code>0</code> never dips</dd>
      <dt>readiness probe</dt><dd>the gate for rollout and traffic</dd>
      <dt><code>rollout status</code></dt><dd>make the pipeline wait and fail</dd>
      <dt><code>rollout undo</code></dt><dd>back one ReplicaSet; Git must follow</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/12-06-labels-and-strategies.md %}">Labels &amp; strategies</a></h3>
    <dl>
      <dt>selector</dt><dd>Service sends to ready pods that match</dd>
      <dt>rolling</dt><dd>default; mixed versions for a while</dd>
      <dt>blue/green</dt><dd>flip the selector; double capacity</dd>
      <dt>canary</dt><dd>few pods of v2; needs trusted metrics</dd>
      <dt>exact split</dt><dd>ingress, Gateway API, mesh or Argo Rollouts, Flagger</dd>
    </dl>
  </section>
</div>
