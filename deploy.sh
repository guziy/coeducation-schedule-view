#!/usr/bin/env sh

# abort on errors
set -e

# build
rm -rf dist
npm run build

# navigate into the build output directory
cd dist

git init
git add -A
git commit -m 'deploy'

# deploy to https://guziy.github.io/coeducation-schedule-view/
git push -f git@github.com:guziy/coeducation-schedule-view.git HEAD:gh-pages

cd -
