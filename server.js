const express = require('express');
const http = require('http');
const WebSocket = require('ws');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

const rooms = {};

app.get('/', (req, res) => res.send('Sahraba Backgammon Socket Server running'));

wss.on('connection', (ws) => {
  ws._room = null;
  ws._role = null;
  ws._username = null;
  ws._city = 'Unknown';

  ws.on('message', (msg) => {
    let data;
    try { data = JSON.parse(msg); } catch(e) { return; }

    if (data.type === 'join') {
      ws._room = data.room;
      ws._role = data.role;
      ws._username = data.username;
      ws._city = data.city || 'Unknown';

      if (!rooms[data.room]) rooms[data.room] = [];
      if (!rooms[data.room].includes(ws)) rooms[data.room].push(ws);

      console.log(data.username + ' joined room ' + data.room);

      const players = rooms[data.room].map(c => ({
        username: c._username, city: c._city, role: c._role
      }));

      rooms[data.room].forEach(client => {
        if (client.readyState === WebSocket.OPEN)
          client.send(JSON.stringify({ type: 'players', players }));
      });

      if (rooms[data.room].length >= 2) {
        rooms[data.room].forEach(client => {
          if (client.readyState === WebSocket.OPEN)
            client.send(JSON.stringify({ type: 'both_ready', room: data.room }));
        });
        console.log('Room ' + data.room + ' READY!');
      }
    }

    if (data.type === 'roll') {
      if (rooms[data.room]) {
        rooms[data.room].forEach(client => {
          if (client !== ws && client.readyState === WebSocket.OPEN)
            client.send(JSON.stringify({
              type: 'roll', dice1: data.dice1,
              dice2: data.dice2, turnPlayer1: data.turnPlayer1
            }));
        });
      }
      console.log('[ROLL] room:' + data.room + ' ' + data.dice1 + ',' + data.dice2);
    }

    if (data.type === 'move') {
      if (rooms[data.room]) {
        rooms[data.room].forEach(client => {
          if (client !== ws && client.readyState === WebSocket.OPEN)
            client.send(JSON.stringify({
              type: 'move', from: data.from, to: data.to,
              moveTriangle: data.moveTriangle, color: data.color,
              turnPlayer1: data.turnPlayer1
            }));
        });
      }
    }

    if (data.type === 'chat') {
      if (rooms[data.room]) {
        rooms[data.room].forEach(client => {
          if (client.readyState === WebSocket.OPEN)
            client.send(JSON.stringify({
              type: 'chat', username: data.username, message: data.message
            }));
        });
      }
    }
  });

  ws.on('close', () => {
    console.log('Disconnected:', ws._username);
    if (ws._room && rooms[ws._room]) {
      rooms[ws._room] = rooms[ws._room].filter(c => c !== ws);
      if (rooms[ws._room].length === 0) delete rooms[ws._room];
    }
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => console.log('Server running on port ' + PORT));
