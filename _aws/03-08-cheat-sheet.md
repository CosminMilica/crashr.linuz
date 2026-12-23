---
title: "Cheat sheet"
order: 8
level: iam
summary: "Section 3 on one page: identities, policy elements, policy types, evaluation order, conditions, variables and the least-privilege commands."
topics: ["cheat sheet"]
---

## IAM on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/03-01-identities.md %}">Identities</a></h3>
    <dl>
      <dt>root user</dt><dd>full access; MFA on, no keys, shared mailbox, rare tasks only</dd>
      <dt>IAM user</dt><dd>long-term password or keys; last resort, one account only</dd>
      <dt>group</dt><dd>holds users and policies; never a principal</dd>
      <dt>role</dt><dd>no keys; temporary credentials per session</dd>
      <dt><code>aws sts get-caller-identity</code></dt><dd>which principal am I, no permission needed</dd>
      <dt><code>aws iam generate-credential-report</code></dt><dd>CSV of passwords, keys, MFA; cached four hours</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/03-02-policy-anatomy.md %}">Policy anatomy</a></h3>
    <dl>
      <dt><code>"Version"</code></dt><dd><code>2012-10-17</code>, always</dd>
      <dt>statement</dt><dd><code>Effect</code> + <code>Action</code> + <code>Resource</code> + optional <code>Condition</code></dd>
      <dt><code>Principal</code></dt><dd>only in resource-based policies</dd>
      <dt><code>s3:ListBucket</code> vs <code>s3:GetObject</code></dt><dd>bucket ARN vs <code>bucket/*</code></dd>
      <dt><code>Allow</code> + <code>NotAction</code></dt><dd>grants all the rest: avoid</dd>
      <dt>no matching Allow</dt><dd>implicit deny</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/03-03-policy-types.md %}">Policy types</a></h3>
    <dl>
      <dt>identity-based</dt><dd>on user, group or role; managed or inline</dd>
      <dt>resource-based</dt><dd>on a bucket, queue, key, role trust; has <code>Principal</code></dd>
      <dt>customer managed</dt><dd>five versions, set the default to roll back; 6,144 characters</dd>
      <dt>attached managed policies</dt><dd>role 20, user 10, group 10 by default</dd>
      <dt>boundary, SCP, RCP, session</dt><dd>limit only, never grant</dd>
      <dt>cross-account</dt><dd>caller's identity policy and resource policy both allow</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/03-04-evaluation.md %}">Evaluation</a></h3>
    <dl>
      <dt>1</dt><dd>any matching <code>Deny</code> ends it: deny</dd>
      <dt>2 and 3</dt><dd>RCPs, then SCPs, must allow</dd>
      <dt>4</dt><dd>an Allow in the identity or resource policy</dd>
      <dt>5 and 6</dt><dd>boundary and session policy must allow</dd>
      <dt>same account</dt><dd>identity or resource Allow is enough</dd>
      <dt>trust and KMS key policies</dt><dd>must name the principal themselves</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/03-05-conditions.md %}">Conditions</a></h3>
    <dl>
      <dt>operators / keys</dt><dd>AND</dd>
      <dt>values of one key</dt><dd>OR</dd>
      <dt>missing key</dt><dd>positive test false, negated test true</dd>
      <dt><code>BoolIfExists</code> on <code>aws:MultiFactorAuthPresent</code></dt><dd>the correct MFA deny</dd>
      <dt><code>ForAllValues</code></dt><dd>true on empty: add <code>Null</code> <code>false</code></dd>
      <dt><code>aws:RequestedRegion</code> deny</dt><dd>exempt global services with <code>NotAction</code></dd>
      <dt><code>aws:SecureTransport</code> false</dt><dd>deny plain HTTP</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/03-06-variables-and-tags.md %}">Variables &amp; tags</a></h3>
    <dl>
      <dt><code>${aws:PrincipalTag/team}</code></dt><dd>caller's tag, at request time</dd>
      <dt>where</dt><dd><code>Resource</code> after the fifth colon; string and ARN condition values</dd>
      <dt><code>${key, 'default'}</code></dt><dd>fallback when the key is missing</dd>
      <dt><code>${aws:username}</code></dt><dd>IAM users only, absent for roles</dd>
      <dt>ABAC</dt><dd><code>aws:ResourceTag/k</code> equals <code>${aws:PrincipalTag/k}</code></dd>
      <dt>guard the tags</dt><dd><code>aws:RequestTag</code>, <code>aws:TagKeys</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/03-07-least-privilege.md %}">Least privilege</a></h3>
    <dl>
      <dt><code>aws iam simulate-principal-policy</code></dt><dd>allowed, explicitDeny or implicitDeny per action</dd>
      <dt><code>aws iam simulate-custom-policy</code></dt><dd>test a draft with <code>--context-entries</code></dd>
      <dt><code>generate-service-last-accessed-details</code></dt><dd>job, then <code>get-service-last-accessed-details --job-id</code></dd>
      <dt>tracking window</dt><dd>at least 400 days</dd>
      <dt><code>iam:PassRole</code></dt><dd>name the roles and add <code>iam:PassedToService</code></dd>
      <dt>loop</dt><dd>broad in dev, observe, write narrow, test, ship, review</dd>
    </dl>
  </section>
</div>
