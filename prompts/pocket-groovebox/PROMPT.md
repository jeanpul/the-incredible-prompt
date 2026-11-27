Reply with one self-contained HTML file and nothing else: no explanation, no code fence.

Build "Pocket Groovebox", a 16-step drum machine and bass synth that runs offline in any modern browser.

Sound: synthesize everything with the Web Audio API, no samples. Tracks: kick, snare, closed hat, open hat, clap, and a bass line with a pitch per step.

Grid: 6 rows by 16 steps. Click a cell to toggle it, drag to paint. The current step glows.

Controls: play/stop (also Space), tempo 60-180 BPM, swing, per-track volume and mute, bass filter cutoff, clear, and a randomize button that makes musical patterns, not noise.

Share: store the pattern in the URL hash, so copying the link shares the beat. Load a catchy preset beat on first visit.

Look: dark and neon, tactile pads, a live oscilloscope. Works with mouse and touch, fits a phone screen.

Timing must be tight: schedule notes ahead on the AudioContext clock, never with setTimeout alone.
