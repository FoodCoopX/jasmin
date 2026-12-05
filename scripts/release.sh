#!/usr/bin/env bash
# =============================================================================
# Cut a release: turn CHANGELOG.md's "Unreleased" section into a dated version,
# commit that, tag the commit and push both to origin.
#
# The tag is vYYYY.MM.DD (UTC date), with .2, .3, ... for a second or third
# release on the same day. A fork pulls from one tag to the next and reads the
# CHANGELOG sections in between. Deploying stays scripts/update.sh, which takes
# the pushed commit once its CI run is green.
#
# Refuses unless on main, with a clean tree, level with origin/main, and with
# something under "Unreleased".
#
# Usage: scripts/release.sh     (or: make release)
# =============================================================================
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

changelog=CHANGELOG.md

branch=$(git rev-parse --abbrev-ref HEAD)
if [ "$branch" != main ]; then
  echo "release: on '$branch', not main" >&2
  exit 1
fi
if [ -n "$(git status --porcelain)" ]; then
  echo "release: the working tree has uncommitted changes" >&2
  exit 1
fi
git fetch --quiet origin main --tags
if [ "$(git rev-parse HEAD)" != "$(git rev-parse origin/main)" ]; then
  echo "release: main and origin/main differ; pull or push first" >&2
  exit 1
fi

# The lines between "## Unreleased" and the next "## " heading.
unreleased=$(awk '/^## Unreleased/ {inside=1; next} /^## / {inside=0} inside' "$changelog")
if [ -z "$(printf '%s' "$unreleased" | tr -d '[:space:]')" ]; then
  echo "release: nothing under '## Unreleased' in $changelog" >&2
  exit 1
fi

tag="v$(date -u +%Y.%m.%d)"
if git rev-parse -q --verify "refs/tags/$tag" >/dev/null; then
  n=2
  while git rev-parse -q --verify "refs/tags/$tag.$n" >/dev/null; do
    n=$((n + 1))
  done
  tag="$tag.$n"
fi

# A fresh, empty "Unreleased" above the section that becomes the release.
tmp=$(mktemp)
awk -v tag="$tag" '
  /^## Unreleased/ && !done { print; print ""; print "## " tag; done=1; next }
  { print }
' "$changelog" >"$tmp"
# cat, not mv: mktemp's file is mode 600, and the changelog keeps its own mode.
cat "$tmp" >"$changelog"
rm "$tmp"

git add "$changelog"
git commit --quiet -m "release $tag"
git tag -a "$tag" -m "$tag"
git push --quiet origin main "$tag"

echo "Released $tag. scripts/update.sh on the server deploys it once CI on this commit is green."
