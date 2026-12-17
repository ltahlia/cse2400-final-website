import React, { useEffect, useRef } from "react";
export default function Welcome({ open, onStart }) {
  const dialog = useRef(null);
  useEffect(() => {
    if (open && !dialog.current.open) dialog.current.showModal();
    if (!open && dialog.current.open) dialog.current.close();
  }, [open]);
  return (
    <dialog
      ref={dialog}
      className="tutorial"
      onCancel={(e) => {
        e.preventDefault();
        onStart();
      }}
      aria-labelledby="tutorial-title"
    >
      <button
        className="tutorial-close"
        aria-label="Close tutorial"
        onClick={onStart}
      >
        ×
      </button>
      <h2 id="tutorial-title">Welcome to Formations!</h2>
      <p>
        Plan choreography formations, preview them from the audience, track each
        dancer's movement, and sync with music of your choice.
      </p>
      <h4>Overview:</h4>
      <ol>
        <li>
          <strong>Studio</strong>
          <p>
            Use Studio to drag dancers into positions and build formations.
            Select a dancer to rename them. Duplicate formations, and set
            formation time and duration time.
          </p>
        </li>
        <li>
          <strong>Audience</strong>
          <p>
            Use Audience to view formations from the audience's point-of-view.
            Adjust the viewing angle and elevation to preview the stage from
            different seats.
          </p>
        </li>
        <li>
          <strong>Path Tracker</strong>
          <p>
            Select a dancer on the stage or in the Dancers list to see the path
            to their next position. Step through formations.
          </p>
        </li>
        <li>
          <strong>Sequence & Music</strong>
          <p>
            In Sequence, press play to preview the routine. Choose a suggested
            track or import your own audio. Both play with the sequence. Set
            song start time to begin at a specific point of a track.
          </p>
        </li>
      </ol>

      <button className="primary" onClick={onStart}>
        Get started
      </button>
    </dialog>
  );
}
