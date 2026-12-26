# 綠鋼琴

手機版網頁播放器，播凱文柯恩《綠鋼琴》（In the Enchanted Garden, 1996），可安裝到桌面。

線上：https://meteorve.github.io/green-piano/

- `site/` 就是整個網站，純 HTML/CSS/JS，沒有 build。推上 `main` 後 GitHub Actions 自動發佈。
- 歌單在 `site/app.js` 最上面的 `SONGS`，影片都是 YouTube 官方頻道「Kevin Kern - Topic」的版本。
- 圖示重畫：`python3 icons.py`（需要 Pillow，字型用 macOS 內建宋體）。
- 本機預覽：`python3 -m http.server 8137 --directory site`

## 螢幕保護

播放中 60 秒沒碰（`SAVER_AFTER`）就全黑，只剩 200x200 的 YouTube 畫面一直飄，避免 OLED 烙印。第一下觸碰只恢復畫面，不會按到按鈕。YouTube 畫面不能遮也不能更小，所以用移動的方式處理。

## 不要踩

- 不能改放 claude.ai Artifact：它會擋 YouTube iframe 和 service worker。
- YouTube 規定播放器要看得到、至少 200x200、上面不能蓋任何東西，所以按鈕都在畫面外。
- 不要把 referrer 關掉，否則 YouTube 會報錯 153。
- 手機鎖屏後 YouTube 會停播，這是 YouTube 的限制，所以才有「螢幕不要關」。
- 官方影片只在 122 個國家／地區開放（含台灣、香港、日本、美國，不含中國大陸）。
