/** One stroke system for the experiment controls; the button supplies the name. */
const paths = {
  split: "M10 3v14M6 7l-3 3 3 3m8-6 3 3-3 3",
  previous: "M16 10H4m6-6-6 6 6 6",
  next: "M4 10h12m-6-6 6 6-6 6",
  play: "M5 3v14l12-7Z",
  stop: "M4 4h12v12H4z",
  pause: "M6 4v12M14 4v12",
  reset: "M3 3v5h5M3 8a7 7 0 1 1 .8 6",
  pin: "M6 4h8l-1 6 3 3H4l3-3-1-6ZM10 13v5",
  share: "M8.5 11.5l3-3M5 9l-1 1a4 4 0 0 0 6 6l2-2M8 6l2-2a4 4 0 0 1 6 6l-1 1",
  download: "M10 2v10m-4-4 4 4 4-4M3 13v4h14v-4",
  check: "m3 10 4.5 4.5L17 5",
  expand: "M3 8V3h5m4 0h5v5m0 4v5h-5m-4 0H3v-5",
  collapse: "M8 3v5H3m14 0h-5V3m0 14v-5h5m-14 0h5v5",
  target: "M17 10a7 7 0 1 1-7-7m3 7a3 3 0 1 1-3-3m0 3 7-7m-3-.5V6h3.5",
  hint: "M7.5 14c0-3-3-3-3-6a5.5 5.5 0 1 1 11 0c0 3-3 3-3 6ZM8 17h4",
  layers: "m2 6 8-4 8 4-8 4ZM2 10l8 4 8-4M2 14l8 4 8-4",
};
export function ToolMark({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      className="ik-tool-mark"
      width="16"
      height="16"
      viewBox="0 0 20 20"
      fill={name === "play" || name === "stop" ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={name === "pause" ? 3 : 1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
