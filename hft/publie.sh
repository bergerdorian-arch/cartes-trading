#!/bin/bash
# Range un résultat dans la branche apprentissage-donnees, à côté des autres, en un seul enregistrement (pas d'historique qui grossit)
set -e
for essai in 1 2 3; do
  rm -rf /tmp/ap && mkdir /tmp/ap && U="https://x-access-token:${GH_TOKEN}@github.com/${GITHUB_REPOSITORY}"
  git clone -q --depth 1 -b apprentissage-donnees "$U" /tmp/ap 2>/dev/null || git init -q -b apprentissage-donnees /tmp/ap
  avant=$(git -C /tmp/ap rev-parse -q --verify HEAD 2>/dev/null || true); cp "$1" /tmp/ap/ && ( cd /tmp/ap && rm -rf .git && git init -q -b apprentissage-donnees && git config user.name "github-actions[bot]" && git config user.email "41898282+github-actions[bot]@users.noreply.github.com" && git add . && git commit -qm "Apprentissage du labo" && git push -q --force-with-lease="apprentissage-donnees:$avant" "$U" apprentissage-donnees ) && exit 0
  sleep 5
done; exit 1
