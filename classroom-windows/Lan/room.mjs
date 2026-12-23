import {server} from './client.mjs';
// Parent closes stdin on exit. Never leave the loopback bridge running alone.
process.stdin.resume();
process.stdin.once('end',()=>process.exit(0));
server.once('listening',()=>console.log('READY'));
server.once('error',()=>process.exit(1));
