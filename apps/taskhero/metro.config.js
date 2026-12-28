const { createHash } = require('node:crypto');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// Metro inlines public settings into shared source files at export time.
const publicSettings = Object.keys(process.env)
  .filter(key => key.startsWith('EXPO_PUBLIC_'))
  .sort()
  .map(key => [key, process.env[key]]);
const fingerprint = createHash('sha256').update(JSON.stringify(publicSettings)).digest('hex');
config.cacheVersion = `${config.cacheVersion}-taskhero-${fingerprint}`;
module.exports = config;
