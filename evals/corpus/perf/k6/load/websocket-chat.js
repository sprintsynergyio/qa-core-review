import ws from 'k6/ws';
import { check } from 'k6';

export const options = {
  vus: 50,
  duration: '2m',
  thresholds: {
    ws_connecting: ['p(95)<1000'],
    ws_session_duration: ['p(95)<12000'],
  },
};

export default function () {
  const url = 'wss://api.example.test/chat';
  const res = ws.connect(url, { tags: { room: 'support' } }, (socket) => {
    socket.on('open', () => socket.send(JSON.stringify({ type: 'join', room: 'support' })));
    socket.on('message', (message) => {
      check(message, { 'message has a type': (m) => JSON.parse(m).type !== undefined });
    });
    socket.setTimeout(() => socket.close(), 10000);
  });
  check(res, { 'connected with 101': (r) => r && r.status === 101 });
}
