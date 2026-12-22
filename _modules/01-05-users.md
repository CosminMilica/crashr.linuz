---
title: "Users"
order: 5
level: introduction
summary: "Users, groups and root: how the kernel decides who may do what."
topics: ["UID", "groups", "root"]
takeaways:
  - "The kernel identifies users by a number, the UID, not by username."
  - "Every process runs as one user, who can manage their own processes but not other users' ones."
  - "root can stop any process and read any file on the local system, which is why it is the superuser."
  - "Working as root is dangerous because nothing stops mistakes, and root still runs in user mode, not kernel mode."
  - "A group is a set of users, mainly used to share file access."
---

## 1. Users and UIDs

Linux keeps the traditional Unix idea of a **user**: something that can run processes and own files. A user usually has a username, such as `billyjoe`.

The kernel doesn't work with usernames, though. It identifies users by a number, the **user ID (UID)**. How names map to UIDs comes later in the course.

## 2. Who owns processes and files

Users exist mainly for **permissions** and **boundaries**:

- Every process has a user owner. We say the process **runs as** that user.
- A user can stop or change its own processes, within limits, but can't interfere with other users' processes.
- Users can own files and choose whether to share them with other users.

## 3. The root user

Besides the real people who use it, a system has several other users. The most important one is **root**, the exception to the rules above:

| | A normal user | root |
|---|---|---|
| Its own processes | can stop and change them | can stop and change them |
| Other users' processes | can't touch them | can stop and change them |
| Files | its own, and those shared with it | any file on the local system |

That is why root is called the **superuser**. Someone who can act as root (who has **root access**) is an administrator.

> **Note:** working as root is dangerous. The system lets you do anything, even something harmful, so mistakes are hard to spot and fix. That is why systems try to need root as little as possible: switching Wi-Fi networks on a laptop, for example, doesn't require it. And as powerful as it is, root still runs in **user mode**, not kernel mode (see [Levels and layers]({{ site.baseurl }}{% link _modules/01-01-levels-and-layers.md %})).

## 4. Groups

A **group** is a set of users. Its main purpose is to let a user share access to files with the other members of the group.

> **Key idea:** the kernel sees numbers, not names. Every process runs as a UID, and that UID decides what the process may touch. root may touch everything, but it is still a user process.
