---
title: "Cheat sheet"
order: 7
level: delivery
summary: "Section 13 on one page: delivery versus deployment, flags, rollout strategies, rollback, configuration and releases."
topics: ["cheat sheet"]
---

## Continuous delivery on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/13-01-faster-is-safer.md %}">Faster is safer</a></h3>
    <dl>
      <dt>small batches</dt><dd>fewer changes per release, so fewer suspects and a cheaper undo</dd>
      <dt>delivery</dt><dd>always ready to ship; a human picks the moment</dd>
      <dt>deployment</dt><dd>every passing change goes to production by itself</dd>
      <dt>one door</dt><dd>the pipeline is the only way to production</dd>
      <dt>push on green</dt><dd>release a revision that already passed all tests</dd>
      <dt>keep it fast</dt><dd>a slow pipeline gets bypassed</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/13-02-feature-flags.md %}">Feature flags</a></h3>
    <dl>
      <dt>deploy vs release</dt><dd>code in production is not the same as users seeing it</dd>
      <dt>release flag</dt><dd>hide unfinished work; delete after the rollout</dd>
      <dt>kill switch</dt><dd>turn a risky part off in seconds; keep it</dd>
      <dt>default off</dt><dd>the safe state is the old behaviour</dd>
      <dt>ramp up</dt><dd>1%, 10%, 50%, 100%, never all at once</dd>
      <dt>both paths</dt><dd>test with the flag on and off</dd>
      <dt>not secret</dt><dd>a flag does not hide code that ships in the binary</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/13-03-rollout-strategies.md %}">Rollout strategies</a></h3>
    <dl>
      <dt>recreate</dt><dd>stop old, start new; has downtime</dd>
      <dt>rolling</dt><dd>replace a few at a time; the default</dd>
      <dt>blue/green</dt><dd>full new stack, switch the router; double capacity</dd>
      <dt>canary</dt><dd>small share first; compare with stable, not with last week</dd>
      <dt>shadow</dt><dd>copy traffic, drop the answers</dd>
      <dt>progressive</dt><dd>a controller steps the weight and aborts on bad metrics</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/13-04-rollback-and-roll-forward.md %}">Rollback</a></h3>
    <dl>
      <dt>order</dt><dd>flag off, then redeploy previous, then fix forward</dd>
      <dt>rollback first</dt><dd>users safe now, investigate calmly</dd>
      <dt>keep artifacts</dt><dd>old images and configs must still exist</dd>
      <dt>same pipeline</dt><dd>roll back with the deploy path, not around it</dd>
      <dt>expand</dt><dd>add the new column; old code still works</dd>
      <dt>contract</dt><dd>drop the old column last, after a backup</dd>
      <dt>rehearse</dt><dd>practise the rollback in staging</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/13-05-config-and-environments.md %}">Config &amp; environments</a></h3>
    <dl>
      <dt>build once</dt><dd>promote one artifact, addressed by digest</dd>
      <dt>config differs</dt><dd>only settings change between environments</dd>
      <dt>config as code</dt><dd>version control, review, CI validation</dd>
      <dt>staged config</dt><dd>roll settings out like a deploy</dd>
      <dt>no secrets</dt><dd>reference them from a secrets manager</dd>
      <dt>GitOps</dt><dd>Git holds the desired state; an agent applies it</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/13-06-release-management.md %}">Releases</a></h3>
    <dl>
      <dt>four principles</dt><dd>self-service, high velocity, hermetic, enforced policy</dd>
      <dt>release train</dt><dd>fixed schedule; a missed feature takes the next one</dd>
      <dt>SemVer</dt><dd>major.minor.patch; or a date, but be consistent</dd>
      <dt>tag</dt><dd>annotated, protected, immutable; fixes get a new version</dd>
      <dt>cherry-pick</dt><dd>fix on main first, then pick onto the release branch</dd>
      <dt>changelog</dt><dd>generated from commits or PR labels; breaking changes first</dd>
    </dl>
  </section>
</div>
