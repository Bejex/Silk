// Self-heals the node_modules symlink before `next dev`.
//
// This repo lives on the iCloud-synced Desktop, which keeps the real node_modules
// off-iCloud at ~/.silk-modules/node_modules and symlinks it in. iCloud sync conflicts
// (and `npm install`) periodically rename that symlink to "node_modules 2", leaving the
// project with no node_modules — which 500s every SSR page with
// "Cannot find module 'react/jsx-runtime'". This guard restores it. Non-destructive:
// it only renames the stray symlink back or creates a fresh one — it never deletes.

const fs = require('fs');
const os = require('os');
const path = require('path');

const root = path.resolve(__dirname, '..');
const link = path.join(root, 'node_modules');
const stray = path.join(root, 'node_modules 2');
const target = path.join(os.homedir(), '.silk-modules', 'node_modules');

function isDir(p) {
  try {
    return fs.statSync(p).isDirectory(); // follows symlinks
  } catch {
    return false;
  }
}

if (isDir(link)) {
  // node_modules already resolves to a real directory — nothing to do.
  process.exit(0);
}

if (fs.existsSync(stray)) {
  // iCloud renamed the symlink; put it back.
  fs.renameSync(stray, link);
  console.log('ensure-node-modules: restored "node_modules 2" -> node_modules');
} else {
  fs.symlinkSync(target, link, 'dir');
  console.log(`ensure-node-modules: linked node_modules -> ${target}`);
}
