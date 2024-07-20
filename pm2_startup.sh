#!/bin/bash
yarn install
yarn build
pm2 delete all
pm2 start ./ecosystem.config.js --node-args="node --max-old-space-size=200000"
