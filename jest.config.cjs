// The same public behavior tests can run against source or built entry points.
module.exports = {
  clearMocks: true,
  testEnvironment: 'jsdom',
  modulePathIgnorePatterns: ['<rootDir>/package/package.json', '<rootDir>/\\.go-react-build-'],
  // Temporary source copies are outside both test targets.
  testPathIgnorePatterns: ['/node_modules/', '/\\.tmp/', ...(process.env.GO_REACT_TARGET === 'dist' ? ['<rootDir>/test/source/'] : [])],
  // Source-only tests stay in test/source; public suites run against both targets.
  testMatch: ['<rootDir>/test/**/*.test.js'],
  transform: { '^.+\\.[jt]sx?$': 'babel-jest' },
  moduleNameMapper: {
    '^go-react/(createFactory|createInjector)$': process.env.GO_REACT_TARGET === 'dist'
      ? '<rootDir>/package/dist/$1.cjs' : '<rootDir>/src/$1.js',
    '^go-react/asArray$': process.env.GO_REACT_TARGET === 'dist'
      ? '<rootDir>/package/dist/asArray.cjs' : '<rootDir>/src/util/asArray.js',
    '^go-react$': process.env.GO_REACT_TARGET === 'dist'
      ? '<rootDir>/package/dist/index.cjs' : '<rootDir>/src/index.js'
  },
  collectCoverageFrom: ['src/**/*.{js,jsx}', '!src/**/*.test.js', '!src/index.js', '!src/**/.tmp/**'],
  coverageReporters: ['text', 'json', 'json-summary', 'lcov'],
  coverageThreshold: { global: { statements: 100, branches: 100, functions: 100, lines: 100 } }
};
