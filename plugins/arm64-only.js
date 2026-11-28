const { withGradleProperties } = require('expo/config-plugins');

// Every phone on Android 10+ is 64-bit ARM; dropping x86/x86_64/armeabi-v7a cuts most of the native size.
module.exports = config => withGradleProperties(config, c => {
  c.modResults = c.modResults.filter(p => p.key !== 'reactNativeArchitectures');
  c.modResults.push({ type: 'property', key: 'reactNativeArchitectures', value: 'arm64-v8a' });
  return c;
});
