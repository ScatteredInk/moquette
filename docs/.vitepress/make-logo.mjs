// writes docs/public/logo.svg, the wordmark used in the navigation bar
import { writeFileSync } from 'node:fs';
import { wordmark } from './wordmark.js';

writeFileSync(new URL('../public/logo.svg', import.meta.url), wordmark({ id: 'logo' }) + '\n');
