const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const tiktokPkg = require('tiktok-live-connector');

const TikTokClient =
    tiktokPkg.TikTokLiveConnection ||
    tiktokPkg.WebcastPushConnection ||
    (tiktokPkg.default && (tiktokPkg.default.TikTokLiveConnection || tiktokPkg.default.WebcastPushConnection)) ||
    tiktokPkg;

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static('public'));

const tiktokUsername = process.env.TIKTOK_USERNAME || 'yrcuii0239';
const tiktokTv = new TikTokClient(tiktokUsername);

tiktokTv.connect().then(state => {
    console.log(`已成功連線到直播間: ${state.roomId || tiktokUsername}`);
}).catch(err => {
    console.error('TikTok 連線失敗（若目前未開播屬正常現象）:', err && err.message ? err.message : err);
});

// 1. 監聽觀眾留言（彈幕）
tiktokTv.on('chat', data => {
    io.emit('tiktokChat', {
        username: data.uniqueId || 'anonymous',
        nickname: data.nickname || data.uniqueId || '觀眾',
        comment: data.comment || '',
        avatar: data.profilePictureUrl || ''
    });
});

// 2. 監聽觀眾送禮（大加速／放招）
tiktokTv.on('gift', data => {
    if (data.giftType === 1 && !data.repeatEnd) {
        return;
    }
    const repeatCount = Number(data.repeatCount) || 1;
    const diamondCount = Number(data.diamondCount) || 1;
    io.emit('tiktokGift', {
        username: data.uniqueId || 'anonymous',
        nickname: data.nickname || data.uniqueId || '觀眾',
        giftName: data.giftName || '禮物',
        diamondCount: diamondCount * repeatCount
    });
});

// 3. 監聽觀眾按讚（小幅推進）
tiktokTv.on('like', data => {
    io.emit('tiktokLike', {
        username: data.uniqueId || 'anonymous',
        nickname: data.nickname || data.uniqueId || '觀眾',
        likeCount: Number(data.likeCount) || 1
    });
});

// 4. 前端模擬測試事件（方便未開播時測試彈幕與送禮）
io.on('connection', socket => {
    socket.on('simChat', payload => {
        io.emit('tiktokChat', {
            username: payload.username || 'player1',
            nickname: payload.nickname || '測試玩家',
            comment: payload.comment || '衝啊！',
            avatar: ''
        });
    });

    socket.on('simGift', payload => {
        io.emit('tiktokGift', {
            username: payload.username || 'player1',
            nickname: payload.nickname || '測試玩家',
            giftName: payload.giftName || '火箭',
            diamondCount: Number(payload.diamondCount) || 10
        });
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`彈幕遊戲伺服器執行中，Port: ${PORT}`);
});