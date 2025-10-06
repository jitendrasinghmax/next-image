import http from 'http';
import express from 'express';
import { Server as SocketIOServer } from 'socket.io';
import pty from 'node-pty';
import os from 'os';
import stripAnsi from "strip-ansi";

import {promises as fs} from 'fs';
import path from 'path';
import cors from 'cors';

const appPath="../app/next-app"

const shell = os.platform() === 'win32' ? 'powershell.exe' : 'bash';

const ptyProcess = pty.spawn(shell, [], {
  name: 'xterm-color',
  cols: 80,
  rows: 30,
  cwd: appPath,
  env: process.env
});
console.log('CWD:', process.env.INIT_CWD);
const app = express();
app.use(
  cors({
    origin: '*',
    methods: ["GET", "POST"],
    credentials: true,
  })
);
const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: { origin: "*" }
});

ptyProcess.onData((data) => {
  io.emit('terminal:data', stripAnsi(data));  
});

io.on('connection', (socket) => {
  console.log('socket connected', socket.id);

  socket.on('terminal:write', (data) => {
    if (data.trim() === "stop") {
        ptyProcess.write('\x03');  // simulate Ctrl+C
    } else {
        ptyProcess.write(data + '\r');
    }});
    socket.on('file:change', async ({ path, content }) => {
        await fs.writeFile(`${appPath+path}`, content)
    })
});


app.get('/file',async(req,resp)=>{
    const tree=await generateFileTree(appPath);
    resp.status(200).json(tree)
})

app.get('/files/content', async (req, res) => {
    const path = req.query.path;
    const content = await fs.readFile(`../app/next-app${path}`, 'utf-8')
    return res.json({ content })
})


server.listen(9000, () => {
  console.log('Server is running on port 9000');
});


async function generateFileTree(directory) {
    const tree = {}

    async function buildTree(currentDir, currentTree) {
        const files = await fs.readdir(currentDir)

        for (const file of files) {
            if( file === 'node_modules' || file === '.next' || file === '.git') {
                continue;
            }
            const filePath = path.join(currentDir, file)
            const stat = await fs.stat(filePath)

            if (stat.isDirectory()) {
                currentTree[file] = {}
                await buildTree(filePath, currentTree[file])
            } else {
                currentTree[file] = null
            }
        }
    }

    await buildTree(directory, tree);
    return tree
}
