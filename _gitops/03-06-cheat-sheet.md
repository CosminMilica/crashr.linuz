---
title: "Cheat sheet"
order: 6
level: containers
summary: "Section 3 on one page: image build tools, commands and the Shipwright objects."
topics: ["cheat sheet"]
---

## Containers on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/03-01-dockerfiles.md %}">Dockerfiles</a></h3>
    <dl>
      <dt><code>docker build -t name:tag .</code></dt><dd>build from the Dockerfile in this directory</dd>
      <dt><code>docker push name:tag</code></dt><dd>send it to the registry</dd>
      <dt><code>FROM</code> <code>COPY</code> <code>RUN</code></dt><dd>base, add files, run at build time</dd>
      <dt><code>USER</code> <code>ENTRYPOINT</code> <code>CMD</code></dt><dd>non-root user, program, default args</dd>
      <dt>layer order</dt><dd>rarely changed first, source code last</dd>
      <dt><code>name@sha256:...</code></dt><dd>the exact content; best for manifests</dd>
      <dt><code>:latest</code></dt><dd>avoid in GitOps</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/03-02-jib.md %}">Jib</a></h3>
    <dl>
      <dt><code>jib:build</code></dt><dd>push to a registry, no daemon</dd>
      <dt><code>jib:dockerBuild</code></dt><dd>load into local Docker</dd>
      <dt><code>jib:buildTar</code></dt><dd>write an image tarball</dd>
      <dt><code>-Dimage=...</code></dt><dd>target image name</dd>
      <dt>layers</dt><dd>dependencies, resources, classes</dd>
      <dt>base image</dt><dd>set <code>from.image</code> and pin it</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/03-03-buildah.md %}">Buildah</a></h3>
    <dl>
      <dt><code>buildah from IMG</code></dt><dd>create a working container</dd>
      <dt><code>buildah run C -- cmd</code></dt><dd>run a command in it</dd>
      <dt><code>buildah copy C src dst</code></dt><dd>add files</dd>
      <dt><code>buildah config</code></dt><dd>set port, cmd, entrypoint</dd>
      <dt><code>buildah commit C name</code></dt><dd>turn it into an image</dd>
      <dt><code>buildah build -t name .</code></dt><dd>build from a Dockerfile</dd>
      <dt>Podman, Skopeo</dt><dd>run containers, copy images</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/03-04-buildpacks.md %}">Buildpacks</a></h3>
    <dl>
      <dt><code>pack build NAME --builder B</code></dt><dd>source to image</dd>
      <dt><code>pack builder suggest</code></dt><dd>list builders</dd>
      <dt>detect, build, export</dt><dd>the three phases</dd>
      <dt>builder</dt><dd>buildpacks + build base</dd>
      <dt>run image</dt><dd>base for the final app, can be rebased</dd>
      <dt>pin the builder</dt><dd>it is a build-time dependency</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/03-05-in-cluster-builds.md %}">In-cluster builds</a></h3>
    <dl>
      <dt><code>Build</code></dt><dd>source + strategy + output</dd>
      <dt><code>BuildRun</code></dt><dd>one execution; create it with <code>kubectl create</code></dd>
      <dt><code>ClusterBuildStrategy</code></dt><dd>the engine recipe</dd>
      <dt><code>shipwright.io/v1beta1</code></dt><dd>current API version</dd>
      <dt><code>output.pushSecret</code></dt><dd>registry credentials Secret</dd>
      <dt>kaniko</dt><dd>archived 2025-06-03; use BuildKit or Buildah</dd>
    </dl>
  </section>
</div>
