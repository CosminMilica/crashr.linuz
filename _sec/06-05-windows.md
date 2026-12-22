---
title: "Windows"
order: 5
level: access-control
summary: "Tokens, security descriptors and deny-first ACLs, domains and Active Directory, and the protections added since Vista: UAC, integrity levels, Credential Guard and more."
topics: ["access token", "Active Directory", "UAC", "Credential Guard"]
takeaways:
  - "A Windows process carries a token (SIDs, privileges, integrity level) checked against each security descriptor; deny first."
  - "Rights go beyond rwx, so you can delegate tasks like installing printers without full admin power."
  - "Active Directory is the main prize in most intrusions, since one domain admin controls every machine."
  - "UAC is not a security boundary: the real boundary is a separate standard-user account."
  - "Since Vista, Windows moves to least privilege and hardware: integrity levels, AppContainer, TPM, Credential Guard."
---

## From nothing to a lot

DOS and Windows 95/98 had no access control: any program could change any data, and a generation of software was written assuming it could. Windows NT (1993) was built on Unix-like ideas but went further, and its descendants (every Windows since XP) now have the most flexible access control ever sold in a mass market, and some of the most complex.

| Piece | What it is |
|---|---|
| **SID** | security identifier: a unique ID for a user, group, computer or service |
| **access token** | what each process carries: its user SID, group SIDs, privileges and integrity level |
| **security descriptor** | attached to each object: its owner, a **DACL** (who gets what) and a **SACL** (what to audit) |
| **ACE** | one entry in a list: allow or deny, a SID, and a set of rights |
| **privilege** | a system-wide right not tied to an object, such as backing up all files or debugging any process |

Rights go beyond `rwx`: there are separate rights to **delete**, **change permissions** and **take ownership**, so you can delegate tasks such as installing printers without handing out full administrator power. Granting rights to groups achieves much of what setuid programs do in Unix.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 200" role="img" aria-label="An access check compares the process's access token, holding its user and group SIDs, privileges and integrity level, with the object's security descriptor, holding its owner, a DACL evaluated deny first, a SACL for auditing and an integrity label. The result is granted or denied.">
    <defs><marker id="win-check-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M231 75H298" marker-end="url(#win-check-head)" />
    <path class="edge" d="M529 75H462" marker-end="url(#win-check-head)" />
    <path class="edge" d="M360 95L312 148" marker-end="url(#win-check-head)" />
    <path class="edge" d="M400 95L448 148" marker-end="url(#win-check-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="230" height="130" rx="8" /><text x="116" y="42">access token</text><text x="116" y="64">user + group SIDs</text><text x="116" y="86">privileges</text><text x="116" y="108">integrity level</text></g>
    <g class="node node--proc"><rect x="529" y="10" width="230" height="130" rx="8" /><text x="644" y="31">security descriptor</text><text x="644" y="53">owner SID</text><text x="644" y="75">DACL, deny first</text><text x="644" y="97">SACL: audit</text><text x="644" y="119">integrity label</text></g>
    <g class="node node--call"><rect x="300" y="55" width="160" height="40" rx="8" /><text x="380" y="75">access check</text></g>
    <g class="node node--ok"><rect x="230" y="150" width="140" height="40" rx="8" /><text x="300" y="170">granted</text></g>
    <g class="node node--muted"><rect x="390" y="150" width="140" height="40" rx="8" /><text x="460" y="170">denied</text></g>
  </svg>
  <figcaption>Who you are travels in the token; who may do what travels with the object</figcaption>
</figure>

ACEs are not just on or off. Deny entries are placed first, so a deny for any of your SIDs beats any allow. That makes it possible to say "everyone in Sales except contractors".

> **Note:** some privileges are root in disguise. `SeDebugPrivilege` lets a process read any other's memory, including the one holding credentials, and service accounts with `SeImpersonatePrivilege` are a classic step to SYSTEM through the family of "potato" exploits. Grant them as carefully as admin rights.

## Domains and Active Directory

Large networks split users and resources into **domains** with their own administrators, linked by **trust** in one or both directions. A typical design puts staff in a user domain run by HR, and servers and printers in resource domains run by departments. Resource domains trust the user domain, not the other way round, so a careless or hacked departmental admin can do little damage outside their own patch.

**Active Directory** (AD) is the database behind this: users, groups, computers and organisational units in a hierarchy, with Kerberos for network logon (NTLM survives as a legacy fallback). **Group Policy** applies settings and restrictions per site, domain or organisational unit, which lets admins tackle complex policies centrally. Windows Server 2012 added **Dynamic Access Control**: rules on **claims** about a user or device, such as "only from a managed work PC". TLS client certificates add another, capability-style layer outside AD's view.

| Book (2020) | Today |
|---|---|
| AD "being phased out" as Microsoft moves to the cloud | AD still runs most enterprise networks, usually alongside **Microsoft Entra ID** (called Azure AD until 2023) for cloud apps |

Because one domain admin account controls every machine, AD is the main prize in most intrusions, ransomware included.

| Typical failure | Defence |
|---|---|
| too many domain admins, and service accounts that are domain admins | few admins; least-privilege service accounts |
| admins log on to ordinary workstations, leaving credentials in memory for tools like Mimikatz (pass-the-hash) | separate admin tiers and dedicated admin workstations; Credential Guard (below) |
| service accounts with weak passwords, whose Kerberos tickets can be cracked offline (Kerberoasting) | long random passwords or managed service accounts |

## Vista and after: no more admin by default

Before Vista (2006), so many routine tasks needed admin rights that firms made everyone an admin, and developers assumed their software could change anything. Microsoft engineers saw this as a main cause of Windows' poor robustness: applications fiddled with system resources in incompatible ways. Vista started undoing it.

**User Account Control** (UAC) gives an administrator two tokens at logon. Everyday programs, including the browser, run with the filtered one; the full token is used only after an elevation prompt.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 160" role="img" aria-label="When an administrator logs on, Windows creates two tokens. The filtered standard token is used by everyday apps. The full admin token is used only after a consent prompt, for an elevated app.">
    <defs><marker id="win-uac-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 72L208 38" marker-end="url(#win-uac-head)" />
    <path class="edge" d="M151 88L208 122" marker-end="url(#win-uac-head)" />
    <path class="edge" d="M380 30H438" marker-end="url(#win-uac-head)" />
    <path class="edge" d="M380 130H438" marker-end="url(#win-uac-head)" />
    <path class="edge" d="M610 130H638" marker-end="url(#win-uac-head)" />
    <g class="node node--proc"><rect x="1" y="60" width="150" height="40" rx="8" /><text x="76" y="80">admin logon</text></g>
    <g class="node node--proc"><rect x="210" y="10" width="170" height="40" rx="8" /><text x="295" y="30">filtered token</text></g>
    <g class="node node--call"><rect x="210" y="110" width="170" height="40" rx="8" /><text x="295" y="130">full token</text></g>
    <g class="node node--proc"><rect x="440" y="10" width="170" height="40" rx="8" /><text x="525" y="30">everyday apps</text></g>
    <g class="node node--call"><rect x="440" y="110" width="170" height="40" rx="8" /><text x="525" y="130">consent prompt</text></g>
    <g class="node node--ok"><rect x="640" y="110" width="118" height="40" rx="8" /><text x="699" y="130">elevated</text></g>
  </svg>
  <figcaption>UAC: even an admin browses the web as a standard user</figcaption>
</figure>

An admin just clicks to consent; a standard user must type an admin's credentials. Microsoft itself says UAC is **not a security boundary**: it makes software work as a standard user, but malware running as an admin's filtered token has known ways round it. The real boundary is a separate standard-user account.

| Mechanism | Since | What it does |
|---|---|---|
| **trusted boot** with the TPM | Vista | boots into a known state so malware can't persist ([DAC & MAC]({{ site.baseurl }}{% link _sec/06-03-dac-and-mac.md %})) |
| kernel lockdown | 64-bit Windows, by Vista | kernel patching blocked, drivers must be signed; most of the graphics stack moved out of the kernel |
| **file and registry virtualisation** | Vista | legacy apps that write to system locations get a private copy instead |
| **integrity levels** | Vista | a MAC layer: low-integrity code (from the Internet) may not modify medium or high-integrity data (your files, the system) |
| **AppContainer** | Windows 8 | a capability-based sandbox for store apps and browser processes |
| **Microsoft accounts** | Windows 8 | sign in to the PC with a cloud identity instead of a local account |
| **Credential Guard** | Windows 10 | keeps password hashes and Kerberos tickets in a separate VM run by the hypervisor (virtualization-based security), out of reach of a compromised kernel; on by default on many Windows 11 enterprise devices |
| **memory integrity** (HVCI) | Windows 10 | the hypervisor checks that only signed code runs in the kernel |
| **Windows Hello** | Windows 10 | PIN, face or fingerprint unlocks a key held in the TPM; also used for passkeys |
| **TPM 2.0 required** | Windows 11 (2021) | every supported PC has the hardware root of trust |
| **Smart App Control** | Windows 11 (2022) | blocks programs that are neither signed by a trusted publisher nor known-good to Microsoft's cloud reputation service |

Downloaded files also carry a **Mark of the Web** tag, which triggers SmartScreen reputation checks and Office's Protected View; attackers work hard to deliver files that lose it. Windows 10 reached end of support in October 2025.

## The price of flexibility

Windows got this rich because its biggest customers manage tens of thousands of staff in hundreds of roles across many sites, and want internal controls that limit what a few dishonest staff or infected machines can do. The cost is complexity: setting up access control for a big Windows shop is a highly skilled job, and mistakes in it are what attackers exploit.

> **Key idea:** Windows checks a process's token (SIDs, privileges, integrity level) against each object's security descriptor, with deny entries first. Since Vista it has moved from "everyone is admin" towards least privilege with UAC, integrity levels and AppContainers, and now uses the hypervisor and TPM to protect credentials and the kernel even from admin-level malware.
