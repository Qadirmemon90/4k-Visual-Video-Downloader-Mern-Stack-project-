'use strict';

process.env.NODE_ENV = 'production';

import('./server/dist/index.js').catch((error) => {
  console.error('4K Visual failed to start.', error);
  process.exitCode = 1;
});
