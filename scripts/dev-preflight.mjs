import net from 'node:net';

const ports = [4000, 5173];
function isOccupied(host, port) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    socket.setTimeout(800);
    socket.once('connect', () => { socket.destroy(); resolve(true); });
    socket.once('timeout', () => { socket.destroy(); resolve(false); });
    socket.once('error', () => resolve(false));
  });
}

const portChecks = await Promise.all(ports.map(async (port) => (await Promise.all(['127.0.0.1', '::1'].map((host) => isOccupied(host, port)))).some(Boolean)));
const occupied = ports.filter((_, index) => portChecks[index]);
if (occupied.length) {
  console.error(`Development server not started: port${occupied.length > 1 ? 's' : ''} ${occupied.join(', ')} ${occupied.length > 1 ? 'are' : 'is'} already in use.`);
  console.error('Use the already-running website, or stop its previous npm run dev process and try again.');
  process.exit(1);
}
console.info('Development ports 4000 and 5173 are available.');
