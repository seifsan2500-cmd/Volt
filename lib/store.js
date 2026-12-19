"use strict";

const fs = require("fs");
const path = require("path");

// Small JSON key/value file store with atomic writes.
function createStore(file, defaults = {}) {
  const read = () => {
    try {
      const v = JSON.parse(fs.readFileSync(file, "utf8"));
      return v && typeof v === "object" && !Array.isArray(v) ? { ...defaults, ...v } : { ...defaults };
    } catch { return { ...defaults }; }
  };
  const write = (data) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
    fs.renameSync(tmp, file);
    return data;
  };
  return { file, read, write, update(fn) { const d = read(); const r = fn(d); write(d); return r; } };
}

module.exports = { createStore };
