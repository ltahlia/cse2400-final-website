import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import Audience from "./Audience.jsx";
import Welcome from "./Welcome.jsx";
import {
  demo,
  defaultDancerColor,
  dancerNumberColor,
  positionsAt,
  interpolate,
  transitionBeats,
  shapePoints,
  validProject,
  advanceSequence,
  audioHasEnded,
} from "./model.js";
import "./style.css";
const copy = (x) => structuredClone(x);
function loadLegacy() {
  try {
    const p = JSON.parse(localStorage.getItem("formation-v1"));
    if (validProject(p)) return p;
  } catch {}
  return copy(demo);
}
function loadProjects() {
  try {
    const saved = JSON.parse(localStorage.getItem("formation-projects-v2"));
    if (
      saved &&
      Array.isArray(saved.items) &&
      saved.items.every(
        (item) => typeof item.id === "string" && validProject(item.project),
      ) &&
      (!saved.items.length ||
        saved.items.some((item) => item.id === saved.active))
    )
      return saved;
  } catch {}
  return { active: "first", items: [{ id: "first", project: loadLegacy() }] };
}
function Stage({
  project,
  points,
  onMove,
  selected = -1,
  onSelect,
  ghost,
  pathStart,
  dimOthers = false,
}) {
  const svg = useRef(null),
    drag = useRef(null);
  const w = 720,
    h = 400;
  function move(e) {
    if (drag.current === null || !onMove) return;
    const p = svg.current.createSVGPoint();
    p.x = e.clientX;
    p.y = e.clientY;
    const q = p.matrixTransform(svg.current.getScreenCTM().inverse());
    onMove(drag.current, [
      Math.max(0.025, Math.min(0.975, q.x / w)),
      Math.max(0.025, Math.min(0.975, q.y / h)),
    ]);
  }
  return (
    <svg
      ref={svg}
      className="stage"
      viewBox={`0 0 ${w} ${h + 28}`}
      onPointerMove={move}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      aria-label="Overhead stage, audience at bottom"
    >
      <rect width={w} height={h} fill="#222729" />
      <g stroke="#394143" strokeWidth="1" pointerEvents="none">
        {Array.from({ length: 15 }, (_, i) => i)
          .filter((i) => i !== 7)
          .map((i) => (
            <line
              key={`v${i}`}
              x1={(i * w) / 14}
              x2={(i * w) / 14}
              y1={0}
              y2={h}
            />
          ))}
        {Array.from({ length: 9 }, (_, i) => (
          <line key={`h${i}`} x1={0} x2={w} y1={(i * h) / 8} y2={(i * h) / 8} />
        ))}
      </g>
      <path d={`M${w / 2} 0V${h}`} stroke="#728083" strokeDasharray="5 6" />
      {ghost && pathStart && (
        <path
          className="dancer-route"
          d={`M${pathStart[0] * w} ${pathStart[1] * h} L${ghost[0] * w} ${ghost[1] * h}`}
          stroke="#62d9d3"
          strokeWidth="4"
          strokeDasharray="7 6"
          strokeLinecap="round"
          pointerEvents="none"
        />
      )}
      {points.map(([x, y], i) => (
        <g
          key={project.dancers[i].id}
          role="button"
          tabIndex="0"
          aria-label={project.dancers[i].name}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onSelect?.(i);
            }
            if (
              onMove &&
              ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(
                e.key,
              )
            ) {
              e.preventDefault();
              onMove(i, [
                Math.max(
                  0,
                  Math.min(
                    1,
                    x + ({ ArrowLeft: -0.02, ArrowRight: 0.02 }[e.key] || 0),
                  ),
                ),
                Math.max(
                  0,
                  Math.min(
                    1,
                    y + ({ ArrowUp: -0.02, ArrowDown: 0.02 }[e.key] || 0),
                  ),
                ),
              ]);
            }
          }}
          onPointerDown={(e) => {
            onSelect?.(i);
            if (onMove) {
              drag.current = i;
              e.currentTarget.setPointerCapture(e.pointerId);
            }
          }}
          style={{ cursor: onMove ? "grab" : "pointer" }}
        >
          <circle
            cx={x * w}
            cy={y * h}
            r="16"
            fill={
              dimOthers && selected >= 0 && selected !== i
                ? "#777777"
                : project.dancers[i].color
            }
            stroke={selected === i ? "#fff" : "#222729"}
            strokeWidth="2"
          />
          <text
            x={x * w}
            y={y * h + 4}
            textAnchor="middle"
            fontSize="13"
            fontWeight="700"
            fill={dancerNumberColor(
              dimOthers && selected >= 0 && selected !== i
                ? "#777777"
                : project.dancers[i].color,
            )}
            pointerEvents="none"
          >
            {i + 1}
          </text>
          <text
            x={Math.max(48, Math.min(w - 48, x * w))}
            y={y * h > h - 35 ? y * h - 23 : y * h + 30}
            textAnchor="middle"
            fontSize="12"
            fill="#f5f5f5"
            stroke="#222729"
            strokeWidth="3"
            paintOrder="stroke"
            pointerEvents="none"
          >
            {project.dancers[i].name.length > 16
              ? project.dancers[i].name.slice(0, 15) + "…"
              : project.dancers[i].name}
          </text>
        </g>
      ))}
      {ghost && pathStart && (
        <circle
          className="path-destination"
          cx={ghost[0] * w}
          cy={ghost[1] * h}
          r="22"
          fill="none"
          stroke="#62d9d3"
          strokeWidth="3"
          strokeDasharray="4 3"
          pointerEvents="none"
        />
      )}
      <text
        x={w / 2}
        y={h + 21}
        textAnchor="middle"
        fill="#bcbcbc"
        fontSize="11"
        letterSpacing="5"
      >
        AUDIENCE
      </text>
    </svg>
  );
}
function Music({ onAudio, onClear, onTrack, track }) {
  const [term, setTerm] = useState(""),
    [query, setQuery] = useState(""),
    [genre, setGenre] = useState(""),
    [results, setResults] = useState([]),
    [status, setStatus] = useState(""),
    [refresh, setRefresh] = useState(0);
  const resultsList = useRef(null);
  useEffect(() => {
    const list = resultsList.current;
    if (!list) return;
    function wheel(e) {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || !e.cancelable)
        return;
      const panel = list.closest(".inspector");
      if (!panel) return;
      const delta =
        e.deltaY *
        (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? list.clientHeight : 1);
      const remaining =
        delta > 0
          ? list.scrollHeight - list.clientHeight - list.scrollTop
          : list.scrollTop;
      if (Math.abs(delta) <= Math.max(0, remaining) + 0.5) return;
      const overflow = delta - Math.sign(delta) * Math.max(0, remaining);
      const panelRoom =
        overflow > 0
          ? panel.scrollHeight - panel.clientHeight - panel.scrollTop
          : panel.scrollTop;
      if (panelRoom <= 0.5) return;
      e.preventDefault();
      list.scrollTop += delta - overflow;
      panel.scrollTop += overflow;
    }
    list.addEventListener("wheel", wheel, { passive: false });
    return () => list.removeEventListener("wheel", wheel);
  }, [results]);
  useEffect(() => {
    const controller = new AbortController();
    setStatus("Loading tracks…");
    setResults([]);
    fetch("/api/music?" + new URLSearchParams({ q: query, genre }), {
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw Error(data.error || "Search failed.");
        if (!controller.signal.aborted) {
          setResults(data.tracks || []);
          setStatus(
            data.tracks?.length ? "" : "No matching tracks. Try another genre.",
          );
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setStatus(error.message + " You can still import audio.");
      });
    return () => controller.abort();
  }, [query, genre, refresh]);
  return (
    <section className="music">
      <h3>Music library</h3>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(term.trim());
          setRefresh((n) => n + 1);
        }}
      >
        <input
          aria-label="Search music"
          placeholder="Track or artist"
          maxLength={150}
          value={term}
          onChange={(e) => setTerm(e.target.value)}
        />
        <button>Search</button>
      </form>
      <div className="music-genres">
        {[
          ["", "All"],
          ["hiphop", "Hip-hop"],
          ["house", "House"],
          ["pop", "Pop"],
          ["electronic", "Electronic"],
        ].map(([value, label]) => (
          <button
            key={value}
            aria-pressed={genre === value}
            onClick={() => {
              setGenre(value);
              setTerm("");
              setQuery("");
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="sectionhead">
        <small>
          {query
            ? "Search results"
            : genre
              ? "Genre tracks"
              : "Suggested tracks"}
        </small>
        <button onClick={() => setRefresh((n) => n + 1)}>Refresh</button>
      </div>
      {status && <p role="status">{status}</p>}
      {results.length > 0 && (
        <div
          ref={resultsList}
          className="music-results"
          aria-label="Music tracks"
        >
          {results.map((r) => (
            <div className="music-result" key={r.id}>
              <button
                className="result"
                aria-pressed={track?.id === r.id}
                onClick={() => onTrack(r)}
              >
                {r.artwork && <img src={r.artwork} alt="" loading="lazy" />}
                <div>
                  <span>{r.title}</span>
                  <small>
                    {r.artist} · {Math.floor(r.duration / 60)}:
                    {String(r.duration % 60).padStart(2, "0")}
                  </small>
                </div>
              </button>
            </div>
          ))}
        </div>
      )}
      {track?.provider === "jamendo" && (
        <div className="music-credit">
          <p>
            {track.title} · {track.artist}
          </p>
          <p>
            <a href={track.url} target="_blank" rel="noreferrer">
              Track on Jamendo
            </a>{" "}
            ·{" "}
            <a href={track.license} target="_blank" rel="noreferrer">
              CC BY license
            </a>
          </p>
        </div>
      )}
      <p className="muted">
        Music by{" "}
        <a href="https://www.jamendo.com/" target="_blank" rel="noreferrer">
          Jamendo
        </a>
        .
      </p>
      <label className="upload">
        Import audio
        <input
          type="file"
          accept="audio/*"
          onChange={(e) => {
            onAudio(e.target.files[0]);
            e.target.value = "";
          }}
        />
      </label>
      <button onClick={onClear}>Remove audio</button>
    </section>
  );
}
function FormationTitle({ name, onRename, onStart }) {
  const [editing, setEditing] = useState(false),
    [draft, setDraft] = useState(name);
  function save(e) {
    e.preventDefault();
    const value = draft.trim();
    if (value) onRename(value);
    setEditing(false);
  }
  return (
    <div className="sectionhead formation-heading">
      {editing ? (
        <form
          className="formation-rename"
          onSubmit={save}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              setEditing(false);
            }
          }}
        >
          <input
            aria-label="Formation name"
            autoFocus
            maxLength={60}
            value={draft}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button type="submit" disabled={!draft.trim()}>
            Save
          </button>
          <button type="button" onClick={() => setEditing(false)}>
            Cancel
          </button>
        </form>
      ) : (
        <>
          <h2>{name}</h2>
          <button
            type="button"
            className="rename-formation"
            aria-label="Edit formation name"
            title="Edit formation name"
            onClick={() => {
              onStart();
              setDraft(name);
              setEditing(true);
            }}
          >
            <svg
              viewBox="0 0 24 24"
              width="15"
              height="15"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m15 5 4 4M4 20l4-1 12-12-4-4L4 15z" />
            </svg>
          </button>
        </>
      )}
    </div>
  );
}

function App() {
  const [library, setLibrary] = useState(loadProjects);
  const project =
    library.items.find((item) => item.id === library.active)?.project || demo;
  function setProject(fn) {
    setLibrary((old) => ({
      ...old,
      items: old.items.map((item) =>
        item.id === old.active
          ? {
              ...item,
              project: typeof fn === "function" ? fn(item.project) : fn,
            }
          : item,
      ),
    }));
  }
  const [mode, setMode] = useState("Studio"),
    [welcome, setWelcome] = useState(() => {
      try {
        return !localStorage.getItem("formation-guide-seen");
      } catch {
        return true;
      }
    }),
    [frame, setFrame] = useState(0),
    [selected, setSelected] = useState(0),
    [beat, setBeat] = useState(project.frames[0].beat),
    [playing, setPlaying] = useState(false),
    [speed, setSpeed] = useState(1),
    [notice, setNotice] = useState(""),
    [audioUrl, setAudioUrl] = useState(
      project.track?.provider === "jamendo" ? project.track.audioUrl : "",
    ),
    [audioDuration, setAudioDuration] = useState(0),
    [audioName, setAudioName] = useState(
      project.track?.provider === "jamendo" ? project.track.title : "",
    );
  const [preview, setPreview] = useState(null);
  const [offsetDraft, setOffsetDraft] = useState(null);
  const previewRaf = useRef(0);
  const projectNameInput = useRef(null);
  const [editingProjectName, setEditingProjectName] = useState(false);
  useEffect(() => {
    if (editingProjectName) {
      projectNameInput.current?.focus();
      projectNameInput.current?.select();
    }
  }, [editingProjectName]);
  const audio = useRef(null),
    last = useRef(0);
  const current = project.frames[frame] || project.frames[0],
    end = project.frames.at(-1).beat + (project.frames.at(-1).hold ?? 8);
  const offset = Number.isFinite(project.audioOffset)
    ? Math.max(0, project.audioOffset)
    : 0;
  function stopPreview() {
    cancelAnimationFrame(previewRaf.current);
    setPreview(null);
  }
  function edit(fn) {
    stopPreview();
    setPlaying(false);
    setProject(fn);
  }
  useEffect(() => () => cancelAnimationFrame(previewRaf.current), []);
  useEffect(() => {
    const track = project.track;
    if (!library.active || track?.provider !== "jamendo") return;
    const controller = new AbortController();
    fetch("/api/music?id=" + encodeURIComponent(track.id), {
      signal: controller.signal,
    })
      .then((r) => r.json())
      .then((data) => {
        if (!controller.signal.aborted && data.tracks?.[0]) {
          const fresh = data.tracks[0];
          setAudioUrl((url) => (url === track.audioUrl ? fresh.audioUrl : url));
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [library.active]);
  useEffect(() => {
    try {
      localStorage.setItem("formation-projects-v2", JSON.stringify(library));
    } catch {
      setNotice("Local saving unavailable on this device.");
    }
  }, [library]);
  useEffect(() => {
    if (!playing) return;
    let raf;
    last.current = performance.now();
    function tick(now) {
      const dt = Math.min(0.1, (now - last.current) / 1000);
      last.current = now;
      const a = audioUrl ? audio.current : null;
      const media = a
        ? { currentTime: a.currentTime, duration: a.duration, ended: a.ended }
        : null;
      setBeat((b) =>
        advanceSequence(b, dt, project.bpm, speed, end, offset, media),
      );
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, project.bpm, speed, end, audioUrl, offset]);
  useEffect(() => {
    if (playing) {
      setFrame(
        Math.max(
          0,
          project.frames.findLastIndex((f) => f.beat <= beat),
        ),
      );
      if (beat >= end) setPlaying(false);
    }
  }, [beat, end, playing, project.frames]);
  useEffect(() => {
    const a = audio.current;
    if (!a || !audioUrl) return;
    a.playbackRate = speed;
    if (playing) {
      const target = offset + (beat * 60) / project.bpm;
      if (Number.isFinite(a.duration) && target >= a.duration) {
        a.pause();
        try {
          a.currentTime = a.duration;
        } catch {}
        return;
      }
      try {
        a.currentTime = target;
      } catch {}
      let cancelled = false;
      a.play().catch(() => {
        if (!cancelled && !audioHasEnded(a)) {
          setPlaying(false);
          setNotice(
            "Audio could not play. Choose another track or import audio.",
          );
        }
      });
      return () => {
        cancelled = true;
      };
    } else a.pause();
  }, [playing, audioUrl, project.bpm, offset]);
  useEffect(
    () => () => {
      if (audioUrl.startsWith("blob:")) URL.revokeObjectURL(audioUrl);
    },
    [audioUrl],
  );
  useEffect(() => {
    if (audio.current) audio.current.playbackRate = speed;
  }, [speed, audioUrl]);
  useEffect(() => {
    setAudioDuration(0);
  }, [audioUrl]);
  function seek(b) {
    stopPreview();
    setBeat(b);
    if (audio.current && audioUrl) {
      try {
        audio.current.currentTime = offset + (b * 60) / project.bpm;
      } catch {}
    }
  }
  function choose(i) {
    const from = preview || positionsAt(project.frames, beat),
      to = project.frames[i].points;
    setPlaying(false);
    setFrame(i);
    seek(project.frames[i].beat);
    setPreview(from);
    const start = performance.now();
    function animate(now) {
      const t = Math.min(1, (now - start) / 600);
      setPreview(t === 1 ? null : interpolate(from, to, t * t * (3 - 2 * t)));
      if (t < 1) previewRaf.current = requestAnimationFrame(animate);
    }
    previewRaf.current = requestAnimationFrame(animate);
  }
  function resetView(p) {
    setEditingProjectName(false);
    setOffsetDraft(null);
    stopPreview();
    setPlaying(false);
    setMode("Studio");
    setFrame(0);
    setSelected(0);
    setBeat(p.frames[0].beat);
    setAudioUrl(p.track?.provider === "jamendo" ? p.track.audioUrl : "");
    setAudioName(p.track?.provider === "jamendo" ? p.track.title : "");
    if (audio.current) audio.current.pause();
  }
  function openProject(id) {
    const item = library.items.find((item) => item.id === id);
    if (!item || id === library.active) return;
    resetView(item.project);
    setLibrary((old) => ({ ...old, active: id }));
  }
  function newProject(sample = false) {
    const p = copy(demo);
    if (!sample) {
      p.name = "Untitled project";
      p.dancers = [];
      p.frames = [
        { ...p.frames[0], name: "Formation 1", notes: "", points: [], hold: 8 },
      ];
    }
    const id = crypto.randomUUID();
    resetView(p);
    setLibrary((old) => ({
      active: id,
      items: [...old.items, { id, project: p }],
    }));
  }
  function deleteProject() {
    if (
      !library.items.length ||
      !window.confirm("Delete this project? This cannot be undone.")
    )
      return;
    const items = library.items.filter((item) => item.id !== library.active);
    resetView(items[0]?.project || demo);
    setLibrary({ active: items[0]?.id || null, items });
  }
  function closeGuide() {
    setWelcome(false);
    try {
      localStorage.setItem("formation-guide-seen", "1");
    } catch {}
  }
  function updateFrame(fn) {
    edit((p) => ({
      ...p,
      frames: p.frames.map((f, i) => (i === frame ? fn(f) : f)),
    }));
  }
  function move(i, point) {
    updateFrame((f) => ({
      ...f,
      points: f.points.map((p, j) => (j === i ? point : p)),
    }));
  }
  function addDancer() {
    if (project.dancers.length >= 30) return;
    const n = project.dancers.length;
    edit((p) => ({
      ...p,
      dancers: [
        ...p.dancers,
        {
          id: crypto.randomUUID(),
          name: `Dancer ${n + 1}`,
          color: defaultDancerColor,
        },
      ],
      frames: p.frames.map((f) => ({
        ...f,
        points: [...f.points, n ? [0.5, 0.85] : [0.5, 0.5]],
      })),
    }));
    setSelected(n);
  }
  function removeDancer() {
    if (!project.dancers.length) return;
    edit((p) => ({
      ...p,
      dancers: p.dancers.filter((_, i) => i !== selected),
      frames: p.frames.map((f) => ({
        ...f,
        points: f.points.filter((_, i) => i !== selected),
      })),
    }));
    setSelected(Math.max(0, selected - 1));
  }
  function addFrame(duplicate = false) {
    if (project.frames.length >= 100) return;
    const following = project.frames[frame + 1];
    const span = following
      ? following.beat - current.beat
      : (current.hold ?? 8) + (current.transition ?? 2);
    if (project.frames.at(-1).beat + span > 10000) {
      setNotice("Sequence is too long.");
      return;
    }
    const b = current.beat + span;
    edit((p) => ({
      ...p,
      frames: [
        ...p.frames.slice(0, frame + 1),
        {
          ...copy(current),
          name: duplicate
            ? `${current.name} copy`
            : `Formation ${p.frames.length + 1}`,
          beat: b,
          points: duplicate
            ? copy(current.points)
            : shapePoints("Line", p.dancers.length),
        },
        ...p.frames
          .slice(frame + 1)
          .map((f) => ({ ...f, beat: f.beat + span })),
      ],
    }));
    setFrame(frame + 1);
    seek(b);
    setPlaying(false);
  }
  function changeDuration(value, kind) {
    const seconds = Number(value),
      amount = (seconds * project.bpm) / 60;
    if (
      value === "" ||
      !Number.isFinite(amount) ||
      amount < 0 ||
      amount > 10000 ||
      (kind === "hold" && amount < 0.02)
    ) {
      setNotice("Enter a valid duration.");
      return;
    }
    const oldSpan = next ? next.beat - current.beat : (current.hold ?? 8);
    const oldMove = next ? transitionBeats(current, next) : 0;
    const hold = kind === "hold" ? amount : oldSpan - oldMove;
    const transition = kind === "transition" ? amount : oldMove;
    const shift = hold + transition - oldSpan;
    if (project.frames.at(-1).beat + shift > 10000) {
      setNotice("Sequence is too long.");
      return;
    }
    setPlaying(false);
    edit((p) => ({
      ...p,
      frames: p.frames.map((f, i) =>
        i === frame
          ? { ...f, hold, transition }
          : i > frame
            ? { ...f, beat: f.beat + shift }
            : f,
      ),
    }));
    seek(current.beat);
  }
  function deleteFrame() {
    if (project.frames.length === 1) return;
    const next = project.frames.filter((_, i) => i !== frame);
    edit((p) => ({ ...p, frames: next }));
    setFrame(0);
    seek(next[0].beat);
    setPlaying(false);
  }
  const points = preview || positionsAt(project.frames, beat),
    next = project.frames[frame + 1];
  function changeMode(m) {
    setMode(m);
  }
  const maxOffset = Math.max(
    0,
    (audioDuration || project.track?.duration || 0) - 0.1,
  );
  function changeOffset(value) {
    setOffsetDraft(null);
    const v = Math.min(maxOffset, Math.max(0, Number(value) || 0));
    if (v === offset) return;
    edit((p) => ({ ...p, audioOffset: v }));
    if (audio.current) {
      audio.current.currentTime = v + (beat * 60) / project.bpm;
    }
  }
  return (
    <>
      <header>
        <button
          className="help-link"
          onClick={() => {
            stopPreview();
            setPlaying(false);
            setWelcome(true);
          }}
        >
          Tutorial
        </button>
        <div className="brand">Formations</div>
        <div />
      </header>
      <Welcome open={welcome} onStart={closeGuide} />
      <main className="editor">
        <section className="project-list" aria-label="Your projects">
          <h3>Your projects:</h3>
          <div className="project-items">
            {library.items.map((item) => (
              <button
                key={item.id}
                className={item.id === library.active ? "current-project" : ""}
                aria-pressed={item.id === library.active}
                onClick={() => openProject(item.id)}
              >
                {item.project.name || "Untitled project"}
              </button>
            ))}
          </div>
          <button onClick={() => newProject()}>+ New project</button>
          <button disabled={!library.items.length} onClick={deleteProject}>
            Delete current
          </button>
          <button onClick={() => newProject(true)}>Open sample</button>
        </section>
        {!library.items.length ? (
          <div className="empty-project">
            <h2>Create a project to begin</h2>
            <button onClick={() => newProject()}>+ New project</button>
          </div>
        ) : (
          <>
            <div className="projectbar">
              <div className="project-heading">
                <input
                  ref={projectNameInput}
                  className="projectname"
                  aria-label="Project name"
                  size={Math.max(8, project.name.length)}
                  value={project.name}
                  readOnly={!editingProjectName}
                  tabIndex={editingProjectName ? 0 : -1}
                  onChange={(e) =>
                    edit((p) => ({ ...p, name: e.target.value }))
                  }
                  onBlur={() => setEditingProjectName(false)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                  }}
                />
                <button
                  type="button"
                  className="rename-project"
                  aria-label="Edit project name"
                  title="Edit project name"
                  onClick={() => setEditingProjectName(true)}
                >
                  <svg
                    viewBox="0 0 24 24"
                    width="15"
                    height="15"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m15 5 4 4M4 20l4-1 12-12-4-4L4 15z" />
                  </svg>
                </button>
              </div>
            </div>
            <nav aria-label="Workspaces">
              {["Studio", "Audience", "Path Tracker"].map((m) => (
                <button
                  key={m}
                  aria-current={mode === m ? "page" : undefined}
                  className={mode === m ? "active" : ""}
                  onClick={() => changeMode(m)}
                >
                  {m}
                </button>
              ))}
            </nav>
            {notice && (
              <div className="notice" role="status">
                {notice} <button onClick={() => setNotice("")}>Dismiss</button>
              </div>
            )}
            <div className="workspace">
              <aside>
                <h3>Dancers</h3>
                {project.dancers.map((d, i) => (
                  <button
                    key={d.id}
                    className={"cast " + (i === selected ? "selected" : "")}
                    onClick={() => {
                      setSelected(i);
                    }}
                  >
                    <i style={{ background: d.color }} />
                    {d.name}
                  </button>
                ))}
                <button
                  onClick={addDancer}
                  disabled={project.dancers.length >= 30}
                >
                  + Add dancer
                </button>
                {project.dancers[selected] && (
                  <>
                    <label className="rename-label">
                      Rename selected dancer
                      <input
                        maxLength={40}
                        placeholder="Dancer name"
                        value={project.dancers[selected].name}
                        onChange={(e) =>
                          edit((p) => ({
                            ...p,
                            dancers: p.dancers.map((d, i) =>
                              i === selected
                                ? { ...d, name: e.target.value }
                                : d,
                            ),
                          }))
                        }
                      />
                    </label>
                    <label className="color-button">
                      Change color
                      <input
                        aria-label="Change dancer color"
                        type="color"
                        value={project.dancers[selected].color}
                        onChange={(e) =>
                          edit((p) => ({
                            ...p,
                            dancers: p.dancers.map((d, i) =>
                              i === selected
                                ? { ...d, color: e.target.value }
                                : d,
                            ),
                          }))
                        }
                      />
                    </label>
                    <button onClick={removeDancer}>Remove dancer</button>
                  </>
                )}
              </aside>
              <div className="mainpanel">
                {mode === "Studio" && (
                  <>
                    <FormationTitle
                      key={`${library.active}-${frame}`}
                      name={current.name}
                      onStart={() => {
                        setPlaying(false);
                        stopPreview();
                      }}
                      onRename={(name) => updateFrame((f) => ({ ...f, name }))}
                    />
                    <Stage
                      project={project}
                      points={
                        preview || playing || beat !== current.beat
                          ? points
                          : current.points
                      }
                      selected={selected}
                      onSelect={setSelected}
                      onMove={
                        preview || playing || beat !== current.beat
                          ? undefined
                          : move
                      }
                    />
                    <div className="controls">
                      <span>Preset formations:</span>
                      {["Line", "V", "Circle"].map((s) => (
                        <button
                          key={s}
                          onClick={() =>
                            updateFrame((f) => ({
                              ...f,
                              points: shapePoints(s, project.dancers.length),
                            }))
                          }
                        >
                          {s}
                        </button>
                      ))}
                      <button
                        onClick={() =>
                          updateFrame((f) => ({
                            ...f,
                            points: f.points.map(([x, y]) => [1 - x, y]),
                          }))
                        }
                      >
                        Mirror
                      </button>
                    </div>
                  </>
                )}
                {mode === "Audience" && (
                  <Audience project={project} points={points} />
                )}
                {mode === "Path Tracker" && (
                  <>
                    <div className="sectionhead">
                      <h2>
                        {project.dancers[selected]
                          ? `${project.dancers[selected].name}'s Path`
                          : "Path Tracker"}
                      </h2>
                      <span>{current.name}</span>
                    </div>
                    <Stage
                      project={project}
                      points={points}
                      selected={selected}
                      onSelect={setSelected}
                      dimOthers
                      pathStart={current.points[selected]}
                      ghost={next?.points[selected]}
                    />
                    <div className="controls">
                      <button
                        onClick={() => choose(Math.max(0, frame - 1))}
                        disabled={frame === 0}
                      >
                        Previous
                      </button>
                      <button
                        onClick={() =>
                          choose(Math.min(project.frames.length - 1, frame + 1))
                        }
                        disabled={!next}
                      >
                        Next formation
                      </button>
                    </div>
                  </>
                )}
              </div>
              <aside className="inspector">
                <h3>Formation details</h3>
                <label>
                  Formation duration (seconds)
                  <input
                    key={`hold-${frame}-${current.beat}-${next?.beat}-${current.hold}-${current.transition}`}
                    type="number"
                    min="0.01"
                    step="0.1"
                    defaultValue={Number(
                      (
                        ((next
                          ? next.beat -
                            current.beat -
                            transitionBeats(current, next)
                          : (current.hold ?? 8)) *
                          60) /
                        project.bpm
                      ).toFixed(3),
                    )}
                    onBlur={(e) => changeDuration(e.target.value, "hold")}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") e.target.blur();
                    }}
                  />
                </label>
                <label>
                  Transition time (seconds)
                  <input
                    key={`move-${frame}-${current.transition}-${next?.beat}`}
                    type="number"
                    min="0"
                    step="0.1"
                    disabled={!next}
                    defaultValue={
                      next
                        ? Number(
                            (
                              (transitionBeats(current, next) * 60) /
                              project.bpm
                            ).toFixed(3),
                          )
                        : 0
                    }
                    onBlur={(e) => changeDuration(e.target.value, "transition")}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") e.target.blur();
                    }}
                  />
                </label>
                <Music
                  key={library.active}
                  track={project.track}
                  onTrack={(track) => {
                    setPlaying(false);
                    audio.current.pause();
                    edit((p) => ({ ...p, track, audioOffset: 0 }));
                    setAudioUrl(track.audioUrl);
                    setAudioName(track.title);
                  }}
                  onAudio={(f) => {
                    if (f) {
                      setPlaying(false);
                      audio.current.pause();
                      edit((p) => ({ ...p, track: null, audioOffset: 0 }));
                      setAudioUrl(URL.createObjectURL(f));
                      setAudioName(f.name);
                    }
                  }}
                  onClear={() => {
                    setPlaying(false);
                    audio.current.pause();
                    edit((p) => ({ ...p, track: null, audioOffset: 0 }));
                    setAudioUrl("");
                    setAudioName("");
                  }}
                />
                {audioName && (
                  <div className="offset-control">
                    <p>{audioName}</p>
                    <label>
                      Song start (seconds)
                      <input
                        type="number"
                        min="0"
                        max={maxOffset}
                        step="0.1"
                        value={offsetDraft ?? offset}
                        onChange={(e) => setOffsetDraft(e.target.value)}
                        onBlur={(e) => changeOffset(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") e.currentTarget.blur();
                        }}
                      />
                    </label>
                    <input
                      aria-label="Song start offset"
                      type="range"
                      min="0"
                      max={maxOffset}
                      step="0.1"
                      value={offset}
                      onChange={(e) => changeOffset(e.target.value)}
                    />
                    <button onClick={() => changeOffset(0)}>Reset start</button>
                  </div>
                )}
              </aside>
            </div>
            <section className="timeline">
              <div className="sectionhead">
                <h3>Sequence</h3>
                <div className="controls">
                  <button
                    onClick={() => {
                      if (!playing && beat >= end) seek(project.frames[0].beat);
                      stopPreview();
                      setPlaying(!playing);
                    }}
                  >
                    {playing ? "Pause" : "Play"}
                  </button>
                  <button
                    onClick={() => {
                      setPlaying(false);
                      seek(project.frames[0].beat);
                      setFrame(0);
                    }}
                  >
                    Restart
                  </button>
                  <select
                    aria-label="Playback speed"
                    value={speed}
                    onChange={(e) => setSpeed(+e.target.value)}
                  >
                    {[0.5, 0.75, 1, 1.25].map((v) => (
                      <option key={v} value={v}>
                        {v}×
                      </option>
                    ))}
                  </select>
                  <span className="sequence-time">
                    {((beat * 60) / project.bpm).toFixed(1)}s
                  </span>
                </div>
              </div>
              <input
                aria-label="Timeline playhead"
                type="range"
                min="0"
                max={end}
                step=".1"
                value={beat}
                onChange={(e) => {
                  setPlaying(false);
                  seek(+e.target.value);
                  setFrame(
                    Math.max(
                      0,
                      project.frames.findLastIndex(
                        (f) => f.beat <= +e.target.value,
                      ),
                    ),
                  );
                }}
              />
              <div
                className="timing-track"
                aria-label="Amber segments hold positions; gray segments show transitions"
              >
                {project.frames.map((f, i) => {
                  const n = project.frames[i + 1],
                    duration = n ? transitionBeats(f, n) : 0,
                    span = n ? n.beat - f.beat : (f.hold ?? 8);
                  return (
                    <div
                      key={i}
                      style={{ flex: span }}
                      title={`${f.name}: hold ${(((span - duration) * 60) / project.bpm).toFixed(2)}s, move ${((duration * 60) / project.bpm).toFixed(2)}s`}
                    >
                      <span style={{ flex: span - duration }} />
                      <i style={{ flex: duration }} />
                    </div>
                  );
                })}
              </div>
              <p className="timing-key">
                <span>● Hold</span>
                <span>● Transition</span>
              </p>
              <div className="frame-actions" aria-label="Formation actions">
                <button
                  className="add-formation"
                  onClick={() => addFrame()}
                  disabled={project.frames.length >= 100}
                >
                  + Add formation
                </button>
                <button
                  onClick={() => addFrame(true)}
                  disabled={project.frames.length >= 100}
                >
                  Duplicate current
                </button>
                <button
                  className="delete-formation"
                  onClick={deleteFrame}
                  disabled={project.frames.length === 1}
                >
                  Delete current
                </button>
              </div>
              <div className="frames">
                {project.frames.map((f, i) => (
                  <React.Fragment key={i}>
                    <button
                      className={i === frame ? "frame activeframe" : "frame"}
                      key={i}
                      onClick={() => choose(i)}
                    >
                      <svg viewBox="0 0 100 62" aria-hidden="true">
                        <rect width="100" height="62" fill="#222729" />
                        {f.points.map(([x, y], j) => (
                          <circle
                            key={j}
                            cx={x * 100}
                            cy={y * 62}
                            r="3"
                            fill={project.dancers[j].color}
                          />
                        ))}
                      </svg>
                      <b>{f.name}</b>
                      <small>
                        Duration{" "}
                        {(
                          ((project.frames[i + 1]
                            ? project.frames[i + 1].beat -
                              f.beat -
                              transitionBeats(f, project.frames[i + 1])
                            : (f.hold ?? 8)) *
                            60) /
                          project.bpm
                        ).toFixed(1)}
                        s
                      </small>
                      <small>
                        Transition{" "}
                        {(
                          ((project.frames[i + 1]
                            ? transitionBeats(f, project.frames[i + 1])
                            : 0) *
                            60) /
                          project.bpm
                        ).toFixed(1)}
                        s
                      </small>
                    </button>
                  </React.Fragment>
                ))}
              </div>
            </section>
          </>
        )}
      </main>
      <audio
        ref={audio}
        src={audioUrl || undefined}
        preload="metadata"
        onLoadedMetadata={(e) => {
          setAudioDuration(e.currentTarget.duration);
          if (offset >= e.currentTarget.duration) {
            edit((p) => ({ ...p, audioOffset: 0 }));
          } else
            e.currentTarget.currentTime = offset + (beat * 60) / project.bpm;
        }}
        onError={() => {
          if (audioUrl) {
            setPlaying(false);
            setNotice(
              "This audio source could not load. Choose another track or import audio.",
            );
          }
        }}
      />
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
