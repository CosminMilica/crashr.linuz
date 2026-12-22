---
title: "Cheat sheet"
order: 7
level: build-systems
summary: "Section 4 on one page: build tools, hermeticity, caching, targets and tool choice."
topics: ["cheat sheet"]
---

## Build systems on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/04-01-why-build-tools.md %}">Why build tools</a></h3>
    <dl>
      <dt>fast + correct</dt><dd>the two goals; older tools trade one for the other</dd>
      <dt>script</dt><dd>slow, fragile, depends on the machine</dd>
      <dt>one entry point</dt><dd>CI calls the same command a developer runs</dd>
      <dt>pin tools</dt><dd><code>.bazelversion</code>, <code>gradlew</code>, <code>.nvmrc</code>, toolchain files</dd>
      <dt>stale build</dt><dd>a dependency nobody declared</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/04-02-tasks-and-artifacts.md %}">Tasks &amp; artifacts</a></h3>
    <dl>
      <dt>task-based</dt><dd>Make, Maven, Gradle, npm scripts: you write the steps</dd>
      <dt>artifact-based</dt><dd>Bazel, Buck2, Pants: you declare targets</dd>
      <dt>why artifact wins</dt><dd>the tool sees inputs and outputs: parallel, incremental, cacheable</dd>
      <dt>the cost</dt><dd>less freedom, BUILD files, a rule for every odd step</dd>
      <dt>hybrids</dt><dd>Gradle, Nx, Turborepo hash declared inputs and cache tasks</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/04-03-hermetic-builds.md %}">Hermetic builds</a></h3>
    <dl>
      <dt>hermetic</dt><dd>only declared inputs: sources, deps, tools, flags</dd>
      <dt>sandbox</dt><dd>an action sees only its declared files</dd>
      <dt><code>MODULE.bazel</code></dt><dd>Bzlmod dependencies; commit <code>MODULE.bazel.lock</code></dd>
      <dt>lockfile + hash</dt><dd>every external input pinned and checked</dd>
      <dt>mirror or vendor</dt><dd>do not depend on someone else's uptime</dd>
      <dt>reproducible</dt><dd>bit-identical output; stricter than hermetic</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/04-04-remote-caching.md %}">Remote caching</a></h3>
    <dl>
      <dt>cache key</dt><dd>hash of inputs; same key, same output</dd>
      <dt>levels</dt><dd>local cache, remote cache, remote execution</dd>
      <dt><code>--config=ci</code></dt><dd>CI-only flags in <code>.bazelrc</code></dd>
      <dt>write access</dt><dd>trusted branches only; pull requests read only</dd>
      <dt>measure</dt><dd>hit rate and time to feedback</dd>
      <dt>fallback</dt><dd>the build must still work with the cache off</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/04-05-targets-and-dependencies.md %}">Targets &amp; deps</a></h3>
    <dl>
      <dt>small targets</dt><dd>a change touches only itself and its dependents</dd>
      <dt>1:1:1</dt><dd>one directory, one package, one target</dd>
      <dt>visibility</dt><dd>as narrow as possible; public only for real libraries</dd>
      <dt>strict deps</dt><dd>list every direct dependency, let a tool maintain it</dd>
      <dt>one version</dt><dd>one pinned version of each library, upgraded on purpose</dd>
      <dt><code>rdeps</code></dt><dd>what would rebuild if this changes</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/04-06-choosing-a-tool.md %}">Choosing a tool</a></h3>
    <dl>
      <dt>one language</dt><dd>native tool, lockfile, CI cache</dd>
      <dt>JS monorepo</dt><dd>Nx or Turborepo</dd>
      <dt>JVM</dt><dd>Gradle (or Maven)</dd>
      <dt>big polyglot repo</dt><dd>Bazel, Buck2 or Pants</dd>
      <dt>adopt in steps</dt><dd>one command, pin, cache, then migrate piece by piece</dd>
      <dt>affected only</dt><dd><code>nx affected</code>, <code>turbo --filter</code>, <code>--changed-since</code></dd>
    </dl>
  </section>
</div>
