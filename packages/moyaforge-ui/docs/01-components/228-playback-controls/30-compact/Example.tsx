import { useEffect, useState } from "react";
import { PlaybackControls } from "../../../../src/components/PlaybackControls/index.js";

export default function Example() {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      setIndex(1);
      setPlaying(false);
    }, 600 / speed);
    return () => clearTimeout(timer);
  }, [playing, speed]);
  return (
    <div>
      <PlaybackControls
        stepCount={2}
        index={index}
        playing={playing}
        speed={speed}
        onSeek={(next) => {
          setPlaying(false);
          setIndex(next);
        }}
        onPlayingChange={(next) => {
          if (next && index === 1) setIndex(0);
          setPlaying(next);
        }}
        onSpeedChange={setSpeed}
        showBoundaryButtons={false}
        playFirst
        speedControl="select"
      />
      <p>
        <output>Frame {index + 1}</output>
      </p>
    </div>
  );
}
