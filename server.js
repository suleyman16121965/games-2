import { WebSocketServer } from 'ws';
import { createServer } from 'http';

const server = createServer((req, res) => {
  res.writeHead(200);
  res.end('Sahraba Backgammon WS Server');
});

const wss = new WebSocketServer({ server });

// rooms: Map<roomId, Map<ws, { username, city, role }>>
const rooms = new Map();

function getRoomPlayers(roomId) {
  return rooms.get(roomId) || new Map();
}

function broadcastToRoom(roomId, data) {
  const room = getRoomPlayers(roomId);
  const msg = JSON.stringify(data);
  room.forEach((_, ws) => {
    if (ws.readyState === 1) ws.send(msg);
  });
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

      // Broadcast updated player list to THIS room only
      const players = [];
      rooms.get(playerRoom).forEach((p) => players.push(p));
      broadcastToRoom(playerRoom, { type: 'players', players });

      // If both roles filled, send start
      const p1 = players.find(p => p.role === 'Player1');
      const p2 = players.find(p => p.role === 'Player2');
      if (p1 && p2) {
        broadcastToRoom(playerRoom, {
          type: 'start',
          player1: p1.username,
          player2: p2.username,
        });
      }
    }

    if (data.type === 'chat' && playerRoom) {
      broadcastToRoom(playerRoom, {
        type: 'chat',
        username: playerInfo?.username || 'Guest',
        message: data.message,
      });
    }
  });

  ws.on('close', () => {
    if (playerRoom && rooms.has(playerRoom)) {
      rooms.get(playerRoom).delete(ws);
      const players = [];
      rooms.get(playerRoom).forEach((p) => players.push(p));
      broadcastToRoom(playerRoom, { type: 'players', players });
      if (rooms.get(playerRoom).size === 0) rooms.delete(playerRoom);
    }
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => console.log(`WS server on port ${PORT}`));
















