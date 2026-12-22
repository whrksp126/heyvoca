const path = require('path');
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');
const { wrapWithReanimatedMetroConfig } = require('react-native-reanimated/metro-config');

// @hvdom/* → src/dom/* (웹으로 뽑을 때는 이 별칭만 진짜 DOM·framer-motion 으로 바꾸면 된다)
const DOM = path.join(__dirname, 'src', 'dom');
const config = mergeConfig(getDefaultConfig(__dirname), {
  resolver: {
    resolveRequest: (ctx, name, platform) =>
      name.startsWith('@hvdom/') ? ctx.resolveRequest(ctx, path.join(DOM, name.slice(7)), platform) : ctx.resolveRequest(ctx, name, platform),
  },
});

module.exports = wrapWithReanimatedMetroConfig(config);
