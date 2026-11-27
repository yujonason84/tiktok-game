const express = require('express');
const http = require('http');
const {Server} = require('socket.io');
const {WebcastPushConnection} = require('tiktok-live-connector');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

//設定前端靜態檔案資料夾
app.use(express.static('public'));

//填入你要串聯的TikTok 直播主帳號(例如username)
const tiktokUsername = 'yrcuii0239';
const tiktokTv = new WebcastPushConnection(tiktokUsername);

tiktokTv.connect ().then(state => {
    console.log(`已成功連線到直播間: ${state.roomId}`);
}).catch(err => {
    console.error('連線失敗:', err);
});

//監聽禮物事件
tiktokTv.on('gift', (data) => {
    //當收到連續送禮（Combo）或禮物結束時觸發，避免重複計算
    if (data,giftType === 1&& !data.repeatEnd){
        return;
    }

    const giftData ={
        username: data.uniqueId,
        nickname: data.nickname,
        giftName: data.giftName,
        diamondCount: data.diamondCount * data.repeatCount, //計算總鑽石數量
    };

    //透過 WebSocket 廣播給所有前端網頁
    io.emit('gift', giftData);
});

server.listen(3000, () => {
    console.log('伺服器已啟動，監聽 http://localhost:3000');
});