const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] }
});

const rooms = {};

app.get('/', (req, res) => res.send('Sahraba Backgammon Socket Server running'));

io.on('connection', (socket) => {
  console.log('connected:', socket.id);

  socket.on('joinRoom', ({ room, role, username }) => {
    socket.join(room);
    if (!rooms[room]) rooms[room] = {};
    rooms[room][role] = socket.id;
    rooms[room][role + '_name'] = username;
    console.log(username + ' (' + role + ') joined room ' + room);
    io.to(room).emit('roomUpdate', {
      room,
      player1: rooms[room].player1_name || null,
      player2: rooms[room].player2_name || null
    });
  });

  socket.on('move', ({ room, role, move }) => {
    socket.to(room).emit('opponentMove', { role, move });
  });

  socket.on('roll', ({ room, role }) => {
    socket.to(room).emit('opponentRoll', { role });
  });

  socket.on('chat', ({ room, username, message }) => {
    io.to(room).emit('chatMessage', { username, message });
  });

  socket.on('disconnect', () => {
    console.log('disconnected:', socket.id);
    for (var r in rooms) {
      if (rooms[r].player1 === socket.id) delete rooms[r].player1;
      if (rooms[r].player2 === socket.id) delete rooms[r].player2;
    }
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => console.log('Socket server on port ' + PORT));
