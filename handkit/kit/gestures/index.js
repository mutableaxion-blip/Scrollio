// The list of gestures the kit starts with. To add a gesture: write one file in this folder
// (copy _template.js), then add two lines here. Order here is the order on the bench.
import pinch from './pinch.js';
import tap from './tap.js';
import pinchPull from './pinch_pull.js';
import comeHere from './come_here.js';

export const gestures = [pinch, tap, pinchPull, comeHere];
