---
title: "Cheat sheet"
order: 7
level: authn
summary: "Section 9 on one page: identity model, client certificates, OIDC, service-account tokens, workload identity and kubeconfig hygiene."
topics: ["cheat sheet"]
---

## Authentication on one page

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 114" role="img" aria-label="The authentication rules in one line: no user objects, short credentials, SSO for people, bound tokens for Pods, federation for the cloud.">
    <defs><marker id="acs-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="30" width="116" height="44" rx="8" /><text x="59" y="52">credential</text></g>
    <g class="node node--proc"><rect x="147" y="30" width="116" height="44" rx="8" /><text x="205" y="52">short</text></g>
    <g class="node node--call"><rect x="293" y="30" width="116" height="44" rx="8" /><text x="351" y="52">SSO</text></g>
    <g class="node node--call"><rect x="439" y="30" width="116" height="44" rx="8" /><text x="497" y="52">bound</text></g>
    <g class="node node--ok"><rect x="585" y="30" width="114" height="44" rx="8" /><text x="642" y="52">federate</text></g>
    <path class="edge" d="M117 52H147" marker-end="url(#acs-head)" />
    <path class="edge" d="M263 52H293" marker-end="url(#acs-head)" />
    <path class="edge" d="M409 52H439" marker-end="url(#acs-head)" />
    <path class="edge" d="M555 52H585" marker-end="url(#acs-head)" />
  </svg>
  <figcaption>No user objects; short-lived credentials; people through SSO; Pods with bound tokens; the cloud by federation</figcaption>
</figure>

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/09-01-who-is-calling.md %}">Who is calling</a></h3>
    <dl>
      <dt>user</dt><dd>no <code>User</code> object: a credential gives name and groups</dd>
      <dt>chain</dt><dd>first authenticator that accepts wins</dd>
      <dt>401 / 403</dt><dd>who are you / not allowed</dd>
      <dt>anonymous</dt><dd><code>system:anonymous</code>; watch bindings to it</dd>
      <dt>gone</dt><dd>basic-auth file removed (1.19); token file is legacy</dd>
      <dt>whoami</dt><dd><code>kubectl auth whoami</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/09-02-client-certificates.md %}">Client certificates</a></h3>
    <dl>
      <dt>mapping</dt><dd>CN is the username, each O is a group</dd>
      <dt>revocation</dt><dd>none: valid until <code>notAfter</code></dd>
      <dt>system:masters</dt><dd>skips RBAC: break-glass only, offline</dd>
      <dt>CSR API</dt><dd>approve, short <code>expirationSeconds</code></dd>
      <dt>CA key</dt><dd>whoever holds it can be anyone</dd>
      <dt>expiry</dt><dd>monitor control-plane certificates</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/09-03-sso-oidc.md %}">SSO with OIDC</a></h3>
    <dl>
      <dt>why</dt><dd>MFA, one off-boarding, real names in audit</dd>
      <dt>config</dt><dd><code>AuthenticationConfiguration</code>, <code>--authentication-config</code></dd>
      <dt>checks</dt><dd>issuer, audience, expiry, claim rules</dd>
      <dt>names</dt><dd>prefix <code>oidc:</code>, stable claim, bind roles to groups</dd>
      <dt>webhook, proxy</dt><dd>trusted components: protect and monitor</dd>
      <dt>kubectl</dt><dd>exec plugin, no secret in the file</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/09-04-service-account-tokens.md %}">Service accounts</a></h3>
    <dl>
      <dt>token</dt><dd>bound, projected, expiring (TokenRequest)</dd>
      <dt>legacy Secret</dt><dd>no longer auto-created; permanent if made by hand</dd>
      <dt>automount</dt><dd><code>automountServiceAccountToken: false</code></dd>
      <dt>audience</dt><dd>one token per purpose; verifiers check <code>aud</code></dd>
      <dt>default SA</dt><dd>never bind roles to it</dd>
      <dt>create pods</dt><dd>means access to every account in the namespace</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/09-05-workload-identity.md %}">Workload identity</a></h3>
    <dl>
      <dt>idea</dt><dd>SA token in, short-lived cloud credentials out</dd>
      <dt>names</dt><dd>IRSA, Pod Identity, GKE and Azure Workload Identity</dd>
      <dt>rule</dt><dd>trust policy pins namespace and ServiceAccount</dd>
      <dt>avoid</dt><dd>cloud keys in Secrets, wildcard subjects</dd>
      <dt>also</dt><dd>block node metadata; one role per workload</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/09-06-kubeconfig-hygiene.md %}">Kubeconfig &amp; impersonation</a></h3>
    <dl>
      <dt>user entry</dt><dd>exec plugin, not a token or admin key</dd>
      <dt>received file</dt><dd>exec command runs on your machine: read it</dd>
      <dt>contexts</dt><dd>file per environment, prompt shows it</dd>
      <dt>CI</dt><dd>own narrow identity per pipeline</dd>
      <dt>impersonate</dt><dd><code>--as</code>; audit field <code>impersonatedUser</code></dd>
    </dl>
  </section>
</div>
