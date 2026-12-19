import { WebSocketServer } from 'ws';
import { createServer } from 'http';

const server = createServer((req, res) => {
  res.writeHead(200);
  res.end('Sahraba Backgammon WS Server');
});

const wss = new WebSocketServer({ server });

// rooms: Map<roomId, Map<ws, playerInfo>>
const rooms = new Map();

function broadcastToRoom(roomId, data, excludeWs = null) {
  const room = rooms.get(roomId);
  if (!room) return;
  const msg = JSON.stringify(data);
  room.forEach((_, ws) => {
    if (ws !== excludeWs && ws.readyState === 1) ws.send(msg);
  });
}

function broadcastToAll(roomId, data) {
  broadcastToRoom(roomId, data, null);
}

wss.on('connection', (ws) => {
  let playerRoom = null;
  let playerInfo = null;

  ws.on('message', (raw) => {
    let data;
    try { data = JSON.parse(raw); } catch(e) { return; }

    if (data.type === 'join') {
      playerRoom = String(data.room || '1');
      playerInfo = {
        username: data.username || 'Guest',
        city: data.city || 'Unknown',
        role: data.role || 'Player1',
      };

      if (!rooms.has(playerRoom)) rooms.set(playerRoom, new Map());
      rooms.get(playerRoom).set(ws, playerInfo);

      const players = [];
      rooms.get(playerRoom).forEach((p) => players.push(p));
      broadcastToAll(playerRoom, { type: 'players', players });

      const p1 = players.find(p => p.role === 'Player1');
      const p2 = players.find(p => p.role === 'Player2');
      if (p1 && p2) {
        broadcastToAll(playerRoom, {
          type: 'start',
          player1: p1.username,
          player2: p2.username,
        });
      }
      return;
    }

    if (data.type === 'chat' && playerRoom) {
      broadcastToRoom(playerRoom, {
        type: 'chat',
        username: playerInfo?.username || 'Guest',
        message: data.message,
      }, ws);
      return;
    }

    // Oyun olaylarını diğer oyuncuya ilet (zar, hamle, vs.)
    if (playerRoom) {
      broadcastToRoom(playerRoom, data, ws);
    }
  });

  ws.on('close', () => {
    if (playerRoom && rooms.has(playerRoom)) {
      rooms.get(playerRoom).delete(ws);
      const players = [];
      rooms.get(playerRoom).forEach((p) => players.push(p));
      broadcastToAll(playerRoom, { type: 'players', players });
      if (rooms.get(playerRoom).size === 0) rooms.delete(playerRoom);
    }
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => console.log(`WS server on


