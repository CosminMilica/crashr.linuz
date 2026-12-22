---
title: "Lex & Yacc"
order: 3
level: dev-tools
summary: "The tokenizer and parser generators behind many config file readers, and their GNU versions flex and bison."
topics: ["flex", "bison", "-lfl", "-ly"]
takeaways:
  - "Lex (`flex`) cuts text into tokens; Yacc (`bison -y`) checks those tokens against a grammar."
  - "Both read `.l` or `.y` files and write C source, so they fit into a Makefile with built-in rules."
  - "If the linker complains about `yywrap` or `yyerror`, add `-lfl` or `-ly`; often you need neither."
---

## What they are for

Programs that read configuration files or small command languages often use two classic code generators. You may run into them when you build such a program from source.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 80" role="img" aria-label="A config file is read by the lexer, made with flex, which turns characters into tokens. The parser, made with bison, checks the tokens against a grammar and hands the result to your program.">
    <defs><marker id="lex-flow-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M133 40H197" marker-end="url(#lex-flow-head)" />
    <path class="edge" d="M341 40H405" marker-end="url(#lex-flow-head)" />
    <path class="edge" d="M569 40H617" marker-end="url(#lex-flow-head)" />
    <text class="edge-label" x="165" y="30">text</text>
    <text class="edge-label" x="373" y="30">tokens</text>
    <text class="edge-label" x="593" y="30">data</text>
    <g class="node node--muted"><rect x="1" y="20" width="130" height="40" rx="8" /><text x="66" y="40">config file</text></g>
    <g class="node node--proc"><rect x="199" y="20" width="140" height="40" rx="8" /><text x="269" y="40">lexer (flex)</text></g>
    <g class="node node--call"><rect x="407" y="20" width="160" height="40" rx="8" /><text x="487" y="40">parser (bison)</text></g>
    <g class="node node--ok"><rect x="619" y="20" width="140" height="40" rx="8" /><text x="689" y="40">your program</text></g>
  </svg>
  <figcaption>The lexer cuts text into tokens; the parser checks their order against a grammar</figcaption>
</figure>

- **Lex** builds a **tokenizer** (lexer): code that cuts text into numbered, labeled pieces called tokens.
- **Yacc** builds a **parser**: code that reads those tokens and checks them against a **grammar**, the rules of the language.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>port</code><small>NAME</small></span>
    <span class="part part--2"><code> = </code><small>EQUALS</small></span>
    <span class="part part--3"><code>8080</code><small>NUMBER</small></span>
  </div>
  <figcaption>The lexer turns one config line into three tokens; the parser decides that NAME EQUALS NUMBER is a valid setting</figcaption>
</figure>

## The Linux versions

| Classic | On Linux | Input file | Link flag |
|---|---|---|---|
| `lex` | `flex` | `.l`, turned into C code | `-lfl` (classic: `-ll`) |
| `yacc` | `bison` (run `bison -y` for Yacc-compatible output) | `.y`, turned into C code | `-ly` |

Both generate C source that you then compile like any other file, so they fit in a Makefile, and `make` has built-in rules for `.l` and `.y` files.

> **Note:** the link flags only bring in small default helper functions. Many programs define those themselves (for flex, `%option noyywrap` removes the need for `-lfl`), so you may not need the flags at all. Add them when the linker reports an undefined reference to `yywrap` or `yyerror`.

> **Key idea:** Lex (flex) cuts text into tokens and Yacc (bison) checks tokens against a grammar. Both write C code, and they may need `-lfl` or `-ly` at link time.
