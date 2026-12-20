#!/bin/sh
# Bundle the 3D title (three.js + font) into one classic script that runs in Safari, Chrome and Firefox.
# Needs: npm i three esbuild   (run from a folder that has node_modules)
set -e
npx esbuild src/hero3d.js --bundle --minify --format=iife --target=es2019 \
  --alias:three/addons=./node_modules/three/examples/jsm --alias:three=./node_modules/three/build/three.module.js \
  --outfile=hero3d.bundle.js
