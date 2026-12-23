---
title: "Cheat sheet"
order: 9
level: deploying
summary: "Deploying to AWS on one page: stacks, change sets, guard rails, tool choice, CodeDeploy, traffic shifting, the pipeline identity and the Jenkinsfile."
topics: ["cheat sheet"]
---

## Deploying to AWS on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/21-01-stacks.md %}">Stacks</a></h3>
    <dl>
      <dt>template, stack</dt><dd>the file, and the live set of resources made from it</dd>
      <dt><code>deploy</code></dt><dd>create or update by change set, waits for the end</dd>
      <dt>parameters</dt><dd>input; <code>Conditions</code> switch resources on or off</dd>
      <dt>outputs</dt><dd>read with <code>describe-stacks</code>; <code>Export</code> shares by name</dd>
      <dt>events</dt><dd><code>describe-stack-events</code> shows why a stack failed</dd>
      <dt><code>Retain</code></dt><dd><code>DeletionPolicy</code> keeps data when the stack goes</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/21-02-change-sets.md %}">Change sets</a></h3>
    <dl>
      <dt>flow</dt><dd>create, describe, execute</dd>
      <dt><code>Replacement</code></dt><dd><code>True</code> means the resource is deleted and recreated</dd>
      <dt>behaviors</dt><dd>no interruption, some interruption, replacement</dd>
      <dt>types</dt><dd><code>CREATE</code>, <code>UPDATE</code>, <code>IMPORT</code></dd>
      <dt>data</dt><dd><code>UpdateReplacePolicy</code> protects what a replacement removes</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/21-03-guard-rails.md %}">Guard rails</a></h3>
    <dl>
      <dt>stack policy</dt><dd>blocks updates to chosen resources</dd>
      <dt>termination protection</dt><dd>blocks <code>delete-stack</code></dd>
      <dt>service role</dt><dd>stack acts with its own rights; needs <code>iam:PassRole</code></dd>
      <dt>rollback triggers</dt><dd>up to 5 alarms, monitored 0 to 180 minutes</dd>
      <dt><code>continue-update-rollback</code></dt><dd>unsticks <code>UPDATE_ROLLBACK_FAILED</code></dd>
      <dt>drift</dt><dd><code>detect-stack-drift</code>, then read the resource drifts</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/21-04-tool-choice.md %}">Tool choice</a></h3>
    <dl>
      <dt>CloudFormation</dt><dd>AWS-run engine, no state file to host</dd>
      <dt>Terraform</dt><dd>many providers, you host the state</dd>
      <dt>CDK, SAM</dt><dd>code and shorthand that compile to CloudFormation</dd>
      <dt>StackSets</dt><dd>one template to many accounts and Regions</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/21-05-codedeploy.md %}">CodeDeploy</a></h3>
    <dl>
      <dt>parts</dt><dd>application, deployment group, config, revision</dd>
      <dt>platforms</dt><dd>Server (EC2), Lambda, ECS</dd>
      <dt><code>appspec.yml</code></dt><dd><code>files</code> and <code>hooks</code> in the agent lifecycle</dd>
      <dt>in-place</dt><dd>same instances, a few at a time</dd>
      <dt>blue/green</dt><dd>new instances, then traffic moves</dd>
      <dt>rollback</dt><dd>a redeploy of the last good revision</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/21-06-traffic-shifting.md %}">Traffic shifting</a></h3>
    <dl>
      <dt>ECS</dt><dd>two target groups, prod and test listeners</dd>
      <dt>hooks</dt><dd>a Lambda reports status within 1 hour</dd>
      <dt>canary</dt><dd>a small share first, the rest after an interval</dd>
      <dt>linear</dt><dd>equal steps at equal intervals</dd>
      <dt>Lambda</dt><dd>alias weights; SAM <code>DeploymentPreference</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/21-07-pipeline-identity.md %}">Pipeline identity</a></h3>
    <dl>
      <dt>agent role</dt><dd>may only call <code>sts:AssumeRole</code> on the deploy role</dd>
      <dt>deploy role</dt><dd>ECR push, ECS update, <code>iam:PassRole</code></dd>
      <dt>profile</dt><dd><code>role_arn</code> and <code>credential_source</code></dd>
      <dt>stored keys</dt><dd>none; the role expires by itself</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/21-08-jenkinsfile.md %}">Jenkinsfile</a></h3>
    <dl>
      <dt>tag</dt><dd>commit id, immutable in ECR</dd>
      <dt>login</dt><dd><code>ecr get-login-password</code> into <code>docker login</code></dd>
      <dt>task definition</dt><dd>describe, strip read-only fields, set image, register</dd>
      <dt>rollout</dt><dd><code>update-service</code>, then <code>wait services-stable</code></dd>
      <dt>rollback</dt><dd><code>post { failure }</code> restores the old revision</dd>
      <dt>plugins</dt><dd>Pipeline suite, Timestamper, Input Step</dd>
    </dl>
  </section>
</div>
