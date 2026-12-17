import React, { useState } from "react";
import { dancerNumberColor } from "./model.js";

export default function Audience({ project, points }) {
  const [angle, setAngle] = useState(0);
  const [height, setHeight] = useState(12);
  const radians = (angle * Math.PI) / 180;
  const distance = Math.max(project.width, project.depth) * 1.6;
  const elevation = (height * Math.PI) / 180;
  const focal = 460;

  function projectPoint(x, y, h = 0) {
    const dx = (x - 0.5) * project.width;
    const dz = (y - 0.5) * project.depth;
    const side = dx * Math.cos(radians) - dz * Math.sin(radians);
    const forward = dx * Math.sin(radians) + dz * Math.cos(radians);
    const depth =
      distance - forward * Math.cos(elevation) - h * Math.sin(elevation);
    const vertical = forward * Math.sin(elevation) - h * Math.cos(elevation);
    return {
      x: 360 + (focal * side) / depth,
      y: 245 + (focal * vertical) / depth,
      depth,
    };
  }
  const corners = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ].map(([x, y]) => projectPoint(x, y));
  const cast = points
    .map(([x, y], i) => ({ x, y, i, foot: projectPoint(x, y) }))
    .sort((a, b) => b.foot.depth - a.foot.depth);
  function line(x1, y1, x2, y2) {
    const a = projectPoint(x1, y1),
      b = projectPoint(x2, y2);
    return (
      <line
        x1={a.x}
        y1={a.y}
        x2={b.x}
        y2={b.y}
        stroke="#657276"
        strokeWidth=".8"
      />
    );
  }
  return (
    <section>
      <div className="sectionhead">
        <h2>Audience POV</h2>
      </div>
      <svg
        className="audience-stage"
        viewBox="0 0 720 420"
        role="img"
        aria-label="Audience perspective of the stage and dancers"
      >
        <rect width="720" height="420" fill="#222729" />
        <text x="24" y="32" fill="#d3d3d3" fontSize="12" letterSpacing="3">
          ANGLE / {angle}°
        </text>
        <text
          x="696"
          y="32"
          textAnchor="end"
          fill="#d3d3d3"
          fontSize="12"
          letterSpacing="3"
        >
          ELEVATION / {height}°
        </text>
        <polygon
          points={corners.map((p) => `${p.x},${p.y}`).join(" ")}
          fill="#343434"
          stroke="#969696"
        />
        {Array.from({ length: 11 }, (_, i) => (
          <g key={i}>
            {line(i / 10, 0, i / 10, 1)}
            {line(0, i / 10, 1, i / 10)}
          </g>
        ))}
        {cast.map(({ x, y, i, foot }) => {
          const head = projectPoint(x, y, 5.4),
            hip = projectPoint(x, y, 2.7),
            shoulder = projectPoint(x, y, 4.3);
          const s = focal / foot.depth,
            color = project.dancers[i].color;
          return (
            <g key={project.dancers[i].id}>
              <title>{project.dancers[i].name}</title>
              <ellipse
                cx={foot.x}
                cy={foot.y}
                rx={s * 0.8}
                ry={s * 0.25}
                fill="#111111"
                opacity=".55"
              />
              <path
                d={`M${hip.x},${hip.y} L${foot.x - s * 0.28},${foot.y} M${hip.x},${hip.y} L${foot.x + s * 0.28},${foot.y} M${shoulder.x - s * 0.35},${shoulder.y} L${hip.x - s * 0.65},${hip.y} M${shoulder.x + s * 0.35},${shoulder.y} L${hip.x + s * 0.65},${hip.y}`}
                stroke={color}
                strokeWidth={s * 0.32}
                strokeLinecap="round"
              />
              <path
                d={`M${shoulder.x},${shoulder.y} L${hip.x},${hip.y}`}
                stroke={color}
                strokeWidth={s * 0.85}
                strokeLinecap="round"
              />
              <circle cx={head.x} cy={head.y} r={s * 0.4} fill={color} />
              <text
                x={shoulder.x}
                y={shoulder.y + s * 0.7}
                textAnchor="middle"
                fontSize={s * 0.65}
                fontWeight="700"
                fill={dancerNumberColor(color)}
              >
                {i + 1}
              </text>
            </g>
          );
        })}
        <text
          x="360"
          y="398"
          textAnchor="middle"
          fill="#bcbcbc"
          fontSize="11"
          letterSpacing="4"
        >
          AUDIENCE
        </text>
      </svg>
      <div className="controls audience-controls">
        <label>
          Angle
          <input
            type="range"
            min="-60"
            max="60"
            value={angle}
            onChange={(e) => setAngle(+e.target.value)}
          />
        </label>
        <label>
          Elevation
          <input
            type="range"
            min="5"
            max="65"
            value={height}
            onChange={(e) => setHeight(+e.target.value)}
          />
        </label>
        <button
          onClick={() => {
            setAngle(0);
            setHeight(12);
          }}
        >
          Reset view
        </button>
      </div>
    </section>
  );
}
