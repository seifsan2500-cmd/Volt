"use strict";

// Keeps the last log lines in memory so the logs command can show them.
const lines = [];
let installed = false;

function install() {
  if (installed) return;
  installed = true;
  for (const level of ["log", "error", "warn"]) {
    const orig = console[level].bind(console);
    console[level] = (...args) => {
      lines.push(`[${new Date().toISOString().slice(11, 19)}] ${args.map((a) => (typeof a === "string" ? a : a?.message || JSON.stringify(a))).join(" ")}`);
      if (lines.length > 300) lines.splice(0, lines.length - 300);
      orig(...args);
    };
  }
}

module.exports = { install, tail: (n = 15) => lines.slice(-n) };
