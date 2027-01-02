import { useId } from "react";

export function NexusDashLogo({ className }: { className: string }) {
  // Both responsive headers can be mounted at once.
  const id = useId();

  return (
    <span className={className}>
      <span className="sr-only">NexusDash</span>
      <svg viewBox="238 93 1326 236" aria-hidden="true" className="block w-full">
        <defs>
          <linearGradient id={id + "-n"} x2="0" y2="1">
            <stop stopColor="#4cc3ff" />
            <stop offset="1" stopColor="#0068ff" />
          </linearGradient>
          <linearGradient id={id + "-d"} x2="1" y2="1">
            <stop stopColor="#00d3fa" />
            <stop offset=".5" stopColor="#0876ff" />
            <stop offset="1" stopColor="#c137fa" />
          </linearGradient>
          <linearGradient id={id + "-dash"} gradientUnits="userSpaceOnUse" x1="1152" y1="144" x2="1562" y2="250">
            <stop stopColor="#00a4ff" />
            <stop offset=".48" stopColor="#326aff" />
            <stop offset="1" stopColor="#a238fa" />
          </linearGradient>
        </defs>
        <g transform="translate(241 96)" fill="none" strokeWidth="44" strokeLinecap="round">
          <path stroke="#b9c9de" strokeWidth="49" className="dark:hidden" d="M22 208V22M155 208V22" />
          <path stroke="white" d="M22 208V22" />
          <path stroke={`url(#${id}-n)`} d="M22 22 155 208" />
          <path stroke="white" d="M155 208V22" />
          <path stroke={`url(#${id}-d)`} d="M155 22h76a93 93 0 0 1 0 186h-76" />
        </g>
        <g fillRule="evenodd" className="fill-[#030e22] dark:fill-white">
          <path d="M622 280V144h30l66 84v-84h31v136h-29l-66-85v85Z" />
          <path d="M857 235h-70c4 23 30 29 47 8l18 18c-27 37-96 23-96-33 0-71 108-76 101 7ZM787 216h42c-3-24-36-25-42 0Z" />
          <path d="M853 176h32l19 28 20-28h31l-33 49 37 55h-33l-22-33-22 33h-32l36-55Z" />
          <path d="M959 176h31v58c0 29 35 21 35-5v-53h31v104h-30v-16c-18 29-67 22-67-18Z" />
          <path d="M1142 186l-12 20c-14-10-37-14-37-2 0 13 52 6 52 42 0 39-52 46-84 20l13-20c15 12 41 16 41 4 0-15-50-6-50-43 0-33 42-44 77-21Z" />
          <g className="dark:fill-[var(--dash)]" style={{ "--dash": `url(#${id}-dash)` } as React.CSSProperties}>
            <path d="M1152 144h52a66 68 0 0 1 0 136h-52ZM1182 172v79h18c51 0 51-79 0-79Z" />
            <path d="M1278 187c30-22 86-17 86 26v67h-29v-14c-19 27-64 17-64-17 0-29 28-38 64-33 0-21-26-23-45-7ZM1335 235c-18-1-35 0-35 13 0 17 35 11 35-13Z" />
            <path d="M1451 186l-12 20c-14-10-37-14-37-2 0 13 52 6 52 42 0 39-52 46-84 20l13-20c15 12 41 16 41 4 0-15-50-6-50-43 0-33 42-44 77-21Z" />
            <path d="M1462 280V141h30v47c22-26 70-15 70 28v64h-33v-58c0-28-37-23-37 5v53Z" />
          </g>
        </g>
      </svg>
    </span>
  );
}
