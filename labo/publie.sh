#!/bin/bash
# Range le dernier résultat dans la branche labo-donnees, en un seul enregistrement (pas d'historique qui grossit)
set -e
rm -rf /tmp/sortie && mkdir /tmp/sortie && cp "$1" /tmp/sortie/labo.json && cd /tmp/sortie && git init -q -b labo-donnees
git config user.name "github-actions[bot]" && git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git add labo.json && git commit -qm "Cycle du labo"
git push -fq "https://x-access-token:${GH_TOKEN}@github.com/${GITHUB_REPOSITORY}" labo-donnees
