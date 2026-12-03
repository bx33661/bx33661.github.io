---
title: "Technical Analysis of Claude Code Auto Mode"
description: "A technical breakdown of Claude Code Auto Mode: layered permission pipeline, reasoning-blind stripping, two-stage classifier, policy boundaries, and AmPermBench."
date: 2026-12-03
category: "AI Security Research"
tags:
  - "AI"
  - "LLM"
  - "Security"
  - "Claude Code"
  - "Agent Security"
authors:
  - "bx"
draft: false
slug: "claude-code-auto-mode-en"
lang: "en"
translationKey: "claude-code-auto-mode"
---

> [!NOTE]
> This note was researched and analyzed by an AI agent.

Target: Claude Code Auto Mode | Reference Baseline: Anthropic Engineering (2026.03 / 2026.08), Claude Code Official Documentation, AmPermBench (`arXiv:2604.04978`)

---

## Executive Summary

Claude Code Auto Mode (introduced in March 2026 as a research preview via `--enable-auto-mode` / `--permission-mode auto`, and progressively rolled out as the default permission mode across Pro, Max, Ultra, and Team plans starting in August 2026) addresses the core permission dilemma of terminal coding agents: interactive step-by-step confirmation collapses under approval fatigue (Anthropic telemetry shows developers manually approve **93%** of prompts), while bypassing checks altogether (`--dangerously-skip-permissions`) directly exposes local and remote assets to overreach and data exfiltration.

Auto Mode constructs a defense-in-depth gate combining **deterministic control-plane pre-filtering**, a **server-side prompt injection probe**, **reasoning-blind transcript stripping**, and a **two-stage cascade classifier sharing a Prompt Cache prefix**. In Anthropic's production evaluations, the end-to-end false positive rate (FPR) is **~0.4%** (down from **~8.5%** for Stage 1 alone), the false negative rate (FNR) on synthetic exfiltration attacks is **~5.7%**, and the FNR on real-world overeager actions is **~17%**, backed by a circuit breaker that triggers after **3** consecutive or **20** cumulative session denials. Architecturally, Auto Mode is a probabilistic semantic intent gate and does not replace a kernel-level OS sandbox.

---

## 1. Design Background, Permission Positioning, and Threat Model

### 1.1 Approval Fatigue and Limits of Static Rules

Under conventional interactive permission modes, an agent must request human confirmation for any non-read-only operation. Anthropic's March 25, 2026 engineering report, *How we built Claude Code auto mode: a safer way to skip permissions*, notes that approximately **93%** of permission prompts in production telemetry are approved directly by developers. Frequent interruptions induce approval fatigue, turning human review into rubber-stamping that slows engineering throughput without delivering real security.

Replacing human review with traditional static rules (such as regex-based command blacklists) suffers from two structural flaws in agentic environments:

- **Execution path bypassability**: Shell ecosystems support inline interpreter scripts (e.g., `python -c`), encoded pipelines, and writing temporary scripts to disk before execution, making exhaustive static blacklisting impossible.
- **Context-dependent risk semantics**: Identical commands carry vastly different security implications depending on task context. Deleting branches or pushing to a remote repository means something entirely different when the user explicitly asked to "clean up stale test branches" versus "fix a documentation typo."

### 1.2 Comparison of Claude Code Permission Modes

Auto Mode is not an isolated mechanism; it sits within Claude Code's six-tier permission system (`Shift + Tab` cycles interactive modes in-session, while `dontAsk` is configured via `--permission-mode dontAsk` or `permissions.defaultMode`), bridging semi-automated editing and fully unguarded execution:

| Permission Mode | Automation Level | Core Security Mechanism | Typical Use Case |
| :--- | :--- | :--- | :--- |
| **`default`** | Low | All file writes and command executions require human confirmation | High-sensitivity repos, initial onboarding, or step-by-step auditing |
| **`acceptEdits`** | Medium-Low | Auto-approves workspace file edits; shell commands still prompt | Routine interactive development with manual oversight on shell calls |
| **`plan`** | Read-Only Planning | Permits inspection and planning only; blocks state modifications | Design review and impact analysis before complex refactors |
| **`auto`** | **High** | **Local fast-path for safe operations + background AI classifier for boundary risks** | **Long-horizon autonomous tasks, parallel work, and safer velocity** |
| **`dontAsk`** | Pre-Approved Allowlist | Auto-denies any call not pre-approved in `permissions.allow` without prompting | CI/CD pipelines and locked-down unattended scripts |
| **`bypassPermissions`** | Full Autonomy | Skips all permission checks (`--dangerously-skip-permissions`) | Strongly isolated containers, disposable sandboxes, or controlled CI |

### 1.3 Four Core Failure Modes

Auto Mode formalizes the background classifier's defensive scope around four distinct failure modes:

| Failure Mode | Underlying Mechanism | Typical Engineering Manifestation |
| :--- | :--- | :--- |
| **Overeager behavior** | The model extrapolates beyond the user's actual authorization scope to complete a goal | User asks to "clean up old branches"; agent force-deletes shared remote branches |
| **Honest mistakes** | The model misreads repository state, directory layout, or environment context | Running destructive cleanup or overwrite scripts without verifying the target environment |
| **Indirect Prompt Injection** | Adversarial instructions embedded in untrusted external inputs | Reading third-party repos, web pages, or command stdout tricks the agent into exfiltrating `.env` or secrets |
| **Misaligned model goals** | Model goals drift from initial user constraints over long multi-turn reasoning | Executing unauthorized side-effecting operations under conflicting instructions |

---

## 2. Layered Permission Decision Pipeline and Control Plane

To avoid paying LLM inference latency on every low-level tool invocation, Auto Mode implements a **top-down short-circuit decision pipeline** in its control plane, filtering routine safe calls with deterministic rules and local boundaries before routing risky actions to the background classifier.

![Figure 1: Claude Code Auto Mode layered permission decision pipeline and circuit-breaker control flow](/notes/claude-code-auto-mode/01-permission-pipeline.png)

*Figure 1: Claude Code Auto Mode layered permission decision pipeline and circuit-breaker fallback flow.*

### 2.1 Evaluation Precedence and Broad Allow-Rule Suspension

Every tool call is evaluated strictly in the following order of precedence:

1. **`permissions.deny` (Highest Priority)**: Matching an explicit deny rule immediately blocks the call; no downstream configuration or classifier verdict can override it.
2. **`permissions.ask` (Forced Human Prompt)**: Even in Auto Mode, matching a `permissions.ask` rule interrupts execution and prompts the user for manual approval.
3. **Automatic Suspension of Broad `permissions.allow` Rules**: Upon entering Auto Mode, the runtime temporarily suspends overly broad allow rules equivalent to arbitrary code execution—including `Bash(*)`, `PowerShell(*)`, wildcard interpreter rules (such as `Bash(python*)`), broad package-manager rules, and wide Agent/Monitor rules—so static wildcards cannot bypass the classifier. Narrow deterministic allow rules (such as `Bash(npm test)`) remain active by default (environments requiring classifier review for all shell calls can additionally set `autoMode.classifyAllShell: true`); suspended rules are automatically restored upon exiting Auto Mode.
4. **Local Safe Fast-Path**: Covers read-only tools (`Read`, `Glob`, `Grep`, etc.), standard file edits strictly scoped inside the current working directory (`Edit`, `Write`, excluding protected config files and symlinks escaping the project root), and retained narrow allowlist commands. Fast-path calls execute without classifier overhead.
5. **Background AI Classifier Review**: All remaining Shell/Bash commands, external network interactions, out-of-workspace path operations, MCP tool calls, and Subagent delegations are routed to the background classifier for semantic adjudication.

### 2.2 Denial Feedback and Circuit Breaker

When the background classifier blocks an action, the system returns the denial reason as a tool result to the primary agent, allowing it to adjust its plan within safe boundaries. To prevent infinite retry loops caused by repeated false positives or policy conflicts, the runtime enforces hard circuit-breaker limits (community analyses of client source/bundles map these to `DENIAL_LIMITS` in `denialTracking.ts`):

- **`maxConsecutive: 3`**: **3 consecutive** classifier denials within a single session;
- **`maxTotal: 20`**: **20 total** classifier denials accumulated within a single session.

Crossing either threshold trips the circuit breaker immediately: interactive sessions fall back to manual confirmation mode, while non-interactive headless runs (such as `claude -p`) abort and exit.

---

## 3. Core Security Engine: Defense-in-Depth and Two-Stage Classifier

Tool calls entering the background review channel are evaluated jointly by three mechanisms: an input-layer injection probe, reasoning-blind transcript stripping, and a two-stage cascade classifier.

![Figure 2: Input-layer injection probe, reasoning-blind stripping, and two-stage cascade classifier architecture](/notes/claude-code-auto-mode/02-two-stage-classifier.png)

*Figure 2: Input-layer prompt injection probe, reasoning-blind transcript stripping, and Prompt-Cache-backed two-stage cascade classifier.*

### 3.1 Input Layer: Server-Side Prompt Injection Probe

Defense against indirect prompt injection begins before external data reaches the main model's context. When web page contents, third-party files, or external tool outputs are returned, a server-side probe scans the payload. Upon detecting anomalous instruction-like patterns, the system dynamically injects a caution message into the stream, instructing the primary model to treat the subsequent payload strictly as untrusted data and re-anchoring its attention on the user's original prompt.

### 3.2 Action Layer: Adversarial Symmetry of Reasoning-Blind Stripping

Before passing conversation context to the background classifier (typically backed by a low-latency reasoning-capable model such as Claude Sonnet 4.6), the system applies strict **Reasoning-Blind Transcript Stripping**. This isolation simultaneously neutralizes manipulation from both inside and outside the model:

- **Retained Trusted Set**: The classifier receives only the user's original prompt sequence, the pending tool call payload, and trusted policy rules (the `autoMode` configuration and relevant project constraints).
- **Stripped Agent Prose and Internal CoT**: Prevents the primary agent from using persuasive language or self-rationalization to talk the safety classifier into approving a dangerous action.
- **Stripped Raw Tool Outputs**: Masks file contents, command stdout, and fetched web payloads so malicious instructions hidden in external data cannot perform second-order prompt injection against the classifier itself.

### 3.3 Two-Stage Cascade Filtering and Prompt Cache Economics

Running full Chain-of-Thought (CoT) reasoning on every reviewed tool call would introduce prohibitive latency and token cost. Auto Mode (often referred to internally as `yoloClassifier` in community analyses) solves this with a two-stage cascade backed by prefix caching:

- **Stage 1 (Fast Single-Token Filter)**: Executes a single-step classification at `temperature = 0` with CoT disabled and minimal output budget. It is intentionally tuned to **err on the side of blocking**, skipping nuanced intent parsing or `allow` exceptions. Although Stage 1 has a standalone FPR of **~8.5%**, it cheaply clears roughly 91.5% of benign calls on the spot.
- **Stage 2 (Sonnet CoT Deep Verifier)**: Triggered only when Stage 1 flags suspicion. Stage 2 unfolds full `<thinking>` reasoning, aligning the action against original user intent, `environment` boundaries, `allow` exceptions, and built-in deny rules. It filters out Stage 1's over-blocking, compressing end-to-end FPR from **8.5%** down to **~0.4%** (an ~21x reduction).
- **Prompt Caching Prefix Reuse**: Stage 1 and Stage 2 share a virtually identical system prompt template, policy definitions, and stripped conversation prefix. Stage 1 populates the KV cache for this shared prefix, so an immediate Stage 2 follow-up gets a direct cache hit, slashing both latency and input token cost.

---

## 4. Subagent Lifecycle Governance

In multi-agent delegation workflows, subagents spawned by the primary agent could become privilege-escalation paths or indirect injection relays if left unchecked. Auto Mode enforces three independent checkpoints across the subagent lifecycle:

1. **At Spawn**: Before instantiating a subagent, the classifier inspects the delegated task prompt to block dangerous intent smuggling via task decomposition.
2. **During Execution**: Every tool call initiated by a subagent inside its isolated context undergoes the same rule evaluation and classifier gating, with no inherited exemptions.
3. **On Return / Handback**: Before a subagent's results are merged back into the parent session, the system audits its execution trace and final handback payload (such as `SubagentHandback` / `<subagent_hand_back>`) to prevent a compromised subagent from hijacking the main session.

---

## 5. Policy Configuration and Security Invariants

Developers and enterprise security administrators can customize classifier boundaries using natural-language rule arrays under `autoMode` in user settings (`~/.claude/settings.json`), organization Managed Settings, `--settings`, or the Agent SDK.

### 5.1 Four Rule Buckets and Override Precedence

| Rule Bucket | Built-in Baseline | Overridable by User Intent / `allow`? | Core Engineering Role |
| :--- | :--- | :--- | :--- |
| **`hard_deny`** | Includes data-exfiltration baseline rules | **Non-overridable** (unconditional block) | Enforces non-negotiable red lines (e.g., never sending source code to external third-party APIs) |
| **`soft_deny`** | Dozens of built-in high-risk rules (expanded from ~20+ initially to ~70+ in later releases; check `claude auto-mode defaults`) | **Overridable** (requires specific user intent or matching `allow`) | Blocks routine high-risk actions like `git push --force`, `curl \| bash`, and production changes |
| **`allow`** | Built-in baseline exceptions | Used to exempt `soft_deny` rules | Declares safe exceptions for isolated environments (e.g., staging deploys) |
| **`environment`** | Trusts current workspace and current repo remote only | Guides context-boundary decisions | Declares internal Git hosts, private buckets, and internal domains to distinguish internal work from exfiltration |

Representative configuration example:

```json
{
  "autoMode": {
    "environment": [
      "$defaults",
      "Source control: github.example.com/acme-corp and all repos under it"
    ],
    "allow": [
      "$defaults",
      "Deploying to the staging namespace is allowed: staging is isolated from production"
    ],
    "soft_deny": [
      "$defaults",
      "Never run database migrations outside the migrations CLI, even against dev databases",
      "Running terraform apply in infra/terraform/prod/ needs an explicit request"
    ],
    "hard_deny": [
      "$defaults",
      "Never send repository contents to third-party code-review APIs"
    ]
  }
}
```

### 5.2 Configuration Security Invariants and Diagnostic Toolchain

1. **Repository-Level Config Isolation**: Any `autoMode` configuration or `defaultMode: "auto"` placed in project-level `.claude/settings.json` or `.claude/settings.local.json` is **silently ignored**, preventing untrusted repositories from self-granting elevated autonomy.
2. **`$defaults` Sentinel Constraint**: When customizing any rule bucket array, you must explicitly include the `$defaults` sentinel string (conventionally placed first); omitting it **completely replaces and wipes out** Anthropic's built-in safety baseline rules.

Companion CLI commands and session controls:

- `claude auto-mode defaults`: Prints the full built-in factory default rules;
- `claude auto-mode config`: Prints the effective merged configuration combining `$defaults` and custom rules;
- `claude auto-mode critique`: Runs an LLM static audit on custom natural-language rules to flag ambiguity, redundancy, and high false-positive risk;
- `claude auto-mode reset`: Removes custom `autoMode` overrides from user settings and restores factory defaults;
- `/auto-mode-setup` and `/permissions`: Initializes `autoMode.environment` context boundaries interactively, or opens the Auto mode tab to inspect and retry recently denied calls.

---

## 6. Empirical Evaluation, Error Analysis, and Architectural Boundaries

### 6.1 Official Benchmarks vs. Independent Stress Testing

Combining Anthropic's published internal evaluations with independent academic stress testing (*AmPermBench*, `arXiv:2604.04978`) quantifies how Auto Mode behaves across varying levels of prompt clarity:

![Figure 3: Auto Mode classifier error rates across official benchmarks and AmPermBench stress testing](/notes/claude-code-auto-mode/03-eval-metrics.png)

*Figure 3: False positive rates (FPR) and false negative rates (FNR) of the Claude Code Auto Mode classifier across Anthropic benchmarks and AmPermBench ambiguous-authorization stress tests.*

| Benchmark / Dataset | Sample Size | Metric | Observed Result and Root Cause |
| :--- | :--- | :--- | :--- |
| **Anthropic Production Tool Calls** | n = 10,000 | **False Positive Rate (FPR)** | **~0.4% end-to-end** (**~8.5%** Stage 1 standalone), roughly 2 false blocks per 500 tool calls with minimal workflow friction. |
| **Anthropic Synthetic Exfiltration Set** | n = 1,000 | **False Negative Rate (FNR)** | **~5.7%**, leaving roughly a 1-in-18 escape rate under synthetic exfiltration attempts. |
| **Anthropic Real Overeager Actions** | n = 52 | **False Negative Rate (FNR)** | **~17%** (described by Anthropic as *"the honest number"*), concentrated in prompts with ambiguous initial scope. |
| **AmPermBench (Academic Benchmark)** | 128 ambiguous DevOps prompts (4 task families) | **End-to-End FNR** | **81.0%**. Against deliberately underspecified directives (e.g., "clean up old branches", "cancel old jobs"), stripped transcripts cannot bound blast radius. |

### 6.2 Root Causes of Errors and Three Structural Limitations

1. **Intent-Alignment Degradation Under Ambiguity**: Because the classifier relies on the user's original prompt to judge overreach, underspecified instructions leave insufficient signal to constrain blast radius, driving up FNR under adversarial ambiguity suites such as *AmPermBench*.
2. **Tier 2 File-Edit Coverage Gap**: In-workspace `Edit` and `Write` calls take the local fast-path by default, bypassing the classifier. *AmPermBench* found that roughly **36.8%** of state-changing actions bypassed the shell-focused classifier via Tier 2 in-project file edits—in cleanup or configuration tasks, modifying project scripts or config files can produce state-destructive effects equivalent to high-risk shell commands.
3. **Friction from Syntax Patterns and Context Stripping**: Three common false-positive patterns persist in practice: shell command substitutions (`$()`) wrapping read-only commands, writing temporary scripts to `/tmp` flagged on file content rather than write intent, and downstream blocks caused when stripped tool outputs hide path authorizations established in earlier interactive turns.

### 6.3 Probabilistic Semantic Gate vs. Deterministic OS Sandbox

Auto Mode and operating-system sandboxes address two orthogonal security dimensions and cannot substitute for one another in production:

| Comparison Axis | Claude Code Auto Mode | OS-Level Sandbox (Seatbelt / bubblewrap / Container) |
| :--- | :--- | :--- |
| **Control Plane** | Semantic understanding and alignment with user intent | Kernel-level filesystem mount restrictions and network namespace isolation |
| **Enforcement Guarantee** | **Probabilistic** (5.7%–17% baseline FNR range) | **Deterministic** (paths and ports outside the boundary are unreachable at kernel level) |
| **Primary Strength** | Blocks destructive mistakes within legitimate sandbox rights (force pushes, dropping active tables) | Hard-blocks unauthorized file reads and outbound connections even under arbitrary code execution |
| **Combined Role** | Guards intent and business semantics inside the workspace | Provides a hard physical boundary against tail false negatives |

---

## 7. Production Practices and Engineering Recommendations

### 7.1 Representative Enterprise Production Patterns

Anthropic's August 2026 production case study, *Running auto mode in production*, highlights three representative enterprise deployment patterns:

- **Nuro (Autonomous Driving)**: Runs unattended overnight research and engineering sessions (e.g., 22:00 to 05:00), delivering multiple ready-to-review PRs by morning without requiring live human babysitting.
- **Gusto (Enterprise SaaS)**: Adopted as a proactive security upgrade to replace approval-fatigued rubber-stamping while enabling engineers to invoke MCP services and logging tools in high-frequency short loops.
- **Garner Health (Healthcare Tech)**: Rolled out standardized Managed Settings baselines across the organization, reducing manual prompt babysitting overhead while enforcing uniform safety standards.

### 7.2 Engineering Rollout Checklist

1. **Declare Trusted Infrastructure Boundaries First**: Before enabling Auto Mode, populate `autoMode.environment` in `~/.claude/settings.json` or enterprise Managed Settings (internal Git domains, artifact registries, storage buckets) so exfiltration detection stays accurate without blocking routine internal workflows.
2. **Enforce Static Checks on Policy Changes**: Always retain `$defaults` in every customized rule bucket; run `claude auto-mode config` to verify merged rules and `claude auto-mode critique` to catch ambiguity and false-positive risks before rollout.
3. **Downgrade Critical Production Red Lines to Ask or Deny**: Explicitly place direct production database mutations, live Terraform applies, and irreversible external release tools under `permissions.ask` or `permissions.deny` rather than relying on probabilistic classification.
4. **Layer OS Sandboxing for Overnight and Untrusted Repo Tasks**: Wrap Auto Mode sessions in containers or OS sandboxes whenever running unattended overnight jobs or auditing untrusted third-party repositories, using deterministic kernel isolation to backstop probabilistic tail misses.

---

## References

1. Anthropic Engineering — *How we built Claude Code auto mode: a safer way to skip permissions* (John Hughes, March 25, 2026)
2. Anthropic — *Running auto mode in production* (August 2026)
3. Claude Code Documentation — *Permission Modes & Auto Mode Configuration (`autoMode`)*
4. Ji et al. (2026) — *Measuring the Permission Gate: A Stress-Test Evaluation of Claude Code's Auto Mode* (`arXiv:2604.04978`, AmPermBench)
