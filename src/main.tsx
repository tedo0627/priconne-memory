import { iconUrl } from "./icon";
import { Fragment, useMemo, useState, useReducer, useEffect } from "react";
import { tableOptions } from "./table";
import { createRoot } from "react-dom/client";
import { useTable } from "@tanstack/react-table";
import {
  chars,
  editMany,
  maximum,
  fields,
  get,
  labels,
  methods,
  options,
  rows,
  type Field,
  type Side,
  type Value,
  type Patch,
  type Row,
} from "./model";
import {
  cols,
  sorts,
  initial,
  parse,
  key,
  compare,
  filterRows,
  sizes,
  flags,
  checks,
  sourceKeys,
  categories,
  type State,
} from "./store";
import "./style.css";
const dash = "−";
function title(k: Field, v: Value) {
  if (v === null) return "未設定";
  if (v === "max") return "最大";
  if (v === "initial") return "初期★";
  if (v === "ring") return "リング";
  if (v === "piece") return "メモピ";
  if (k === "owned") return v ? "所持" : "未所持";
  if (k === "equipment1LevelCap") return v ? "上限" + v : "未作成";
  if (k === "rarity" || k === "equipment2Rank")
    return v === -1 ? "未作成" : "★" + v;
  return v ? "済" : "未";
}
function Picker({
  k,
  v,
  list,
  set,
  min = 0,
  bulk = false,
}: {
  k: Field;
  v: Value | undefined;
  list: Value[];
  set: (v: Value | undefined) => void;
  min?: number;
  bulk?: boolean;
}) {
  const isMax = v === list.at(-1) || (k === "limitBreak" && v === "ring");
  const next = isMax ? list[0] : list.at(-1);
  return (
    <select
      data-max={bulk ? undefined : isMax}
      title={
        bulk
          ? undefined
          : k === "owned" && isMax
            ? "ミドルクリックで未所持に戻し、現在の育成状況をリセット"
            : `ミドルクリックで${isMax ? title(k, list[0]) : "最大"}に設定`
      }
      onMouseDown={(e) => {
        if (bulk || e.button !== 1) return;
        e.preventDefault();
        set(next);
      }}
      aria-label={labels[k]}
      value={JSON.stringify(v) ?? ""}
      onChange={(e) =>
        set(e.target.value ? JSON.parse(e.target.value) : undefined)
      }
    >
      {bulk && <option value="">変更なし</option>}
      {list.map((x) => (
        <option
          disabled={typeof x === "number" && x < min}
          key={String(x)}
          value={JSON.stringify(x)}
        >
          {k === "unlock" && x ? "解放する" : title(k, x)}
        </option>
      ))}
    </select>
  );
}
function Stock({
  value,
  onChange,
}: {
  value: number;
  onChange: (x: number) => void;
}) {
  const [draft, set] = useState<string>();
  const valid = (s: string) => /^\d+$/.test(s) && Number.isSafeInteger(+s);
  const bad = !!draft && !valid(draft);
  return (
    <>
      <input
        aria-label="所持数"
        inputMode="numeric"
        value={draft ?? value}
        aria-invalid={bad}
        onBlur={() => set(undefined)}
        onChange={(e) => {
          const s = e.target.value;
          set(s);
          if (valid(s)) onChange(+s);
        }}
      />
      {bad && <small role="alert">0以上の整数</small>}
    </>
  );
}
function balance(n: number | null) {
  return n === null ? (
    dash
  ) : (
    <strong className={n > 0 ? "red" : n < 0 ? "green" : ""}>
      {n < 0 ? "+" + -n : n}
    </strong>
  );
}
function CharacterName({ name }: { name: string }) {
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(""), 1800);
    return () => window.clearTimeout(timer);
  }, [message]);

  async function copyName() {
    setMessage("");
    try {
      await navigator.clipboard.writeText(name);
      setMessage("コピーしました");
    } catch {
      setMessage("コピーできませんでした");
    }
  }

  return (
    <span className="character-name">
      <button type="button" title="クリックでコピー" onClick={copyName}>
        {name}
      </button>
      <span role="status">{message}</span>
    </span>
  );
}

function Icon({ src }: { src: string }) {
  const [failed, set] = useState(false);
  return !failed ? (
    <img
      alt=""
      src={src}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => set(true)}
    />
  ) : (
    <span className="dummy">◇</span>
  );
}
function toggle<T>(list: T[], x: T) {
  return list.includes(x) ? list.filter((y) => y !== x) : [...list, x];
}
let blocked = false;
function load() {
  try {
    const raw = localStorage.getItem(key);
    if (raw !== null) return parse(raw);
  } catch {
    blocked = true;
  }
  return initial(
    matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
  );
}
type ListSettings = Pick<State["settings"], "myLists" | "activeList">;

function ListOptions({ lists }: { lists: ListSettings["myLists"] }) {
  return lists.map(({ name, members }) => (
    <option key={name} value={name}>
      {name}（{members.length}人）
    </option>
  ));
}

function ListManager({
  myLists,
  activeList,
  selected,
  save,
}: ListSettings & {
  selected: string[];
  save: (next: ListSettings) => void;
}) {
  const [target, setTarget] = useState(activeList);
  const list = myLists.find((item) => item.name === target) ?? myLists[0];
  const members = new Set(list?.members);
  const added = selected.filter((id) => !members.has(id));
  const removed = selected.length - added.length;

  function nameList(rename: boolean) {
    const name = prompt("マイリスト名", rename ? list.name : "")?.trim();
    if (!name || (rename && name === list.name)) return;
    if (myLists.some((item) => item.name === name))
      return alert("同じ名前のマイリストがあります。");
    setTarget(name);
    save({
      myLists: rename
        ? myLists.map((item) => (item === list ? { ...item, name } : item))
        : [...myLists, { name, members: selected }],
      activeList: rename && activeList === list.name ? name : activeList,
    });
  }
  function update(add: boolean) {
    const next = add
      ? [...list.members, ...added]
      : list.members.filter((id) => !selected.includes(id));
    save({
      myLists: myLists.map((item) =>
        item === list ? { ...item, members: next } : item,
      ),
      activeList,
    });
  }
  function remove() {
    if (
      !confirm(`「${list.name}」を削除しますか？育成状況や所持数は残ります。`)
    )
      return;
    setTarget("");
    save({
      myLists: myLists.filter((item) => item !== list),
      activeList: activeList === list.name ? "" : activeList,
    });
  }
  return (
    <>
      <div>
        <button onClick={() => nameList(false)}>
          {selected.length
            ? `選択中の${selected.length}人で新規作成`
            : "新規作成"}
        </button>
        <small>
          表のチェックで対象を選択します。非表示の選択分も含みます。
        </small>
      </div>
      {list && (
        <div>
          <label>
            編集先{" "}
            <select
              value={list.name}
              onChange={(e) => setTarget(e.target.value)}
            >
              <ListOptions lists={myLists} />
            </select>
          </label>
          <button disabled={!added.length} onClick={() => update(true)}>
            {added.length}人を追加
          </button>
          <button disabled={!removed} onClick={() => update(false)}>
            {removed}人をリストから外す
          </button>
          <button onClick={() => nameList(true)}>名前変更</button>
          <button className="delete-list" onClick={remove}>
            リスト削除
          </button>
        </div>
      )}
    </>
  );
}

function App() {
  const [state, dispatch] = useReducer(
    (_: State, next: State) => next,
    undefined,
    load,
  );
  const { characters, settings: s } = state;
  const [error, warn] = useState(
    blocked
      ? "保存データを読み込めないため自動保存を停止中です。バックアップを読み込んでください。"
      : "",
  );
  const [selected, select] = useState<string[]>([]),
    [expanded, expand] = useState<string[]>([]);
  const [panel, show] = useState(""),
    [page, go] = useState(0);
  const [scope, choose] = useState("選択分"),
    [side, mode] = useState<Side>("current"),
    [patch, plan] = useState<Patch>({});
  useEffect(() => {
    if (!blocked)
      try {
        localStorage.setItem(key, JSON.stringify(state));
        warn("");
      } catch {
        warn("保存できません。JSONを書き出してください。");
      }
  }, [state]);
  function settings(p: Partial<typeof s>) {
    dispatch({ ...state, settings: { ...s, ...p } });
    go(0);
  }
  function filter(k: string, v: string[]) {
    settings({ filters: { ...s.filters, [k]: v } });
  }
  const all = useMemo(() => rows(characters), [characters]);
  const [lockedRows, setLockedRows] = useState<Row[] | null>(null);
  const filtered = useMemo(
    () => filterRows(all, s, lockedRows),
    [all, s, lockedRows],
  );
  const size = s.pageSize || Math.max(1, all.length),
    last = Math.max(0, Math.ceil(filtered.length / size) - 1),
    index = Math.min(last, page);
  const visible = useMemo(
    () => Object.keys(cols).filter((k) => !s.hiddenColumns.includes(k)),
    [s.hiddenColumns],
  );
  const optionsForPage = useMemo(
    () =>
      tableOptions(filtered.slice(index * size, (index + 1) * size), visible),
    [filtered, index, size, visible],
  );
  const table = useTable(optionsForPage);
  const ids = filtered.map((r) => r.c.id);
  const checked = !!ids.length && ids.every((id) => selected.includes(id));
  function apply(list: string[], which: Side, changes: Patch) {
    if (
      list.length === 1 &&
      changes.owned === false &&
      !confirm("未所持に戻すと現在の育成段階が初期化されます。続行しますか？")
    )
      return;
    dispatch({
      ...state,
      characters: editMany(characters, list, which, changes),
    });
  }
  function bulk(max: boolean) {
    const list =
      scope === "全キャラ"
        ? chars.map((c) => c.id)
        : scope === "選択分"
          ? selected
          : ids;
    const changes: Patch = max ? maximum(side) : patch;
    const summary = fields
      .filter((k) => changes[k] !== undefined)
      .map(
        (k) =>
          labels[k] +
          " " +
          (k === "unlock" && changes[k] ? "解放する" : title(k, changes[k]!)),
      );
    if (!list.length || !summary.length)
      return alert("対象と変更項目を選択してください");
    if (
      confirm(
        list.length +
          "人の" +
          (side === "current" ? "現在" : "目標") +
          "を変更しますか？\n" +
          (max ? "最大育成" : summary.join("、")) +
          "\n未実装・範囲外は除外。未所持に戻すと現在の育成段階は初期化されます。",
      )
    ) {
      apply(list, side, changes);
      show("");
      plan({});
    }
  }
  function download() {
    const exportedAt = new Date().toISOString(),
      a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify({ ...state, exportedAt }, null, 2)], {
        type: "application/json",
      }),
    );
    a.download = "priconne-memory-" + exportedAt.slice(0, 10) + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  async function restore(file: File) {
    try {
      const raw = await file.text(),
        next = parse(raw, true),
        data = JSON.parse(raw);
      if (
        !confirm(
          data.exportedAt +
            " 保存・" +
            Object.keys(data.characters).length +
            "件で置き換えますか？",
        )
      )
        return;
      localStorage.setItem(key, JSON.stringify(next));
      blocked = false;
      dispatch(next);
      setLockedRows(null);
      select([]);
      expand([]);
      go(0);
      show("");
    } catch {
      alert("読み込みまたは保存に失敗しました。既存データを維持します。");
    }
  }
  function picker(r: Row, k: Field, which: Side) {
    const list = options(r.c, k, which);
    if (!list.length) return dash;
    if (which === "target") list.unshift(null);
    return (
      <Picker
        k={k}
        list={list}
        v={get(r.e, which, k)}
        min={which === "target" ? Number(get(r.e, "current", k)) : -1}
        set={(v) => apply([r.c.id], which, { [k]: v })}
      />
    );
  }
  function cell(r: Row, k: string) {
    const { c, e } = r;
    switch (k) {
      case "memorySources":
      case "pureMemorySources":
        return (
          methods
            .filter((m) => c[k].includes(m.id))
            .map((m) => m.name)
            .join("・") || dash
        );
      case "memoryPiece":
      case "pureMemoryPiece":
        return k === "pureMemoryPiece" && !c.hasPurePiece ? (
          <input disabled value={dash} />
        ) : (
          <Stock
            value={e.inventory[k]}
            onChange={(v) =>
              dispatch({
                ...state,
                characters: {
                  ...characters,
                  [c.id]: { ...e, inventory: { ...e.inventory, [k]: v } },
                },
              })
            }
          />
        );
      case "memory":
      case "pure":
        return r[k] ?? dash;
      case "gap":
      case "groupGap":
        return balance(r[k]);
      default:
        return picker(r, k as Field, "current");
    }
  }
  const f = s.filters;
  return (
    <main data-theme={s.theme}>
      <header>
        <h1>
          <i>◆</i> メモリーピース管理
        </h1>
        <button
          onClick={() =>
            settings({ theme: s.theme === "light" ? "dark" : "light" })
          }
        >
          {s.theme === "light" ? "☾ ダーク" : "☀ ライト"}
        </button>
      </header>
      <p>
        プリコネR 日本版 ・ 2026年12月26日更新 ／
        行を展開して目標を設定できます。エクストラの解放費は計算対象外です。
      </p>
      {error && <p role="alert">{error}</p>}
      <nav>
        <input
          type="search"
          placeholder="キャラ名を検索"
          value={s.search}
          onChange={(e) => settings({ search: e.target.value })}
        />
        <label>
          マイリスト{" "}
          <select
            value={s.activeList}
            onChange={(e) => settings({ activeList: e.target.value })}
          >
            <option value="">全キャラ</option>
            <ListOptions lists={s.myLists} />
          </select>
        </label>
        {[
          "リスト管理",
          "フィルター",
          "一括設定",
          "表示列",
          "取得方法の優先順位",
          "バックアップ",
        ].map((k) => (
          <button
            key={k}
            aria-pressed={panel === k}
            onClick={() => show(panel === k ? "" : k)}
          >
            {k}
            {k === "フィルター" && Object.values(f).some((v) => v.length)
              ? " ●"
              : ""}
          </button>
        ))}
      </nav>

      {panel && (
        <section>
          {panel === "リスト管理" && (
            <ListManager
              key={s.activeList}
              myLists={s.myLists}
              activeList={s.activeList}
              selected={selected}
              save={settings}
            />
          )}
          {panel === "フィルター" && (
            <>
              {sourceKeys.map((k) => (
                <div key={k}>
                  <b>{cols[k]}</b>
                  {methods.map((m) => (
                    <label key={m.id}>
                      <input
                        type="checkbox"
                        checked={!!f[k]?.includes(m.id)}
                        onChange={() => filter(k, toggle(f[k] ?? [], m.id))}
                      />
                      {m.name}
                    </label>
                  ))}
                </div>
              ))}
              <div>
                {["区分", ...Object.keys(checks)].map((k) => (
                  <label key={k}>
                    {k}{" "}
                    <select
                      value={f[k]?.[0] ?? ""}
                      onChange={(e) =>
                        filter(k, e.target.value ? [e.target.value] : [])
                      }
                    >
                      <option value="">すべて</option>
                      {Object.entries(
                        k === "区分"
                          ? categories
                          : k === "所持"
                            ? { yes: "所持", no: "未所持" }
                            : { yes: "実装済み", no: "未実装" },
                      ).map(([v, n]) => (
                        <option key={v} value={v}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              <div>
                {Object.keys(flags).map((k) => (
                  <label key={k}>
                    <input
                      type="checkbox"
                      checked={!!f[k]?.length}
                      onChange={() => filter(k, f[k]?.length ? [] : ["yes"])}
                    />
                    {k}
                  </label>
                ))}
              </div>
            </>
          )}
          {panel === "表示列" && (
            <div>
              {Object.entries(cols).map(([k, n]) => (
                <label key={k}>
                  <input
                    type="checkbox"
                    checked={visible.includes(k)}
                    onChange={() =>
                      settings({ hiddenColumns: toggle(s.hiddenColumns, k) })
                    }
                  />
                  {sorts[k] ?? n}
                </label>
              ))}
            </div>
          )}
          {panel === "取得方法の優先順位" &&
            s.sourceOrder.map((id, i) => (
              <div key={id}>
                {i + 1}. {methods.find((m) => m.id === id)?.name}
                {[-1, 1].map((d) => (
                  <button
                    key={d}
                    disabled={!s.sourceOrder[i + d]}
                    onClick={() => {
                      const a = s.sourceOrder.slice();
                      a.splice(i, 1);
                      a.splice(i + d, 0, id);
                      settings({ sourceOrder: a });
                    }}
                  >
                    {d === 1 ? "↓" : "↑"}
                  </button>
                ))}
              </div>
            ))}
          {panel === "バックアップ" && (
            <div>
              <button onClick={download}>JSONを書き出す</button>
              <label>
                JSONを読み込む{" "}
                <input
                  type="file"
                  accept=".json"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void restore(file);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
          )}
          {panel === "一括設定" && (
            <>
              <div>
                <select value={scope} onChange={(e) => choose(e.target.value)}>
                  {["選択分", "フィルター該当全件", "全キャラ"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
                <select
                  value={side}
                  onChange={(e) => {
                    mode(e.target.value as Side);
                    plan({});
                  }}
                >
                  <option value="current">現在</option>
                  <option value="target">目標</option>
                </select>
                <button onClick={() => bulk(true)}>最大育成</button>
              </div>
              <div>
                {fields.map((k) => {
                  const list = [
                    ...new Set(chars.flatMap((c) => options(c, k, side))),
                  ];
                  if (!list.length) return null;
                  if (side === "target") list.unshift(null);
                  if (k === "rarity") list.push("initial");
                  if (
                    ["rarity", "equipment1LevelCap", "equipment2Rank"].includes(
                      k,
                    )
                  )
                    list.push("max");
                  return (
                    <label key={k}>
                      {labels[k]}{" "}
                      <Picker
                        bulk
                        k={k}
                        v={patch[k]}
                        list={list}
                        set={(v) => plan({ ...patch, [k]: v })}
                      />
                    </label>
                  );
                })}
                <button onClick={() => bulk(false)}>変更を確認</button>
              </div>
            </>
          )}
        </section>
      )}
      <nav>
        {selected.length}人選択{" "}
        <button disabled={!selected.length} onClick={() => select([])}>
          選択解除
        </button>
        <span style={{ flex: 1 }} />
        並び順{" "}
        <select
          disabled={lockedRows !== null}
          value={s.sort.key}
          onChange={(e) =>
            settings({ sort: { ...s.sort, key: e.target.value } })
          }
        >
          {Object.entries(sorts).map(([k, n]) => (
            <option key={k} value={k}>
              {n}
            </option>
          ))}
        </select>
        <button
          disabled={lockedRows !== null}
          onClick={() =>
            settings({
              sort: {
                ...s.sort,
                direction: s.sort.direction === "asc" ? "desc" : "asc",
              },
            })
          }
        >
          {s.sort.direction === "asc" ? "↑ 昇順" : "↓ 降順"}
        </button>
        <label>
          <input
            type="checkbox"
            checked={lockedRows !== null}
            onChange={(e) =>
              setLockedRows(e.target.checked ? [...all].sort(compare(s)) : null)
            }
          />
          並び順と絞り込み結果を固定
        </label>
      </nav>
      <article>
        <table>
          <thead>
            <tr>
              <th className="selection">
                <label>
                  <input
                    type="checkbox"
                    aria-label="該当全件を選択"
                    checked={checked}
                    onChange={() =>
                      select(
                        checked
                          ? selected.filter((x) => !ids.includes(x))
                          : [...new Set([...selected, ...ids])],
                      )
                    }
                  />
                </label>
              </th>
              <th></th>
              <th className="pin">キャラ</th>
              {visible.map((k) => (
                <th key={k}>{cols[k]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => {
              const r = row.original,
                { c } = r,
                id = c.id,
                open = expanded.includes(id);
              return (
                <Fragment key={id}>
                  <tr>
                    <td className="selection">
                      <label>
                        <input
                          type="checkbox"
                          checked={selected.includes(id)}
                          aria-label={c.name}
                          onChange={() => select(toggle(selected, id))}
                        />
                      </label>
                    </td>
                    <td>
                      <button
                        aria-expanded={open}
                        aria-label="目標編集"
                        onClick={() => expand(toggle(expanded, id))}
                      >
                        {open ? "▾" : "▸"}
                      </button>
                    </td>
                    <td className="pin" data-owned={r.e.current.owned}>
                      <div>
                        <Icon
                          key={r.e.current.rarity}
                          src={iconUrl(c.id, r.e.current.rarity, c.icon)}
                        />
                        <span>
                          <CharacterName name={c.name} />
                          <small>
                            {categories[c.category]}
                            <span className="ownership">
                              {r.e.current.owned ? "所持" : "未所持"}
                            </span>
                          </small>
                        </span>
                      </div>
                    </td>
                    {row.getAllCells().map((x) => (
                      <td key={x.id}>{cell(r, x.column.id)}</td>
                    ))}
                  </tr>
                  {open && (
                    <tr>
                      <td colSpan={visible.length + 3}>
                        <section className="details">
                          <b>用途</b>
                          <b>現在</b>
                          <b>目標</b>
                          <b>残りメモピ</b>
                          <b>残りピュア</b>
                          {fields
                            .filter((k) => k !== "unlock")
                            .map((k) => {
                              const t = k === "owned" ? "unlock" : k;
                              return (
                                <Fragment key={k}>
                                  <span>
                                    {k === "owned" ? "所持 / 解放" : labels[k]}
                                  </span>
                                  {<span>{picker(r, k, "current")}</span>}
                                  <span>{picker(r, t, "target")}</span>
                                  <span>{r.detail[t] ?? dash}</span>
                                  <span>
                                    {k === "rarity" && r.six
                                      ? r.A
                                      : k === "equipment2Rank" && r.second
                                        ? r.B
                                        : dash}
                                  </span>
                                </Fragment>
                              );
                            })}
                          <b>個別合計</b>
                          <span />
                          <span />
                          <b>{r.memory ?? dash}</b>
                          <b>{r.pure ?? dash}</b>
                        </section>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
        {!filtered.length && <p>該当するキャラはいません。</p>}
      </article>
      <footer>
        <button disabled={!index} onClick={() => go(index - 1)}>
          前へ
        </button>
        {index + 1} / {last + 1}
        <button disabled={index >= last} onClick={() => go(index + 1)}>
          次へ
        </button>
        表示件数
        <select
          value={s.pageSize}
          onChange={(e) => settings({ pageSize: +e.target.value })}
        >
          {sizes.map((n) => (
            <option key={n} value={n}>
              {n || "全件"}
            </option>
          ))}
        </select>
        <small className="icon-rights">
          本サイトに掲載しているキャラクターアイコンの著作権その他の権利は、各権利者に帰属します。
        </small>
      </footer>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
