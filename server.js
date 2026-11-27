const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const tiktokConnector = require('tiktok-live-connector');

const WebcastPushConnection =
    tiktokConnector.WebcastPushConnection || tiktokConnector;

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static('public'));

const tiktokUsername = process.env.TIKTOK_USERNAME || '你的TikTok帳號ID';
let tiktokTv = null;

function startTikTokListener(username) {
    if (!username || username === '你的TikTok帳號ID') {
        console.warn('尚未設定有效的 TIKTOK_USERNAME，僅啟動網頁與 Socket.io 伺服器。');
        return;
    }

    tiktokTv = new WebcastPushConnection(username, {
        processInitialData: true,
        enableExtendedGiftInfo: true,
    });

    tiktokTv
        .connect()
        .then((state) => {
            console.log(`已成功連線到直播間: ${state.roomId} (@${username})`);
        })
        .catch((err) => {
            console.error(
                'TikTok 連線失敗（若目前未開播或帳號無直播屬正常現象）:',
                err && err.message ? err.message : err
            );
        });

    tiktokTv.on('gift', (data) => {
        if (data.giftType === 1 && !data.repeatEnd) {
            return;
        }

        const repeatCount = Number(data.repeatCount) || 1;
        const diamondCount = Number(data.diamondCount) || 1;

        const giftData = {
            username: data.uniqueId || 'anonymous',
            nickname: data.nickname || data.uniqueId || '觀眾',
            giftName: data.giftName || '禮物',
            diamondCount: diamondCount * repeatCount,
            repeatCount,
        };

        io.emit('tiktokGift', giftData);
    });

    tiktokTv.on('disconnected', () => {
        console.warn('與 TikTok 直播間連線中斷。');
    });

    tiktokTv.on('error', (err) => {
        console.error('TikTok 連線發生錯誤:', err && err.message ? err.message : err);
    });
}

io.on('connection', (socket) => {
    console.log(`前端畫面已連線: ${socket.id}`);

    // 支援前端或測試用事件觸發模擬送禮
    socket.on('testGift', (payload) => {
        io.emit('tiktokGift', {
            username: payload?.username || 'tester',
            nickname: payload?.nickname || '測試觀眾',
            giftName: payload?.giftName || '玫瑰',
            diamondCount: Number(payload?.diamondCount) || 1,
            repeatCount: 1,
        });
    });
});

startTikTokListener(tiktokUsername);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`伺服器執行中，Port: ${PORT}`);
});