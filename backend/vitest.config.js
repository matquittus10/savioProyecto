'use strict';

module.exports = {
  test: {
    environment: 'node',
    globals: true,
    pool: 'forks',
    testTimeout: 15000,
    setupFiles: ['./tests/setup.js']
  }
};
