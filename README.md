# Babel

## Bootstrap

Install Git, Node.js 22.14+ with npm, and Bun 1.3+ for the backend. From PowerShell:

```powershell
git clone --recurse-submodules https://github.com/Nominy/babel.git
cd babel
# Existing checkout:
git submodule update --init --recursive

npm --prefix shared/babel-extension-platform ci
npm --prefix shared/babel-inference ci
npm --prefix babel-helper-extension-repo ci
npm --prefix drafting/gold-drafting-extension ci
npm --prefix reviewer/review-interceptor-extension ci
npm --prefix reviewer/babel-review-grader-extension ci
bun install --cwd reviewer/review-backend
```

## Build and load extensions

Run from this directory. Enable Developer mode in `chrome://extensions`, then load the indicated folder unpacked.

| Product | Command | Load folder |
| --- | --- | --- |
| [Helper](babel-helper-extension-repo/README.md) | `npm --prefix babel-helper-extension-repo run build` | `babel-helper-extension-repo/babel-helper-extension/` |
| [Gold Drafting](drafting/gold-drafting-extension/README.md) | `npm --prefix drafting/gold-drafting-extension run build` | `drafting/gold-drafting-extension/babel-gold-drafting-extension/` |
| [Review Helper](reviewer/review-interceptor-extension/README.md) | `npm --prefix reviewer/review-interceptor-extension run build:dev` | `reviewer/review-interceptor-extension/build/dev/` |
| [Review Grader](reviewer/babel-review-grader-extension/README.md) | `npm --prefix reviewer/babel-review-grader-extension run build` | `reviewer/babel-review-grader-extension/` |
| [Alpha Eval — Quiz & D1](evaluator/babel-alpha-eval-extension/README.md) | `npm --prefix evaluator/babel-alpha-eval-extension run build` | `evaluator/babel-alpha-eval-extension/build/` |

Helper and Gold `build` commands preserve the version and synchronize the unpacked folder; bump versions explicitly with `version:patch` when preparing a release. Reload extensions and refresh dashboard tabs after rebuilding. Review Grader requires Review Helper and the current backend. Configure user OpenRouter keys in extension settings for model requests.

### Alpha Eval: Quiz and local D1

The [Alpha Eval companion](evaluator/babel-alpha-eval-extension/README.md) combines the
two-column evaluation layout with **Quiz Mode**, **Semi-Auto**, **Auto** and settings.
Semi-Auto always waits for manual Submit. Auto also waits for a human whenever a
question is unresolved or below the configurable confidence threshold (65% by
default); uncertain questions remain unanswered and sound an alert. The native
mandatory-listening gate and native Submit validation still apply. **9** submits
only a completed, unlocked form; Quiz uses **1/2/3** for Yes/No/back.

This consumer reuses the shared D1 Omni audio/WebGPU engine and installer. Its
[Library rules and provenance](evaluator/babel-alpha-eval-extension/LIBRARY-RULES.md)
include nine documents and 572 reference examples. Practical Reboot Guide is
excluded. Model scores are not measured accuracy; this is an experimental
unpacked extension and real tasks still need manual quality checks.

Build, then test with
`npm --prefix evaluator/babel-alpha-eval-extension test`. No model weights,
audio recordings, API keys, or browser profiles are included in source control.

### Experimental on-device decision models

These are separate unpacked builds, not the store builds. Review classification and grades are **previews**, not automatic feedback. Gold Initial Fill requires human approval. Do not install alongside another copy of the same product on the same dashboard. This replaces decision inference, not the Babel dashboard, project-document APIs, free-form writing, or every network feature.

From the parent checkout on Windows, after bootstrap:

```powershell
$run = 'D:\Models\babel-d1-1b702520'
$bench = 'shared/babel-inference/packages/babel-lfm3/bench'
psmux new-session -d -s babel-d1-install -- node "$bench/provision-d1.mjs" $run
```

Attach with `psmux attach -t babel-d1-install`. The installer pins and checks eight files (2,096,189,651 bytes) from [LiquidAI/d1-Omni-2B-ONNX](https://huggingface.co/LiquidAI/d1-Omni-2B-ONNX). `status.json`, `events.jsonl`, and `console.log` live under `$run`. Create `$run\STOP` for graceful cancellation; remove it and repeat the launch to resume validated bytes. Wait for `status: completed` before building. An air-gapped machine can use a copy of the verified revision directory.

```powershell
$env:BABEL_D1_MODEL_DIR = "$run\1b702520237e41b5e9d8bbbb128c84e5becd0b19"
npm --prefix reviewer/review-interceptor-extension run build:offline
npm --prefix drafting/gold-drafting-extension run build:local-decisions
```

Load `reviewer/review-interceptor-extension/build/offline` or `drafting/gold-drafting-extension/build/local-decisions`. Open **Extension options** in a tab, select `$env:BABEL_D1_MODEL_DIR` and leave the tab open. No local server or model API key is used. Each extension owns its own page; missing weights, a closed tab or a failed GPU run does not retry against the cloud. Gold alignment requires **Run on: This PC** and the installed ASR model.

Review uses the bundled default template catalog, rather than a mutable server catalog. For offline replay, select a local task JSON in the workspace (not a hosted Lab history ID). The full review guide is presented to D1. The [inference workspace](shared/babel-inference/README.md) documents the tiled kernel and its measured limitations.

## GPU inference development

Gold imports its compute implementation from the private
[`shared/babel-inference`](shared/babel-inference/README.md) workspace.
Edit/test kernels, DSP, LFM3, ZipEnhancer and runtime ownership there; Gold keeps
the Chrome/editor adapters. The workspace README documents standalone GPU gates,
model/input requirements, durable progress and stop/resume controls.

### Deterministic inference benchmark

On the benchmark workstation, run `bash autoresearch.sh` (Git Bash on Windows).
It bundles current shared source and runs local real-model inference, without
downloads or paid requests. Installed workspace dependencies, Chrome/Playwright,
WebGPU, and the private model/audio fixtures are required; missing or changed
fixtures fail rather than silently substituting synthetic data.

`METRIC inference_ms` is the sum of two warm-workload medians: LFM3's three-clip
encoder/decoder sweep and ZipEnhancer's complete 104.1-second mono enhancement
pass. Separate `lfm3_ms` and `zipenhancer_ms` metrics expose model regressions.
Three measured repetitions follow warmup. Loading, reference checks and artifact
persistence are excluded; LFM3 uses precomputed log-mel features. This is an
inference-workload metric, not extension/UI latency or a full-corpus quality score.

The launcher creates a detached `psmux` session, prints attach/control commands,
and waits for its terminal receipt. `.runs/autoresearch-*/` retains aggregate
`status.json`, `events.jsonl`, `process.log`, `result.json`, `metrics.txt`, and
per-model progress/checkpoints. Sessions exit with their workload. To stop/resume:

```sh
node shared/babel-inference/bench/autoresearch.mjs --out RUN_DIRECTORY --stop
bash autoresearch.sh --out RUN_DIRECTORY --resume
```

Stop prevents new work and requests bounded browser cancellation; completed
clip/pass receipts survive, while an interrupted unit restarts after warmup.
Resume validates source/input identities. Use a **new** run directory after
changing code or inputs. `--stop-after lfm3` exercises the model-stage recovery
boundary and exits 75 without publishing a successful metric.

Exact LFM3 tokens/text and CUDA embedding tolerances, plus ZipEnhancer waveform
error and sample-clock checks, gate every measured result against frozen local
references. The fixture definitions and exact prerequisites live in
`shared/babel-inference/bench/autoresearch-{lfm3-fixtures,lfm3,zipenhancer}.mjs`.
Other GPU workloads are never stopped automatically; contention is recorded
and must be controlled before interpreting speedup claims.

## Run the backend

```powershell
Copy-Item reviewer/review-backend/.env.runtime.example reviewer/review-backend/.env.runtime
# Edit .env.runtime; replace the example admin credentials before starting.
npm --prefix shared/babel-extension-platform run e2e:install:recreation
bun run --cwd reviewer/review-backend build:lab
bun run --cwd reviewer/review-backend dev
```

Backend: `http://127.0.0.1:3001`; health: `/health`; admin: `/templates-lab`. See [backend deployment](reviewer/review-backend/README.md) for credentials, data and production commands.

The public volunteer coordinator is in [L0 Draft Engine](drafting/l0-draft-engine/README.md); it runs no model and needs no GPU.

[Shared browser setup and commands](shared/babel-extension-platform/README.md) are separate from ordinary extension builds. Packaging and store publishing commands remain in each product README; ZIPs go to `.artifacts/`, not source control.
