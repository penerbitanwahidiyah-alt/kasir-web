/** Tes logika murni (keranjang, struk ESC/POS, format). Layar diuji terpisah. */
const preset = require.resolve('babel-preset-expo', { paths: [require.resolve('expo/package.json')] });

module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/src/**/*.test.ts'],
  transform: { '^.+\\.(ts|tsx)$': ['babel-jest', { presets: [preset] }] },
};
