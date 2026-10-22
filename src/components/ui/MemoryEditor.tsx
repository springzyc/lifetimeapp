"use client";
import { trackEvent } from "@/lib/productEvents";
import { useState } from "react";
import type { EraNode } from "@/types/node";
import { findCity } from "@/lib/geo/cities";
import { SOURCE_LABELS, memorySource } from "@/lib/memories";
export function MemoryEditor({
  node,
  locale,
  onSave,
  onCancel,
}: {
  node: EraNode;
  locale: string;
  onSave: (node: EraNode) => void;
  onCancel: (draft: EraNode) => void;
}) {
  const [draft, setDraft] = useState(node);
  const [error, setError] = useState("");
  const en = locale === "en";
  const update = (value: Partial<EraNode>) =>
    setDraft((s) => ({ ...s, ...value }));
  function save(event: React.FormEvent) {
    event.preventDefault();
    if (!(en ? draft.titleEn : draft.title).trim()) {
      setError(en ? "Add a title." : "请填写标题。");
      return;
    }
    if (
      !Number.isInteger(draft.year) ||
      draft.year < 1800 ||
      draft.year > 2200
    ) {
      setError(en ? "Enter a valid year." : "请填写有效年份。");
      return;
    }
    if (
      draft.date &&
      (!Number.isFinite(new Date(draft.date + "T12:00:00Z").getTime()) ||
        new Date(draft.date + "T12:00:00Z").toISOString().slice(0, 10) !==
          draft.date)
    ) {
      setError(en ? "Check the date." : "请检查日期。");
      return;
    }
    trackEvent("memory_saved");
    onSave({
      ...draft,
      isDraft: false,
      source: memorySource(draft),
      isPersonal: ["user", "confirmed"].includes(memorySource(draft)),
      updatedAt: new Date().toISOString(),
    });
  }
  return (
    <form onSubmit={save} className="memory-form">
      <label>
        {en ? "Title" : "标题"}
        <input
          value={en ? draft.titleEn : draft.title}
          maxLength={200}
          onChange={(e) =>
            update(
              en
                ? { titleEn: e.target.value, title: e.target.value }
                : { title: e.target.value, titleEn: e.target.value },
            )
          }
        />
      </label>
      <label>
        {en ? "Memory" : "这段记忆"}
        <textarea
          aria-label={en ? "Memory" : "这段记忆"}
          rows={5}
          maxLength={20000}
          value={en ? draft.descriptionEn : draft.description}
          onChange={(e) =>
            update(
              en
                ? { descriptionEn: e.target.value, description: e.target.value }
                : {
                    description: e.target.value,
                    descriptionEn: e.target.value,
                  },
            )
          }
        />
      </label>
      <div className="form-grid">
        <label>
          {en ? "Time precision" : "时间精度"}
          <select
            aria-label={en ? "Time precision" : "时间精度"}
            value={draft.timePrecision ?? "year"}
            onChange={(e) =>
              update({
                timePrecision: e.target.value as EraNode["timePrecision"],
                date: undefined,
              })
            }
          >
            <option value="unknown">{en ? "Not sure yet" : "暂不确定"}</option>
            <option value="year">{en ? "Year" : "记得年份"}</option>
            <option value="day">{en ? "Exact date" : "记得日期"}</option>
          </select>
        </label>
        {draft.timePrecision === "day" ? (
          <label>
            {en ? "Date" : "日期"}
            <input
              type="date"
              required
              value={draft.date ?? ""}
              onChange={(e) =>
                update({
                  date: e.target.value,
                  year: Number(e.target.value.slice(0, 4)),
                })
              }
            />
          </label>
        ) : (
          <label>
            {en ? "Year" : "年份"}
            <input
              type="number"
              disabled={draft.timePrecision === "unknown"}
              min={1800}
              max={2200}
              value={draft.year}
              onChange={(e) => update({ year: Number(e.target.value) })}
            />
          </label>
        )}
      </div>
      <label>
        {en ? "City (optional)" : "城市（可稍后补充）"}
        <input
          value={en ? draft.cityEn : draft.city}
          maxLength={200}
          onChange={(e) => {
            const city = findCity(e.target.value);
            update({
              city: e.target.value,
              cityEn: city?.nameEn ?? e.target.value,
              lat: city?.lat ?? 0,
              lng: city?.lng ?? 0,
            });
          }}
        />
      </label>
      <label>
        {en ? "People, separated by commas" : "人物，用逗号分隔"}
        <input
          value={(draft.people ?? []).join("，")}
          maxLength={1000}
          onChange={(e) =>
            update({
              people: e.target.value
                .split(/[,，]/)
                .map((s) => s.trim())
                .filter(Boolean)
                .slice(0, 50),
            })
          }
        />
      </label>
      <div className="form-grid">
        <label>
          {en ? "Source" : "内容来源"}
          <select
            aria-label={en ? "Source" : "内容来源"}
            value={memorySource(draft)}
            onChange={(e) =>
              update({ source: e.target.value as EraNode["source"] })
            }
          >
            {Object.entries(SOURCE_LABELS).map(([key, labels]) => (
              <option key={key} value={key}>
                {labels[en ? 1 : 0]}
              </option>
            ))}
          </select>
        </label>
        <label>
          {en ? "Feeling" : "当时的感受"}
          <select
            aria-label={en ? "Feeling" : "当时的感受"}
            value={draft.emotionalTone}
            onChange={(e) =>
              update({
                emotionalTone: e.target.value as EraNode["emotionalTone"],
              })
            }
          >
            <option value="neutral">{en ? "Ordinary" : "平淡"}</option>
            <option value="warm">{en ? "Warm" : "温暖"}</option>
            <option value="cool">{en ? "Quiet" : "平静"}</option>
            <option value="exciting">{en ? "Excited" : "激动"}</option>
          </select>
        </label>
      </div>
      <label>
        {en ? "Importance" : "对我的重要程度"} · {draft.importance}
        <input
          type="range"
          min="1"
          max="10"
          value={draft.importance}
          onChange={(e) => update({ importance: Number(e.target.value) })}
        />
      </label>
      {draft.rawText && (
        <details>
          <summary>{en ? "Original words" : "查看／修改原文"}</summary>
          <label className="mt-3">
            {en ? "Original" : "我的原文"}
            <textarea
              rows={4}
              maxLength={20000}
              value={draft.rawText}
              onChange={(e) => update({ rawText: e.target.value })}
            />
          </label>
        </details>
      )}
      {error && (
        <p role="alert" className="error-text">
          {error}
        </p>
      )}
      <div className="action-row">
        <button
          className="button-secondary"
          type="button"
          onClick={() => onCancel(draft)}
        >
          {node.isDraft
            ? en
              ? "Keep draft"
              : "稍后整理"
            : en
              ? "Cancel editing"
              : "取消编辑"}
        </button>
        <button className="button-primary" type="submit">
          {en ? "Confirm & save" : "确认并保存"}
        </button>
      </div>
    </form>
  );
}
