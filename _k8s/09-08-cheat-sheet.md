---
title: "Cheat sheet"
order: 8
level: jobs
summary: "Section 9 on one page: Job fields, parallel and indexed Jobs, retries, failure and success policies, finishing and cleanup, CronJobs, and suspend and control."
topics: ["cheat sheet"]
---

## Jobs & CronJobs on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/09-01-first-job.md %}">First Job</a></h3>
    <dl>
      <dt>apiVersion</dt><dd><code>batch/v1</code>, kind <code>Job</code></dd>
      <dt>required</dt><dd><code>spec.template</code> only</dd>
      <dt><code>restartPolicy</code></dt><dd><code>Never</code> (new Pod) or <code>OnFailure</code> (same Pod); never <code>Always</code></dd>
      <dt>quick create</dt><dd><code>kubectl create job NAME --image=IMG -- cmd</code></dd>
      <dt>find Pods</dt><dd>label <code>batch.kubernetes.io/job-name</code></dd>
      <dt>guarantee</dt><dd>at least once: make the work idempotent</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/09-02-parallel-jobs.md %}">Parallel Jobs</a></h3>
    <dl>
      <dt><code>completions</code></dt><dd>successes needed (default 1)</dd>
      <dt><code>parallelism</code></dt><dd>Pods at once, a ceiling (default 1; 0 pauses)</dd>
      <dt>work queue</dt><dd><code>completions</code> unset; Pods drain an external queue</dd>
      <dt><code>Indexed</code></dt><dd>index 0 to completions-1 in <code>JOB_COMPLETION_INDEX</code></dd>
      <dt>scale</dt><dd>change <code>parallelism</code> and <code>completions</code> together</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/09-03-retries.md %}">Retries</a></h3>
    <dl>
      <dt><code>backoffLimit</code></dt><dd>retries before Failed, default 6</dd>
      <dt>delay</dt><dd>10 s, 20 s, 40 s, doubling, capped at ten minutes</dd>
      <dt><code>activeDeadlineSeconds</code></dt><dd>total run time; wins over <code>backoffLimit</code>; reason <code>DeadlineExceeded</code></dd>
      <dt>failed Job</dt><dd>stays failed; delete and recreate</dd>
      <dt><code>podReplacementPolicy</code></dt><dd><code>TerminatingOrFailed</code> or <code>Failed</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/09-04-failure-policies.md %}">Failure policies</a></h3>
    <dl>
      <dt><code>podFailurePolicy</code></dt><dd>rules by exit code or Pod condition; needs <code>Never</code></dd>
      <dt>actions</dt><dd><code>FailJob</code>, <code>Ignore</code>, <code>Count</code>, <code>FailIndex</code></dd>
      <dt><code>backoffLimitPerIndex</code></dt><dd>retries per index, Indexed only</dd>
      <dt><code>maxFailedIndexes</code></dt><dd>stop the Job after too many failed indexes</dd>
      <dt><code>successPolicy</code></dt><dd><code>succeededIndexes</code> and/or <code>succeededCount</code></dd>
      <dt>rule <code>name</code></dt><dd>alpha in v1.38, <code>PodFailurePolicyName</code>, off</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/09-05-finishing.md %}">Finishing</a></h3>
    <dl>
      <dt>terminal</dt><dd><code>Complete</code> or <code>Failed</code>, added when all Pods are gone</dd>
      <dt>early signal</dt><dd><code>FailureTarget</code>, <code>SuccessCriteriaMet</code></dd>
      <dt><code>ttlSecondsAfterFinished</code></dt><dd>unset: keep; 0: delete at once</dd>
      <dt>delete</dt><dd>cascades to Pods; logs go with them</dd>
      <dt>tracking</dt><dd>finalizer <code>batch.kubernetes.io/job-tracking</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/09-06-cronjobs.md %}">CronJobs</a></h3>
    <dl>
      <dt><code>schedule</code></dt><dd>five fields, or <code>@hourly</code>, <code>@daily</code>, <code>@weekly</code>, <code>@monthly</code>, <code>@yearly</code></dd>
      <dt><code>timeZone</code></dt><dd>IANA name; no <code>CRON_TZ</code> in the schedule</dd>
      <dt><code>concurrencyPolicy</code></dt><dd><code>Allow</code> (default), <code>Forbid</code>, <code>Replace</code></dd>
      <dt><code>startingDeadlineSeconds</code></dt><dd>how late a run may start; not under 10</dd>
      <dt>history</dt><dd>keeps 3 successful and 1 failed by default</dd>
      <dt>test</dt><dd><code>kubectl create job X --from=cronjob/Y</code></dd>
      <dt>name</dt><dd>at most 52 characters</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/09-07-suspend-and-control.md %}">Suspend &amp; control</a></h3>
    <dl>
      <dt><code>suspend: true</code></dt><dd>deletes active Pods (SIGTERM); resume resets <code>startTime</code></dd>
      <dt>edit while suspended</dt><dd>scheduling directives, and resources (beta since v1.36, on)</dd>
      <dt><code>managedBy</code></dt><dd>any value but <code>kubernetes.io/job-controller</code> hands the Job away</dd>
      <dt><code>scheduling</code></dt><dd>gang scheduling, beta since v1.38, <code>WorkloadWithJob</code>, off</dd>
    </dl>
  </section>
</div>
