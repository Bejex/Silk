#!/bin/zsh
# Heals the node_modules + .next symlinks that iCloud (Desktop sync) keeps deleting.
# Non-destructive: only ever (re)creates symlinks to the off-iCloud store; never deletes data.
root="/Users/bezhomatiashvili/Desktop/ProjectManagement"
mods="/Users/bezhomatiashvili/.silk-modules/node_modules"
nextd="/Users/bezhomatiashvili/.silk-modules/silk-next"
cd "$root" || exit 1
while true; do
  if [ ! -e node_modules ]; then
    [ -e "node_modules 2" ] && mv "node_modules 2" node_modules 2>/dev/null || ln -s "$mods" node_modules 2>/dev/null
  fi
  [ -e .next ] || ln -s "$nextd" .next 2>/dev/null
  sleep 2
done
