---
title: 'Qwen4-35B-A3B-FP8 on Blackwell G4: vLLM Deployment & Benchmarks'
description: Hands-on notes on serving Qwen4-35B-A3B-FP8 with vLLM on a single RTX PRO 6000 Blackwell GPU, covering concurrency saturation, Prefix Caching, and 274K KV Cache benchmarks.
date: 2026-12-11T00:00:00.000Z
tags:
  - AI
  - LLM
  - AI Infra
  - vLLM
  - Qwen
authors:
  - bx
draft: false
slug: qwen4-blackwell-vllm-deployment-en
lang: en
translationKey: qwen4-blackwell-vllm-deployment
---

This post documents my beginner-friendly journey deploying `Qwen/Qwen4-35B-A3B-FP8` on a Blackwell G4 instance. Note that this is a single-GPU walkthrough—I hope it offers useful references and takeaways for both of us.

Model repository: [Qwen/Qwen4-35B-A3B-FP8 (Hugging Face)](https://huggingface.co/Qwen/Qwen4-35B-A3B-FP8)

![Qwen/Qwen4-35B-A3B-FP8 model card on Hugging Face](/blog/qwen4-blackwell-vllm-deployment/01-qwen4-huggingface-model-card.png)

`Qwen4-35B-A3B` is a **35B total / 3B active MoE** model paired with a 20B N-gram embedding table and a 2B MTP (Multi-Token Prediction) head:

- BF16 weights take about 72.7 GB; FP8 weights take about 39.7 GB; the N-gram table is automatically placed in CPU RAM (about 20.5 GB).

To serve this model comfortably on a single card, we chose the G4 runtime on Colab:

> **RTX PRO 6000 Blackwell (94.97 GiB VRAM, SM 12.0, 176 GiB RAM)**

## Deployment

We use vLLM as the inference engine—see the [vLLM Documentation](https://docs.vllm.ai/en/latest/).

First, check the GPU status:

```bash
nvidia-smi
```

> **`nvidia-smi`** stands for **NVIDIA System Management Interface**, the built-in CLI monitoring utility shipped with NVIDIA drivers.

![Initial nvidia-smi output on RTX PRO 6000 Blackwell](/blog/qwen4-blackwell-vllm-deployment/02-nvidia-smi-initial-gpu.png)

At this point in time, Qwen4 is a brand-new architecture and the PyPI release `vLLM 0.35.0` has not yet merged the `qwen4` parser. We install a nightly wheel directly with `uv`:

```bash
# uv
pip install -q uv

uv pip install --system --torch-backend=auto \
  "https://wheels.vllm.ai/2f83805275460e169ab3ae540e5a17b5d12398e8/vllm-0.35.0rc1.dev798%2Bg2f8380527-cp38-abi3-manylinux_2_28_x86_64.whl"

# 预下载 FlashInfer
flashinfer download-kernels
```

Start the Qwen4 inference server:

```bash
export VLLM_USE_RUST_FRONTEND=1          # 启用 Rust 前端
export VLLM_ENGINE_READY_TIMEOUT_S=3600  # 放宽首次启动编译算子的超时上限

vllm serve Qwen/Qwen4-35B-A3B-FP8 \
  --trust-remote-code \
  --enable-prefix-caching \
  --tensor-parallel-size 1 \
  --max-model-len auto \
  --disable-flashinfer-autotune \
  --kv-cache-dtype nvfp4 \
  --attention-config.indexer_kv_dtype fp8 \
  --enable-auto-tool-choice \
  --tool-call-parser qwen4 \
  --reasoning-parser qwen4 \
  --speculative-config '{"method":"mtp","num_speculative_tokens":3,"index_share_for_mtp_iteration":true}' \
  --language-model-only \
  --host 0.0.0.0 \
  --port 8000
```

![vLLM startup logs loading Qwen4-35B-A3B-FP8](/blog/qwen4-blackwell-vllm-deployment/03-vllm-serve-startup-logs.png)

Once you see `OpenAI server is ready to accept requests bind_address="0.0.0.0:8000"`, deployment is complete.

After startup finishes, let's check the idle GPU load:

![vLLM ready logs alongside nvidia-smi showing VRAM pre-allocation](/blog/qwen4-blackwell-vllm-deployment/04-vllm-ready-and-vram-preallocation.png)

Here VRAM usage is nearly 92%, yet temperature is `32°C` (cool), power draw is `84W / 600W`, and GPU-Util is `0%` (completely idle).

**vLLM (PagedAttention) pre-allocation mechanism:**

1. Actual model weights only consume about 39 GiB;
2. The remaining ~45 GiB is a pre-reserved "empty parking lot" (the KV Cache memory pool) that vLLM claims from CUDA upfront at startup.

Let's send a test chat completion request asking the model to explain PagedAttention in three simple sentences:

```bash
curl -s http://127.0.0.1:8000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{
    "model": "Qwen/Qwen4-35B-A3B-FP8",
    "messages": [{"role": "user", "content": "用三句话通俗解释什么是 PagedAttention"}],
    "max_tokens": 2048
  }' | python3 -m json.tool --no-ensure-ascii
```

![Testing /v1/chat/completions with a PagedAttention prompt and viewing vLLM stats](/blog/qwen4-blackwell-vllm-deployment/05-chat-completions-pagedattention-test.png)

## Post-Deployment Experiments & Learnings

We expose the local inference server using `cloudflared tunnel`:

> Cloudflare's quick tunnel feature is remarkably convenient and powerful—getting remote access up this fast was thanks to it.

Once the tunnel is up, we can call the endpoint directly from a remote client:

![Remote API calls to /v1/models and /v1/chat/completions over cloudflared tunnel](/blog/qwen4-blackwell-vllm-deployment/06-cloudflared-tunnel-remote-api.png)

### Concurrency Benchmark

Here we run a quick synthetic load script:

> It's fairly minimal and only varies the prompt prefix to bypass Prefix Caching.

```python
import sys, json, time, urllib.request
from concurrent.futures import ThreadPoolExecutor

CONCURRENCY = int(sys.argv[1]) if len(sys.argv) > 1 else 1
URL = "http://127.0.0.1:8000/v1/chat/completions"
MODEL = "Qwen/Qwen4-35B-A3B-FP8"

def one_req(i):
    # 每个请求加不同编号，刻意避开 Prefix Cache，纯测真实并发计算
    prompt = f"[Req #{i}] 请详细解释大语言模型推理中的 Prefill 和 Decode 阶段，以及为什么高并发能提升 GPU 利用率。"
    payload = json.dumps(
        {
            "model": MODEL,
            "messages": [{"role": "user", "content": prompt}],
            "max_tokens": 256,
            "stream": True,
            "stream_options": {"include_usage": True},
        }
    ).encode()
    req = urllib.request.Request(
        URL, data=payload, headers={"Content-Type": "application/json"}
    )
    t0 = time.perf_counter()
    ttft, out_tokens = None, 0
    with urllib.request.urlopen(req, timeout=180) as resp:
        for raw in resp:
            line = raw.decode("utf-8", errors="ignore").strip()
            if not line.startswith("data: ") or line == "data: [DONE]":
                continue
            chunk = json.loads(line[6:])
            if chunk.get("usage"):
                out_tokens = chunk["usage"].get("completion_tokens", out_tokens)
            choices = chunk.get("choices") or []
            if choices:
                d = choices[0].get("delta", {})
                if ttft is None and (
                    d.get("content") or d.get("reasoning") or d.get("reasoning_content")
                ):
                    ttft = time.perf_counter() - t0
    elapsed = time.perf_counter() - t0
    tpot = (elapsed - ttft) / max(out_tokens - 1, 1)
    return ttft, tpot, elapsed, out_tokens

t_start = time.perf_counter()
with ThreadPoolExecutor(max_workers=CONCURRENCY) as ex:
    results = list(ex.map(one_req, range(CONCURRENCY)))
wall = time.perf_counter() - t_start

avg_ttft = sum(r[0] for r in results) / CONCURRENCY * 1000
avg_tpot = sum(r[1] for r in results) / CONCURRENCY * 1000
total_tok = sum(r[3] for r in results)
user_tps = 1000 / avg_tpot
sys_tps = total_tok / wall

print(
    f"并发={CONCURRENCY:<2} | 平均TTFT={avg_ttft:6.1f}ms | 平均TPOT={avg_tpot:5.2f}ms/tok "
    f"| 单人速度={user_tps:6.1f} tok/s | 整卡总吞吐={sys_tps:7.1f} tok/s | 总耗时={wall:.2f}s"
)
```

![Terminal output of bench_c.py from concurrency 1 to 32](/blog/qwen4-blackwell-vllm-deployment/07-concurrency-benchmark-terminal.png)

What jumps out immediately is that going from concurrency 1 → 32 drops per-user speed from `225` to `72.9 tok/s`, while total GPU output surges by 8.5×.

At concurrency 32 we still hadn't hit the G4's compute saturation point, so we pushed further:

![Concurrency saturation benchmark curves from 1 to 256 requests on RTX PRO 6000 Blackwell](/blog/qwen4-blackwell-vllm-deployment/08-concurrency-saturation-chart.png)

| Concurrency | Avg TTFT | Avg TPOT | Per-User Speed | Total GPU Throughput | Speedup vs c=1 | Wall Time | Peak Power | GPU Util | Regime |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `35.6 ms` | `4.62 ms/tok` | `216.4 tok/s` | `185.5 tok/s` | `1.0×` | `1.38 s` | `334 W` | `99%` | Memory-bandwidth bound |
| 2 | `28.8 ms` | `5.48 ms/tok` | `182.6 tok/s` | `307.4 tok/s` | `1.7×` | `1.67 s` | `362 W` | `100%` | Memory-bandwidth bound |
| 4 | `31.3 ms` | `7.07 ms/tok` | `141.4 tok/s` | `526.3 tok/s` | `2.8×` | `1.95 s` | `398 W` | `100%` | Memory-bandwidth bound |
| 8 | `57.0 ms` | `8.96 ms/tok` | `111.6 tok/s` | `815.7 tok/s` | `4.4×` | `2.51 s` | `409 W` | `100%` | Linear ramp-up |
| 16 | `77.6 ms` | `10.86 ms/tok` | `92.1 tok/s` | `1,327.8 tok/s` | `7.2×` | `3.08 s` | `433 W` | `100%` | Linear ramp-up |
| 32 | `92.4 ms` | `13.70 ms/tok` | `73.0 tok/s` | `2,083.3 tok/s` | `11.2×` | `3.93 s` | `429 W` | `100%` | Linear ramp-up |
| 64 | `149.1 ms` | `18.91 ms/tok` | `52.9 tok/s` | `3,062.7 tok/s` | `16.5×` | `5.35 s` | `410 W` | `100%` | Approaching saturation |
| 96 | `188.4 ms` | `23.55 ms/tok` | `42.5 tok/s` | `3,658.3 tok/s` | `19.7×` | `6.72 s` | `411 W` | `100%` | Golden saturation knee |
| 128 | `282.4 ms` | `28.04 ms/tok` | `35.7 tok/s` | `3,667.1 tok/s` | `19.8×` | `8.94 s` | `418 W` | `100%` | Throughput plateau |
| 192 | `2,683.9 ms` | `26.27 ms/tok` | `38.1 tok/s` | `3,732.8 tok/s` | `20.1×` | `13.17 s` | `423 W` | `100%` | Overload queueing |
| 256 | `4,117.1 ms` | `28.95 ms/tok` | `34.5 tok/s` | `3,847.3 tok/s` | `20.7×` | `17.03 s` | `432 W` | `100%` | Overload queueing |

### Automatic Prefix Caching (APC) Experiments

> Enabled via `--enable-prefix-caching` in vLLM.

Next, we ran targeted experiments on Prompt Cache behavior. Here are the visual results:

![Prefix Caching benchmark charts for edit-position sensitivity and context scaling](/blog/qwen4-blackwell-vllm-deployment/09-prefix-caching-benchmark-chart.png)

#### Experiment 1: Edit Position vs. Cache Hit Rate and TTFT on a 22.5K Document

Using a fixed **22,567-token** document, we made a single-point edit at `0%` / `25%` / `50%` / `75%` / `100%` (changing only the trailing question) and recorded the actual delta of `vllm:prefix_cache_hits_total` from `/metrics` alongside TTFT:

| Test Case | Prompt Tokens | Cached Hit Tokens | Hit Rate | TTFT | Total Latency (16 tok) | Speedup vs Cold |
| --- | --- | --- | --- | --- | --- | --- |
| **Cold Start (Cache Miss)** | `22,567` | `0` | `0.0%` | `763.2 ms` | `856.7 ms` | `1.0×` |
| **+1 char at start (`0%`)** | `22,567` | `0` | `0.0%` | `759.0 ms` | `852.9 ms` | `1.0×` |
| **Edit 1 word at 1/4 (`25%`)** | `22,568` | `0` | `0.0%` | `740.3 ms` | `825.2 ms` | `1.0×` |
| **Edit 1 word at midpoint (`50%`)** | `22,568` | `4,352` (`2×2176`) | `19.3%` | `597.4 ms` | `670.9 ms` | `1.3×` |
| **Edit 1 word at 3/4 (`75%`)** | `22,568` | `10,880` (`5×2176`) | `48.2%` | `384.5 ms` | `484.4 ms` | `2.0×` |
| **Full shared prefix (`100%`)** | `22,567` | `21,760` (`10×2176`) | **`96.4%`** | **`63.8 ms`** | `144.1 ms` | **`12.0×`** |

#### Experiment 2: Context Length Scaling (4.5K → 142K), Cold Start vs. Prefix Cache Hit

For documents of increasing length, we sent a first cold-start request followed by a second request sharing the same prefix with a new question:

| Context Scale | Actual Prompt Tokens | Cold TTFT (Miss) | Cached TTFT (Hit) | Hit Tokens | Hit Rate | **TTFT Speedup** |
| --- | --- | --- | --- | --- | --- | --- |
| **4.5K** | `4,527` | `159.5 ms` | **`43.5 ms`** | `4,352` (`2×2176`) | `96.1%` | **`3.7×`** |
| **18.5K** | `18,527` | `603.2 ms` | **`70.8 ms`** | `17,408` (`8×2176`) | `94.0%` | **`8.5×`** |
| **37.8K** | `37,767` | `1,234.1 ms` | **`61.0 ms`** | `36,992` (`17×2176`) | `97.9%` | **`20.2×`** |
| **71.1K** | `71,067` | `2,328.1 ms` | **`78.3 ms`** | `69,632` (`32×2176`) | `98.0%` | **`29.7×`** |
| **142K** | `142,107` | **`4,778.6 ms`** | **`63.5 ms`** | `141,440` (`65×2176`) | **`99.5%`** | **`75.3×`** |

With Prefix Caching enabled, whether the document is 4.5K or 142K tokens, a prefix hit pins TTFT to a flat `43–78 ms` floor—essentially computing only the few dozen new tokens at the end!

#### How Prompt Caching Works

> Taking vLLM as an example (this section was drafted with Gemini Neon).

**1. Paged Block Partitioning (PagedAttention)**

Rather than storing a request's KV Cache in one contiguous slice of VRAM, vLLM partitions it into fixed-size physical blocks, much like OS virtual memory paging. Standard Transformers typically use 16 or 32 tokens per block, while our experiments above show that Qwen4's hybrid linear-attention architecture aligns prefix blocks at `2,176` tokens.

**2. Chained Prefix Hashing**

Once the first request finishes Prefill, vLLM computes a hash ID for each full KV block and indexes it in a lookup table (Hash → physical VRAM block address):

$$
\operatorname{Hash}(\text{Block}_i) = \operatorname{hash}\bigl(\operatorname{Hash}(\text{Block}_{i-1}) \;\|\; \text{Tokens}(\text{Block}_i)\bigr)
$$

The key property is this chained dependency: every block's hash depends on the hash of the preceding block.

**3. Zero-Copy, Zero-Compute Reuse on Subsequent Requests**

When a second request arrives, vLLM tokenizes the prompt and walks block by block, hashing and probing the table:

- **Cache Hit**: it points directly to the existing physical KV block in VRAM, skipping Prefill computation for that block entirely;
- **Cache Miss**: lookup stops immediately at the first mismatch, and Prefill runs normally from that block onward.

> [!NOTE]
> This cleanly explains every observation in the experiments above:
>
> - **Change 1 character at the start**: Block 1's hash changes → every downstream chained hash changes → hit rate drops to 0%;
> - **Change 1 word in the middle**: all complete blocks before the edit keep their hashes and are reused, while everything from the edited block onward is recomputed;
> - **Change only the trailing question**: 99.5% of blocks hit, so even a 142K-token prompt responds in 63 ms.

**4. LRU Eviction Under Memory Pressure**

After a request completes, vLLM does not immediately discard its KV blocks; it leaves them in the pool for future reuse. Only when new requests arrive and free blocks run short does vLLM evict the least recently used (LRU) blocks.

### Needle in a Haystack & Real KV Cache Watermark

> A fun stress test.

Setup: hide a single secret sentence (such as "The secret passcode is 73918") inside a massive haystack of unrelated text (up to hundreds of thousands of tokens), ask Qwen4 to retrieve it, and watch `/metrics` in real time to see what percentage of the KV Cache pool is actually consumed.

![Needle-in-a-Haystack heatmap (17K to 274K) and NVFP4 KV Cache watermark chart](/blog/qwen4-blackwell-vllm-deployment/10-needle-in-haystack-kv-watermark-chart.png)

Detailed results:

| Bucket | Depth | Actual Prompt Tokens | Secret Code vs. Answer | Result | TTFT (Prefill) | Prefill Speed | Decode Speed | Peak KV Pool Usage |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 16K | `10%` | `17,178` | `389739` / `389739` | PASS | `0.58 s` | `29,787 tok/s` | `128.2 tok/s` | `1.36%` |
| 16K | `50%` | `17,558` | `927382` / `927382` | PASS | `0.58 s` | `30,283 tok/s` | `207.3 tok/s` | `1.39%` |
| 16K | `90%` | `16,798` | `477009` / `477009` | PASS | `0.56 s` | `30,064 tok/s` | `242.0 tok/s` | `1.36%` |
| 64K | `10%` | `69,998` | `436867` / `436867` | PASS | `2.30 s` | `30,416 tok/s` | `208.4 tok/s` | `2.11%` |
| 64K | `50%` | `68,478` | `210520` / `210520` | PASS | `2.26 s` | `30,351 tok/s` | `223.2 tok/s` | `2.08%` |
| 64K | `90%` | `68,478` | `162277` / `162277` | PASS | `2.26 s` | `30,312 tok/s` | `238.3 tok/s` | `2.08%` |
| 128K | `10%` | `139,918` | `178053` / `178053` | PASS | `4.71 s` | `29,735 tok/s` | `239.7 tok/s` | `3.08%` |
| 128K | `50%` | `136,878` | `116028` / `116028` | PASS | `4.58 s` | `29,855 tok/s` | `198.4 tok/s` | `3.02%` |
| 128K | `90%` | `139,918` | `340511` / `340511` | PASS | `4.71 s` | `29,695 tok/s` | `224.5 tok/s` | `3.08%` |
| 256K | `10%` | `279,758` | `803194` / `803194` | PASS | `9.93 s` | `28,178 tok/s` | `210.0 tok/s` | `5.01%` |
| 256K | `50%` | `273,678` | `630964` / `630964` | PASS | `9.71 s` | `28,190 tok/s` | `205.7 tok/s` | `4.92%` |
| 256K | `90%` | `267,598` | `739862` / `739862` | PASS | `9.46 s` | `28,273 tok/s` | `231.2 tok/s` | `4.83%` |

Even buried dead center (`50%` depth, notoriously the hardest region for recall) inside **274K tokens** of irrelevant logs, `Qwen4-35B-A3B-FP8` pulled out the 6-digit secret code verbatim, with zero accuracy collapse under NVFP4 KV Cache quantization.

You can clearly feel that Qwen4's **linear attention (GDN) + sparse attention (QSA)** delivers near-$O(N)$ engineering efficiency on ultra-long contexts.
