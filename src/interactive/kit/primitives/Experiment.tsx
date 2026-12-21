import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ExperimentSession } from "../hooks/useExperiment.js";
import { ToolMark } from "./ToolMark.js";
import type { ParametersMap } from "../state/notebook.js";

export interface ExperimentMetric<T> {
  label: string;
  value: (inputs: T) => number | string;
  /** Optional machine-readable value, e.g. a vector behind a formatted text label. */
  raw?: (inputs: T) => number | string | readonly number[];
  format?: (value: number | string) => string;
}

export interface ExperimentProps<T extends ParametersMap> {
  session: ExperimentSession<T>;
  metrics: readonly ExperimentMetric<T>[];
  children: ReactNode;
  label?: string;
}

function formatMetric<T>(metric: ExperimentMetric<T>, inputs: T) {
  const value = metric.value(inputs);
  return metric.format ? metric.format(value) : String(value);
}

/** Export raw results, not the rounded labels shown on the page. */
function exportBook<T extends ParametersMap>(session: ExperimentSession<T>, metrics: readonly ExperimentMetric<T>[]) {
  const entry = (inputs: T) => ({
    inputs,
    results: Object.fromEntries(metrics.map((metric) => [metric.label, (metric.raw ?? metric.value)(inputs)])),
  });
  const file = {
    experiment: session.id,
    revision: session.revision,
    cursor: session.cursor,
    reference: session.reference ? entry(session.reference) : null,
    history: session.frames.map(entry),
  };
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: "application/json" }));
  link.download = session.id + ".json";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1500);
}

export function Experiment<T extends ParametersMap>({
  session,
  metrics,
  children,
  label = "实验记录",
}: ExperimentProps<T>) {
  const { reference, current, cursor, frames, pin, seek, source, storage } = session;
  const [manual, setManual] = useState("");
  const [copied, setCopied] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const copyId = useRef(0);
  useEffect(() => {
    setCopied(false);
    setManual("");
    setConfirmReset(false);
    return () => {
      copyId.current += 1;
    };
  }, [current, reference]);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy() {
    const href = session.shareUrl();
    const id = ++copyId.current;
    try {
      await navigator.clipboard.writeText(href);
      if (id === copyId.current) {
        setCopied(true);
        setManual("");
      }
    } catch {
      if (id === copyId.current) setManual(href);
    }
  }

  const notice = source === "shared" ? "已载入分享参数" : source === "restored" ? "已恢复上次实验" : "";
  return (
    <div className="ik-scope ik-experiment not-prose">
      {children}
      <section aria-label={label} className="ik-log">
        {reference && (
          <div className="ik-reference">
            <div className="ik-reference-title">
              <div>
                <strong>A · 快照</strong>
                <ToolMark name="next" />
                <strong>B · 当前</strong>
              </div>
              <button type="button" onClick={() => session.patch(reference)}>
                载入 A
              </button>
              <button type="button" onClick={() => pin(null)}>
                移除快照
              </button>
            </div>
            <dl>
              {metrics.map((metric) => (
                <div key={metric.label}>
                  <dt>{metric.label}</dt>
                  <dd>
                    <span>{formatMetric(metric, reference)}</span>
                    <span aria-hidden="true">→</span>
                    <strong>{formatMetric(metric, current)}</strong>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}
        <div className="ik-log-tools">
          <div role="group" aria-label="实验历史">
            <button type="button" aria-label="上条记录" disabled={!cursor} onClick={() => seek(cursor - 1)}>
              <ToolMark name="previous" />
            </button>
            <span className="ik-log-index">
              {cursor + 1} / {frames.length}
            </span>
            <button
              type="button"
              aria-label="下条记录"
              disabled={cursor + 1 >= frames.length}
              onClick={() => seek(cursor + 1)}
            >
              <ToolMark name="next" />
            </button>
            <button type="button" disabled={frames.length < 2} onClick={session.toggleReplay}>
              <ToolMark name={session.playing ? "stop" : "play"} />
              {session.playing ? "停止" : "回放"}
            </button>
            <button
              type="button"
              data-confirm={confirmReset}
              title="再次点击将恢复初始参数并清空记录和快照"
              onBlur={() => setConfirmReset(false)}
              onKeyDown={(event) => {
                if (event.key === "Escape") setConfirmReset(false);
              }}
              onClick={() => {
                if (confirmReset) session.reset();
                setConfirmReset(!confirmReset);
              }}
            >
              {confirmReset ? "确认清空" : "清空实验"}
            </button>
          </div>
          <div role="group" aria-label="对照与分享" className="ik-log-compare">
            <button type="button" onClick={() => pin(current)}>
              <ToolMark name="pin" />
              {reference ? "更新 A" : "固定为 A"}
            </button>
            <button type="button" onClick={copy} aria-live="polite">
              <ToolMark name={copied ? "check" : "share"} />
              {copied ? "已复制" : "分享实验"}
            </button>
            <button type="button" onClick={() => exportBook(session, metrics)}>
              <ToolMark name="download" />
              导出 JSON
            </button>
          </div>
        </div>
        {manual && (
          <label className="ik-share-manual">
            请复制链接
            <input readOnly value={manual} onFocus={(e) => e.currentTarget.select()} />
          </label>
        )}
        <div role="status" className="ik-log-note">
          {[notice, storage === "memory" ? "本地保存不可用，记录仅在本页保留。" : ""].filter(Boolean).join(" · ")}
        </div>
      </section>
    </div>
  );
}
