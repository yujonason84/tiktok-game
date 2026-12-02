const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static('public'));

const tiktokUsername = process.env.TIKTOK_USERNAME || 'yrcuii0239';

// 捕捉未處理的 Promise 拒絕與例外，避免單一連線錯誤導致整個 Web Service 崩潰
process.on('unhandledRejection', (reason) => {
    console.error('[unhandledRejection]:', reason && reason.message ? reason.message : reason);
});

process.on('uncaughtException', (err) => {
    console.error('[uncaughtException]:', err && err.message ? err.message : err);
});

function initTikTokConnector(username) {
    try {
        const tiktokPkg = require('tiktok-live-connector');
        const TikTokClient =
            tiktokPkg.TikTokLiveConnection ||
            tiktokPkg.WebcastPushConnection ||
            (tiktokPkg.default &&
                (tiktokPkg.default.TikTokLiveConnection || tiktokPkg.default.WebcastPushConnection)) ||
            (typeof tiktokPkg === 'function' ? tiktokPkg : null);

        if (!TikTokClient) {
            console.warn('找不到可用的 TikTok 連線建構函式，目前以純彈幕模擬/Socket模式執行。');
            return;
        }

        const connection = new TikTokClient(username);

        connection
            .connect()
            .then((state) => {
                console.log(`已成功連線到 TikTok 直播間: ${(state && state.roomId) || username}`);
            })
            .catch((err) => {
                console.error(
                    'TikTok 連線失敗（未開播或雲端 IP 限制時屬常見狀況）:',
                    err && err.message ? err.message : err
                );
            });

        if (typeof connection.on === 'function') {
            connection.on('chat', (data) => {
                if (!data) return;
                io.emit('tiktokChat', {
                    username: data.uniqueId || 'anonymous',
                    nickname: data.nickname || data.uniqueId || '觀眾',
                    comment: data.comment || '',
                    avatar: data.profilePictureUrl || ''
                });
            });

            connection.on('gift', (data) => {
                if (!data) return;
                if (data.giftType === 1 && !data.repeatEnd) return;
                const repeatCount = Number(data.repeatCount) || 1;
                const diamondCount = Number(data.diamondCount) || 1;
                io.emit('tiktokGift', {
                    username: data.uniqueId || 'anonymous',
                    nickname: data.nickname || data.uniqueId || '觀眾',
                    giftName: data.giftName || '禮物',
                    diamondCount: diamondCount * repeatCount
                });
            });

            connection.on('like', (data) => {
                if (!data) return;
                io.emit('tiktokLike', {
                    username: data.uniqueId || 'anonymous',
                    nickname: data.nickname || data.uniqueId || '觀眾',
                    likeCount: Number(data.likeCount) || 1
                });
            });

            connection.on('error', (err) => {
                console.error('[TikTok Event Error]:', err && err.message ? err.message : err);
            });
        }
    } catch (err) {
        console.error('初始化 tiktok-live-connector 失敗:', err && err.message ? err.message : err);
    }
}

io.on('connection', (socket) => {
    socket.on('simChat', (payload = {}) => {
        io.emit('tiktokChat', {
            username: payload.username || 'player1',
            nickname: payload.nickname || '測試玩家',
            comment: payload.comment || '衝啊！',
            avatar: ''
        });
    });

    socket.on('simGift', (payload = {}) => {
        io.emit('tiktokGift', {
            username: payload.username || 'player1',
            nickname: payload.nickname || '測試玩家',
            giftName: payload.giftName || '火箭',
            diamondCount: Number(payload.diamondCount) || 10
        });
    });
});

initTikTokConnector(tiktokUsername);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`彈幕遊戲伺服器執行中，Port: ${PORT}`);
});
