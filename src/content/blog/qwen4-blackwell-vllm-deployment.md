---
title: Blackwell G4 单卡部署 Qwen4-35B-A3B-FP8：vLLM 实战与推理机制实测
description: 记录在 Colab RTX PRO 6000 Blackwell 单卡上使用 vLLM 部署 Qwen4-35B-A3B-FP8 的完整流程，并围绕并发饱和拐点、Prefix Caching 命中规律与 274K 大海捞针 KV Cache 水位进行系统实测。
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
slug: qwen4-blackwell-vllm-deployment
translationKey: qwen4-blackwell-vllm-deployment
---

本文主要记录一下我一个初出茅庐的选手在 Blackwell G4 上部署 `Qwen/Qwen4-35B-A3B-FP8` 的历程吧，需要说明的是本次只是单卡流程，希望能给我和你带来帮助和思考。

模型仓库：[Qwen/Qwen4-35B-A3B-FP8 (Hugging Face)](https://huggingface.co/Qwen/Qwen4-35B-A3B-FP8)

![Qwen/Qwen4-35B-A3B-FP8 Hugging Face 模型卡片](/blog/qwen4-blackwell-vllm-deployment/01-qwen4-huggingface-model-card.png)

`Qwen4-35B-A3B` 是 **35B 总参 / 3B 激活的 MoE** + 20B N-gram 词表 + 2B MTP 预测头：

- BF16 权重约 72.7 GB；FP8 权重约 39.7 GB；N-gram 词表自动放 CPU 内存（约 20.5 GB）。

想要部署这个模型的话，我们最终选择 Colab 里面的 G4 型号：

> **RTX PRO 6000 Blackwell（94.97 GiB VRAM，SM 12.0，176 GiB RAM）**

## 部署

我们这里选用 vLLM 引擎，参考 [vLLM 官方文档](https://docs.vllm.ai/en/latest/)。

先看看卡的基本情况：

```bash
nvidia-smi
```

> **`nvidia-smi`** 全称 **NVIDIA System Management Interface**（英伟达系统管理接口），是英伟达驱动自带的显卡状态监控工具。

![nvidia-smi 查看 RTX PRO 6000 Blackwell 初始显存与状态](/blog/qwen4-blackwell-vllm-deployment/02-nvidia-smi-initial-gpu.png)

这个时间点 Qwen4 属于最新的架构，PyPI 正式版 `vLLM 0.35.0` 尚未合入 `qwen4` 解析器，直接用 `uv` 指定 Nightly Wheel URL 安装：

```bash
# uv
pip install -q uv

uv pip install --system --torch-backend=auto \
  "https://wheels.vllm.ai/2f83805275460e169ab3ae540e5a17b5d12398e8/vllm-0.35.0rc1.dev798%2Bg2f8380527-cp38-abi3-manylinux_2_28_x86_64.whl"

# 预下载 FlashInfer
flashinfer download-kernels
```

启动推理服务 Qwen4：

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

![vLLM 启动加载 Qwen4-35B-A3B-FP8 日志](/blog/qwen4-blackwell-vllm-deployment/03-vllm-serve-startup-logs.png)

看到 `OpenAI server is ready to accept requests bind_address="0.0.0.0:8000"` 即部署完成。

全部部署完成后可以看一下当前负载情况：

![vLLM 就绪日志与 nvidia-smi 显存预分配状态](/blog/qwen4-blackwell-vllm-deployment/04-vllm-ready-and-vram-preallocation.png)

这里看到显存占了将近 92%，温度：`32°C`（冰凉），功耗：`84W / 600W`，GPU-Util（计算利用率）：`0%`（完全空闲）。

**vLLM（PagedAttention）的预分配机制：**

1. 真正被模型权重吃掉的只有约 39 GiB；
2. 多出来的约 45 GiB 是 vLLM 启动时提前向 CUDA 承包下来的「空车位」（KV Cache 显存池）。

请求推理对话，这里问一下“用三句话通俗解释什么是 PagedAttention”：

```bash
curl -s http://127.0.0.1:8000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{
    "model": "Qwen/Qwen4-35B-A3B-FP8",
    "messages": [{"role": "user", "content": "用三句话通俗解释什么是 PagedAttention"}],
    "max_tokens": 2048
  }' | python3 -m json.tool --no-ensure-ascii
```

![调用 /v1/chat/completions 测试 PagedAttention 问答与 vLLM 推理指标](/blog/qwen4-blackwell-vllm-deployment/05-chat-completions-pagedattention-test.png)

## 基于部署后的实测与学习

我们使用 `cloudflared tunnel` 把我们的模型代理出来：

> Cloudflare 提供的这个功能确实方便和强大，本次这么快捷多亏了它。

建立隧道后我们就可以作为客户端去进行正常的调用了：

![通过 cloudflared tunnel 远程调用 /v1/models 与 /v1/chat/completions](/blog/qwen4-blackwell-vllm-deployment/06-cloudflared-tunnel-remote-api.png)

### 并发测试

这里使用模拟脚本：

> 比较简陋，只做了对前缀 Cache 的限制。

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

![并发 1 到 32 的 bench_c.py 终端实测输出](/blog/qwen4-blackwell-vllm-deployment/07-concurrency-benchmark-terminal.png)

我们视觉上能观察到的点就是，并发 1 → 32，虽然单人速度从 `225` 降到了 `72.9 tok/s`，而整张卡的产出效率直接暴涨 8.5 倍。

跑到 32 其实发现并没有到达 G4 的算力饱和点，我们这里继续往深测，结果如下：

![RTX PRO 6000 Blackwell 并发 1 到 256 饱和压测曲线](/blog/qwen4-blackwell-vllm-deployment/08-concurrency-saturation-chart.png)

| 并发数 | 平均 TTFT | 平均 TPOT | 单人速度 | 整卡总吞吐 | 相对单并发倍增 | 总耗时 | 峰值功耗 | GPU 利用率 | 所处阶段 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `35.6 ms` | `4.62 ms/tok` | `216.4 tok/s` | `185.5 tok/s` | `1.0×` | `1.38 s` | `334 W` | `99%` | 显存带宽受限区 |
| 2 | `28.8 ms` | `5.48 ms/tok` | `182.6 tok/s` | `307.4 tok/s` | `1.7×` | `1.67 s` | `362 W` | `100%` | 显存带宽受限区 |
| 4 | `31.3 ms` | `7.07 ms/tok` | `141.4 tok/s` | `526.3 tok/s` | `2.8×` | `1.95 s` | `398 W` | `100%` | 显存带宽受限区 |
| 8 | `57.0 ms` | `8.96 ms/tok` | `111.6 tok/s` | `815.7 tok/s` | `4.4×` | `2.51 s` | `409 W` | `100%` | 线性爬坡区 |
| 16 | `77.6 ms` | `10.86 ms/tok` | `92.1 tok/s` | `1,327.8 tok/s` | `7.2×` | `3.08 s` | `433 W` | `100%` | 线性爬坡区 |
| 32 | `92.4 ms` | `13.70 ms/tok` | `73.0 tok/s` | `2,083.3 tok/s` | `11.2×` | `3.93 s` | `429 W` | `100%` | 线性爬坡区 |
| 64 | `149.1 ms` | `18.91 ms/tok` | `52.9 tok/s` | `3,062.7 tok/s` | `16.5×` | `5.35 s` | `410 W` | `100%` | 逼近饱和 |
| 96 | `188.4 ms` | `23.55 ms/tok` | `42.5 tok/s` | `3,658.3 tok/s` | `19.7×` | `6.72 s` | `411 W` | `100%` | 黄金饱和拐点 |
| 128 | `282.4 ms` | `28.04 ms/tok` | `35.7 tok/s` | `3,667.1 tok/s` | `19.8×` | `8.94 s` | `418 W` | `100%` | 吞吐平台期 |
| 192 | `2,683.9 ms` | `26.27 ms/tok` | `38.1 tok/s` | `3,732.8 tok/s` | `20.1×` | `13.17 s` | `423 W` | `100%` | 过载排队区 |
| 256 | `4,117.1 ms` | `28.95 ms/tok` | `34.5 tok/s` | `3,847.3 tok/s` | `20.7×` | `17.03 s` | `432 W` | `100%` | 过载排队区 |

### 前缀 Cache 实验（APC）

> vLLM 里开的 `--enable-prefix-caching`。

这里我们对 Prompt Cache 做一次实验，具体结果如报表所示：

![Prefix Caching 改动位置与上下文长度扩展专项实测图表](/blog/qwen4-blackwell-vllm-deployment/09-prefix-caching-benchmark-chart.png)

#### 实验一：固定 22.5K 长文档，改动位置对缓存命中率与 TTFT 的影响

固定一份 **22,567 tokens** 的长文档，分别在 `0%` / `25%` / `50%` / `75%` / `100%`（仅末尾换问题）处做单点改动，实测 `/metrics` 中 `vllm:prefix_cache_hits_total` 的真实增量与 TTFT：

| 实验组 | Prompt Tokens | 真实命中 Tokens | 命中率 | 首字延迟 TTFT | 总耗时 (16 tok) | 相对冷启动加速 |
| --- | --- | --- | --- | --- | --- | --- |
| **冷启动 (Cache Miss)** | `22,567` | `0` | `0.0%` | `763.2 ms` | `856.7 ms` | `1.0×` |
| **最开头加 1 字 (`0%`)** | `22,567` | `0` | `0.0%` | `759.0 ms` | `852.9 ms` | `1.0×` |
| **1/4 处改 1 词 (`25%`)** | `22,568` | `0` | `0.0%` | `740.3 ms` | `825.2 ms` | `1.0×` |
| **正中间改 1 词 (`50%`)** | `22,568` | `4,352` (`2×2176`) | `19.3%` | `597.4 ms` | `670.9 ms` | `1.3×` |
| **3/4 处改 1 词 (`75%`)** | `22,568` | `10,880` (`5×2176`) | `48.2%` | `384.5 ms` | `484.4 ms` | `2.0×` |
| **完整同前缀 (`100%`)** | `22,567` | `21,760` (`10×2176`) | **`96.4%`** | **`63.8 ms`** | `144.1 ms` | **`12.0×`** |

#### 实验二：上下文长度扩展（4.5K → 142K），冷启动 vs Prefix Cache 命中

对不同长度文档分别发送第 1 条冷启动请求和第 2 条同前缀新问题请求：

| 上下文规模 | 真实 Prompt Tokens | 冷启动 TTFT (Miss) | 缓存命中 TTFT (Hit) | 命中 Tokens | 命中率 | **TTFT 加速比** |
| --- | --- | --- | --- | --- | --- | --- |
| **4.5K** | `4,527` | `159.5 ms` | **`43.5 ms`** | `4,352` (`2×2176`) | `96.1%` | **`3.7×`** |
| **18.5K** | `18,527` | `603.2 ms` | **`70.8 ms`** | `17,408` (`8×2176`) | `94.0%` | **`8.5×`** |
| **37.8K** | `37,767` | `1,234.1 ms` | **`61.0 ms`** | `36,992` (`17×2176`) | `97.9%` | **`20.2×`** |
| **71.1K** | `71,067` | `2,328.1 ms` | **`78.3 ms`** | `69,632` (`32×2176`) | `98.0%` | **`29.7×`** |
| **142K** | `142,107` | **`4,778.6 ms`** | **`63.5 ms`** | `141,440` (`65×2176`) | **`99.5%`** | **`75.3×`** |

开启 Prefix Caching 后，无论文档是 4.5K 还是 142K，只要前缀命中，TTFT 都被死死按在 `43–78 ms` 的恒定地板上，相当于每次新提问只算末尾几十个新 token！

#### Prompt Cache 原理

> 这里以 vLLM 引擎为例，这段内容由 Gemini Neon 生成。

**1. 分页切块（PagedAttention）**

vLLM 不会把一条请求的 KV Cache 存成一整块连续显存，而是像操作系统管理内存一样，切成固定大小的物理块（Block）（传统 Transformer 常见 16/32 token 一块；我们刚才实验测出 Qwen4 这种混合线性注意力架构是按 `2,176` token 对齐）。

**2. 链式前缀哈希（Prefix Hashing）**

第 1 条请求做完 Prefill 后，vLLM 给每个填满的 KV 块生成一个「哈希身份证」，放进哈希表（Hash → 显存物理块地址）里：

$$
\operatorname{Hash}(\text{Block}_i) = \operatorname{hash}\bigl(\operatorname{Hash}(\text{Block}_{i-1}) \;\|\; \text{Tokens}(\text{Block}_i)\bigr)
$$

最关键的就是这个「链式依赖」：每一块的哈希都依赖前一块的哈希。

**3. 新请求查表复用（零拷贝、零计算）**

第 2 条请求进来后，vLLM 先把新 Prompt 分词，按块依次算链式哈希去查表：

- 查到了（Cache Hit）：直接把指针指向显存里现成的 KV 物理块，完全跳过这部分的 Prefill 计算；
- 一旦某一块没查到（Cache Miss）：立刻停止查表，从这一块开始往后老老实实重新算 Prefill。

> [!NOTE]
> 这就完美解释了刚才实验里的现象：
>
> - **开头改 1 个字**：第 1 块哈希就变了 → 后面所有块的链式哈希跟着全变 → 命中率瞬间归零；
> - **中间改 1 个词**：改动点之前的完整块哈希不变（依然复用），改动点之后的全部重算；
> - **只在末尾换问题**：前面 99.5% 的块全命中，14 万字也只要 63 ms！

**4. 显存不够时按 LRU 淘汰**

请求结束后，vLLM 不会立刻销毁算好的 KV 块，而是留在显存池里等后续请求复用；只有当新请求进来、空显存块不够时，才按 LRU（最近最少使用）原则把最久没被访问的旧块覆盖掉。

### 大海捞针与真实 KV Cache 水位

> 一个趣味实验。

玩法：具体往 **10 万字**的杂文正中间偷偷塞一句话（比如“秘密通行码是 73918”），让 Qwen4 把它找出来，同时盯着 `/metrics` 看真实 KV Cache 占了多少百分比。

![17K 到 274K 大海捞针热力图与 NVFP4 KV Cache 水位实测](/blog/qwen4-blackwell-vllm-deployment/10-needle-in-haystack-kv-watermark-chart.png)

具体数据如下：

| 档位 | 埋藏深度 | 实际 Prompt Tokens | 秘密暗号 vs 模型回答 | 召回结果 | TTFT (Prefill) | Prefill 速度 | Decode 速度 | 实时峰值 KV 占用 |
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

我们可以看出：哪怕在 **27.4 万 token** 的无关日志正中央（`50%` 深度，最容易丢失信息的区域），Qwen4-35B-A3B-FP8 依然一字不差地捞出了 6 位秘密暗号，且全程在 NVFP4 KV Cache 下未出现任何精度塌缩。

可以明显感受到，Qwen4 的**线性注意力（GDN）+ 稀疏注意力（QSA）**在长文本上确实做到了接近 $O(N)$ 的工程效率。
