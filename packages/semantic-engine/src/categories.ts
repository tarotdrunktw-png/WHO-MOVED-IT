import {EXTRA_CATEGORY_WORDS} from './category-expansions';
import {BASE_WORDS,WORD_BANKS} from './lexicon';
import {PERSONAS,PERSONA_GROUPS,personaGroup,SPIRIT_CASES,PROFILE_NAME_POOL,STORY_HINTS,STORY_WISHES,DEATH_EVENTS,DEATH_PLACES,FAMILY_POOL,COLOR_POOL,FOOD_POOL,HOBBY_POOL,ANIMAL_POOL} from '../../spirit-ai/src/profile';
// Curated Traditional Chinese vocabulary. Every candidate is public and independent of the actual secret case.
const lists = [
 ['基本','是 否 男 女 不知 勿問 可能 無 好 不好 可以 不行 不必 需要 不要 願意 不願 不肯 明白 不懂 清楚 模糊 確定 不確定 真的 假的 正確 錯誤 沒錯 不是 當然 也許 已經 尚未 還沒 曾經 從未 一定 或許 大概 差不多 不清楚 不知道 不記得 忘了 有 沒有 存在 不存在 完全 部分 一些 全部 一點 很多 很少 足夠 不足 太多 太少 只有 還有 另外 同樣 不同 不是我 是我 我知道 我叫 我是 我死於 我住在 我喜歡 我害怕 我想 請說 請問 等等 等一下 再一次 不再 結束 開始 原因 結果 事實 真相 證據 謊言 秘密 答案 問題 猜猜 說謊 相信 不信 不要相信 不能說 不能回答 沒有線索 不確定 還沒結束 到此為止 再問一次 只是故事'],
 ['代稱','我 你 他 她 它 我們 你們 他們 她們 它們 自己 本人 對方 某人 那人 此人 誰 何人 別人 眾人 大家 所有人 每個人 任何人 無人 有人 沒人 兩人 一人 三人 四人 幾人 其中 彼此 這個 那個 哪個 這些 那些 某個人 那位 這位 某位 那些人 這些人 這裡 那裡 何處 此處 彼處 這件 那件 某件 這次 那次 此時 那時 以前 以後 彼時 如今 當時 當年 現在 任何 某些 每位 我自己 你自己 他自己 她自己 那個人 這個人 有個人 一個人 別的人 另一人 另一邊 有你 有我 只有我 只有你'],
 ['人物關係','家人 親人 父親 母親 爸爸 媽媽 爹 娘 爸 媽 阿爸 阿媽 爺爺 奶奶 外公 外婆 祖父 祖母 伯父 伯母 叔叔 嬸嬸 姑姑 舅舅 阿姨 姊姊 姐姐 妹妹 哥哥 弟弟 兄弟 姊妹 兒子 女兒 孩子 小孩 孫子 孫女 妻子 丈夫 太太 先生 伴侶 情人 戀人 愛人 前任 朋友 好友 摯友 同伴 夥伴 同學 同事 鄰居 客人 主人 老闆 店員 師父 徒弟 老師 學生 醫生 護士 病人 恩人 仇人 敵人 陌生人 路人 旅人 訪客 老人 少年 青年 少女 男孩 女孩 嬰兒 大人 故人 亡者 親戚 表哥 表姊 表弟 表妹 堂哥 堂姊 堂弟 堂妹 親生父母 養父 養母 養子 養女 夫妻 未婚夫 未婚妻 新郎 新娘 兄長 長輩 晚輩 親友 救命恩人 證人 目擊者 倖存者 受害者 知情者 嫌疑人 守門人 過客 童年玩伴'],
 ['情緒','開心 快樂 高興 喜悅 幸福 興奮 歡喜 愉快 安心 放心 平靜 平和 舒服 感動 感謝 滿足 欣慰 期待 希望 好奇 驚喜 驚訝 害怕 恐懼 驚恐 驚慌 不安 緊張 焦慮 擔心 憂慮 憂鬱 悲傷 悲哀 傷心 難過 哀傷 心碎 絕望 失望 沮喪 無助 無奈 孤單 孤獨 寂寞 思念 想念 懷念 不捨 留戀 遺憾 後悔 愧疚 內疚 自責 羞愧 羞恥 害羞 尷尬 生氣 憤怒 怒火 怨恨 憎恨 仇恨 厭惡 討厭 嫉妒 羨慕 不滿 不甘 委屈 痛苦 苦悶 煩躁 厭煩 不耐 冷漠 麻木 困惑 迷惘 疑惑 多疑 猜疑 信任 戒備 敵意 善意 敬畏 尊敬 崇拜 溫柔 慈悲 同情 憐憫 愛意 恨意 惡意 真心 假意 欣賞 迷戀 痴迷 懷疑 震驚 驚嚇 恍惚 冷靜 失落 哭泣 流淚 微笑 大笑 不快 不恨 怕 怨 恨 愛 喜 悲 怒 驚 思 念 慌 哀'],
 ['動作','走 跑 跳 爬 飛 游 站 坐 躺 睡 醒 吃 喝 看 聽 說 問 答 想 等 找 追 躲 藏 拿 放 抱 拉 推 扶 拍 打 敲 摸 抓 握 揮 開 關 進 出 上 下 來 去 回 停 留 逃 救 哭 笑 唱 讀 寫 畫 煮 洗 買 賣 借 還 尋找 等待 離開 靠近 遠離 走近 走開 回頭 轉身 回來 返鄉 回家 出海 逃跑 逃離 躲避 隱藏 藏起 收起 取回 找回 尋回 尋到 找到 遺失 忘記 記住 想起 回憶 遺忘 提醒 告知 告訴 解釋 證明 聆聽 看見 聽見 聽到 觀察 注視 看著 說話 回答 提問 追問 呼喚 召喚 呼救 幫忙 幫助 救援 救我 保護 守護 陪伴 擁抱 安慰 道歉 原諒 和解 感謝 祈求 祈禱 許願 拒絕 同意 答應 交換 欺騙 背叛 復仇 償還 放下 放手 拾起 拿走 帶走 交還 交給 寄出 送出 留下 留住 完成 繼續 停下 閉眼 睜眼 閉嘴 推開 推我 拉住 跌倒 失足 落水 墜落 失蹤 逃出 赴約 見面 道別 演奏 拍攝 閱讀 照護 工作 修理 創作 收藏 收拾 打開 關上 進入 出去 放回 等我 陪我 帶我 幫我 不要走 別走 找我 救人 追趕 跟隨 觸碰 摔倒 挽留 保佑 祝福 解脫'],
 ['物件','鏡子 戒指 玉佩 照片 相片 梳子 衣服 紅線 雨傘 手錶 懷錶 信件 房門 鑰匙 書本 玩具 蠟燭 電話 木箱 木盒 鞋子 項鍊 香爐 剪刀 杯子 時鐘 紙張 日記 窗戶 棉被 花瓶 燈籠 手帕 車票 羅盤 筆記本 相機 茶杯 樂譜 書包 錢包 皮包 錢幣 紙鈔 硬幣 手環 耳環 耳墜 髮夾 髮帶 髮簪 眼鏡 帽子 外套 制服 裙子 褲子 長袍 手套 圍巾 襪子 護符 符紙 符咒 木牌 神像 牌位 骨灰罈 棺木 墓碑 碟子 碗 盤子 筷子 湯匙 茶壺 水壺 水杯 酒瓶 瓶子 水桶 臉盆 鐵鍋 火柴 打火機 油燈 提燈 手電筒 電池 電線 收音機 唱片 留聲機 錄音帶 錄音機 電視 電腦 手機 文件 地圖 報紙 雜誌 信封 郵票 明信片 照相簿 畫冊 鉛筆 毛筆 鋼筆 原子筆 橡皮擦 尺 針 線 布 針線 針筒 藥瓶 藥包 藥片 藥膏 繃帶 口罩 剪報 箱子 抽屜 櫃子 桌子 椅子 床 沙發 門鎖 窗簾 門簾 門牌 梯子 繩子 鐵鏈 鐵釘 木板 石頭 磚塊 玻璃 碎片 沙土 泥土 雨衣 行李 行李箱 扇子 紙扇 笛子 琴 小提琴 鋼琴 吉他 鼓 鐘 鈴 鈴鐺 鐘錶 手杖 拐杖 魚竿 漁網 船槳 船錨 竹籃 籃子 花束 花圈 花瓣 樹葉 種子 糖果 娃娃 布偶 紙鶴 風箏 彈珠 木馬 積木 拼圖 風鈴 鏡框 畫框 保險箱 機票 車鑰匙 身分證 口琴 牙刷 香皂 毛巾 牙膏 手提袋 紙袋 布袋 手提箱 線軸 縫紉機'],
 ['地點','河邊 河岸 河堤 河岸老屋 老屋 老街 老街店舖 山區醫院 舊車站 市場巷口 山村工坊 舊圖書館 海邊漁港 山城學校 山間步道 巷內茶館 河堤舞台 醫院 學校 家裡 家中 家門 家外 森林 山上 山下 井底 廟裡 廟宇 房間 客廳 廚房 浴室 廁所 臥室 書房 產房 病房 手術室 急診室 診所 橋下 橋上 地下室 地下 走廊 海邊 海上 海底 海港 港口 漁港 墓園 墓地 墳墓 車站 火車站 公車站 捷運站 月台 街道 巷口 巷弄 小巷 村莊 山村 城鎮 都市 鄉下 城市 屋頂 門外 門內 窗邊 窗外 門口 樓梯 樓上 樓下 梯間 電梯 庭院 花園 公園 市場 夜市 商店 店舖 茶館 花店 工坊 工廠 倉庫 辦公室 圖書館 教室 操場 校舍 禮堂 舞台 劇院 戲院 電影院 湖邊 湖底 池塘 水庫 水井 水中 溪邊 溪谷 隧道 山洞 洞穴 田野 稻田 農田 農場 樹林 草地 草原 山谷 山頂 山腳 懸崖 高處 低處 遠方 附近 角落 入口 出口 路口 岔路 十字路口 馬路 公路 鐵路 鐵道 高速公路 天橋 地道 堤防 防空洞 寺院 教堂 神社 祠堂 靈堂 殯儀館 火葬場 醫務室 休息室 候車室 候診室 會議室 旅館 飯店 民宿 餐廳 旅社 旅途 故鄉 異鄉 故地 舊地 前方 後方 另一邊 左邊 右邊 身後 眼前 近處 某個地方 就在這裡'],
 ['形容詞','冰冷 溫暖 可怕 安靜 黑暗 明亮 遙遠 模糊 漂亮 孤獨 熟悉 陌生 沉重 輕柔 破碎 完整 狹窄 空曠 潮濕 乾燥 古老 年輕 無聲 鮮紅 蒼白 悲慘 危險 安全 奇怪 神秘 柔軟 堅硬 光滑 粗糙 尖銳 鈍重 冰涼 炎熱 寒冷 溫熱 涼爽 濕冷 陰冷 陰暗 昏暗 漆黑 透明 清澈 混濁 朦朧 清楚 鮮明 黯淡 明暗 緩慢 快速 急促 平穩 顫抖 搖晃 劇烈 微弱 強烈 無力 有力 寬闊 狹小 深邃 淺薄 深 淺 大 小 高 低 長 短 多 少 重 輕 厚 薄 圓 方 直 彎 舊 新 乾 濕 黑 白 紅 橙 黃 綠 藍 紫 灰 粉 金 銀 灰白 深紅 暗紅 深藍 淡黃 慘白 烏黑 血紅 金色 銀色 白色 黑色 紅色 藍色 綠色 紫色 黃色 棕色 褐色 甜 苦 酸 辣 鹹 香 臭 甜美 苦澀 酸楚 清香 芳香 刺鼻 霉味 腐朽 陳舊 破舊 老舊 失修 整齊 凌亂 乾淨 骯髒 平凡 特別 稀有 常見 普通 重要 珍貴 無價 廉價 真實 虛假 虛幻 真切 明確 隱晦 直接 間接 善良 邪惡 誠實 狡猾 慈祥 兇狠 暴躁 溫和 親切 冷淡 驕傲 謙虛 天真 理性 混亂 沉默 寂靜 嘈雜 熱鬧 荒涼 空虛 死寂 孤寂 照常 異常'],
 ['時間日期','昨天 今天 明天 前天 後天 今晚 昨晚 明晚 今早 早上 中午 下午 傍晚 晚上 深夜 午夜 清晨 黃昏 黎明 拂曉 夜半 半夜 日出 日落 日暮 夕陽 月夜 早晨 晨間 夜間 白天 夜晚 此刻 當下 現在 如今 從前 以前 過去 未來 以後 曾經 當年 那年 當時 那時 剛才 稍後 等會 立刻 馬上 很快 很晚 很早 很久 很久了 多年以前 一開始 最後 某個時候 一瞬間 一會兒 永遠 從此 片刻 瞬間 時間 時刻 日期 年代 年份 年 月 日 時 分 秒 週 星期 季 春天 夏天 秋天 冬天 春季 夏季 秋季 冬季 春雨 夏夜 秋風 冬雪 元旦 春節 除夕 清明 端午 中秋 七夕 冬至 生日 忌日 紀念日 過年 農曆 國曆 民國 以前 近期 童年 少年 青年 中年 晚年 一生 生前 死後 臨終 去年 今年 明年 上個月 下個月 上週 下週 每天 每晚 每年 每月 一天 兩天 三天 一年 兩年 十年 百年 千年 半年 一週 半夜 三更 一更 五更'],
 ['身體部位','頭 臉 眼 耳 鼻 口 手 腳 心 背 肩 腰 腹 胸 頸 腿 臂 膝 肘 眼睛 左眼 右眼 雙眼 眼皮 眼淚 眉毛 睫毛 額頭 頭髮 頭部 耳朵 左耳 右耳 鼻子 嘴巴 嘴唇 牙齒 舌頭 下巴 臉頰 面孔 面容 頸部 脖子 喉嚨 聲帶 肩膀 左肩 右肩 手臂 左手 右手 雙手 手指 指尖 指甲 手掌 手背 手腕 拳頭 胸口 胸膛 心臟 肺部 呼吸 腹部 肚子 胃 背部 脊椎 腰部 骨頭 骨骼 肌肉 皮膚 血液 血跡 傷口 疤痕 腳掌 腳趾 腳踝 左腳 右腳 大腿 小腿 膝蓋 關節 指紋 氣息 體溫 心跳 脈搏 影子 身體 肉身 遺體 屍體 靈魂 魂魄'],
 ['事件','意外 死亡 失蹤 背叛 遺失 約定 赴約 失約 道別 分離 離別 重逢 相遇 相識 相愛 分手 結婚 婚禮 生日 出生 葬禮 喪事 祭祀 告別 事故 車禍 交通意外 交通事故 工安意外 工安事故 地震 火災 水災 洪水 暴雨 雷雨 颱風 風暴 海難 海上事故 溺水 淹死 溺斃 落水溺亡 墜落 墜落意外 墜落事故 崩塌 倒塌 坍方 山崩 土石流 疾病 病逝 病死 發燒 重病 住院 受傷 昏迷 急救 救援 救命 失火 火災身亡 火災死亡 逃生 被困 迷路 失去 失聯 失散 走失 遠行 返鄉 出海 離家 搬家 移居 旅行 遷徙 送信 收信 寄信 回信 傳話 留言 通知 尋人 找人 尋物 找物 尋寶 遺物 贈禮 收禮 交換 借用 歸還 收藏 封存 發現 揭曉 隱瞞 保密 欺騙 說謊 承諾 失信 爭執 吵架 和解 誤會 報復 復仇 報恩 救助 保護 遺憾 執念 夢境 噩夢 記憶 回憶 記憶碎片 遺忘 真相 調查 線索 證詞 證據 目擊 作證 指認 公審 驅逐 放逐 獻祭 儀式 召喚 通靈 失控 歸來 沉睡 覺醒 演出 演奏 創作 修理 拍攝 值班 上課 放學 畢業 下班 上班 退休 工作 聚會 散場'],
 ['職業身分','裁縫 鐘錶匠 護士 學生 花店店主 木匠 圖書館員 漁夫 教師 攝影師 茶館店主 樂手 醫師 醫生 藥師 護理師 照護員 牙醫 獸醫 助產士 教授 老師 校長 校工 保全 守衛 警察 消防員 救護員 軍人 士兵 軍官 船員 船長 水手 航海員 司機 車掌 車長 售票員 站務員 機師 空服員 送貨員 郵差 信差 商人 店主 老闆 店員 小販 攤販 商販 農夫 農民 園丁 花匠 漁民 獵人 牧人 工人 礦工 鐵匠 石匠 泥水匠 木工 油漆工 水電工 修理工 工程師 技術員 機械師 電工 學徒 廚師 廚工 廚娘 麵包師 點心師 服務生 茶師 茶商 理髮師 美髮師 美容師 裁衣師 繡工 紡織工 洗衣工 清潔員 管家 傭人 作家 詩人 記者 編輯 出版商 印刷工 畫家 插畫家 雕刻家 藝術家 音樂家 作曲家 歌手 演員 舞者 戲子 說書人 演奏家 琴師 樂師 導演 攝影師 助理 秘書 會計 律師 法官 檢察官 公務員 職員 銀行員 研究員 學者 科學家 醫學家 圖書館員 管理員 守墓人 殯葬師 法師 道士 僧人 尼姑 牧師 神父 祭司 靈媒 占卜師 旅人 流浪者 無業 退休者 店舖主人 學童 孩童 少年 青年 老人 母親 父親 亡者 故人 訪客 無名者'],
 ['靈異','靈體 靈魂 執念 怨念 冤魂 輪迴 前世 來生 獻祭 亡者 幽靈 詛咒 符咒 冥界 陰間 夢境 黑影 鬼魂 召喚 通靈 往生 解脫 宿命 因果 報應 魂魄 亡靈 幻影 鬼影 消失 重生 陰影 魂 鬼 靈 陰 陽 陰陽 鬼神 神明 守護靈 地縛靈 殘魂 遊魂 孤魂 野鬼 怨靈 善靈 惡靈 祭品 供品 香火 香爐 紙錢 符紙 護符 法器 法陣 結界 封印 禁忌 儀式 祭壇 供桌 神壇 牌位 靈堂 墓碑 墳墓 墓地 黃泉 奈何橋 冥府 彼岸 轉世 投胎 超渡 超度 安息 歸去 返魂 還魂 附身 附體 上身 驅靈 放逐 驅逐 驅魔 消散 靈異 幻覺 低語 回音 腳步 敲門 呼吸 鐘聲 風聲 哭聲 笑聲 歌聲 聲音 寂靜 異象 徵兆 預兆 靈視 靈感 感應 磁場 氣息 寒意 陰氣 怨氣 殺氣 怒氣 鬼火 燭光 燭火 月光 影子 命運 秘密 真相 無名者 故人 記憶 殘念 心願 餘願 魂歸 故事'],
 ['數字方向','零 〇 一 二 兩 三 四 五 六 七 八 九 十 百 千 萬 億 半 東 南 西 北 東北 東南 西北 西南 左 右 上 下 前 後 中 內 外 左邊 右邊 前方 後方 上方 下方 中間 裡面 外面 內部 外部 這邊 那邊 另一邊 正面 背面 對面 旁邊 側面 附近 遠方 近處 深處 高處 低處 頂部 底部 入口 出口 直走 左轉 右轉 回頭 向上 向下 向前 向後 順時針 逆時針 第一 第二 第三 第四 第五 第六 第七 第八 第九 第十 次數 一次 兩次 三次 一半 一點 半個 一個 兩個 三個 四個 五個 六個 幾個 多少 數字 年 月 日 歲 時 分 秒'],
 ['人名單字','阿 小 大 老 林 陳 吳 許 張 李 周 王 黃 蔡 鄭 謝 劉 楊 洪 郭 葉 曾 蘇 莊 呂 何 賴 江 蕭 羅 鄧 丁 鍾 彭 方 宋 杜 梁 徐 孫 高 胡 朱 馬 余 潘 賴 魏 姚 盧 韓 唐 汪 沈 莫 侯 陸 秦 戴 孟 石 金 夏 安 白 宗 顏 施 藍 蘭 婉 兒 若 晴 靜 宜 素 秋 梅 映 雪 玉 雅 文 曉 雲 清 荷 明 珠 月 志 遠 德 建 成 子 良 永 景 山 承 恩 俊 河 福 春 芳 美 香 淑 惠 慧 真 慈 欣 佳 琳 瑩 琪 怡 君 瑋 心 夢 憶 穎 玲 華 雯 婷 珊 璇 琴 蓉 霞 珍 芳 蓮 芷 芸 薇 萱 彤 彥 宇 宏 偉 傑 仁 義 信 勇 豪 剛 強 凱 龍 祥 瑞 榮 安 平 康 健 達 興 盛 賢 斌 博 立 國 家 民 世 天 光 星 海 江 松 竹 梅 風 雨 水 火 木 土 日 夜 夢 愛 恨 思 念 生 死'],
 ['日常用語','謝謝 感謝 對不起 抱歉 不客氣 沒關係 請問 請說 請幫我 你好 早安 午安 晚安 再見 保重 小心 放心 別怕 別哭 別急 不要怕 不要哭 不要急 不用怕 不用謝 沒事 沒問題 好啊 好吧 可以啊 不可以 不用了 不知道 不記得 不明白 我明白 我知道 我想 我願意 我不願 我害怕 我怕 我懂 我不懂 我來了 我走了 回來了 沒回來 還在 仍在 不在 不見了 找不到 找到了 等一下 等我一下 一會兒 慢慢來 快一點 等一等 先等等 先聽我 請等我 相信我 不相信 聽我的 看著我 看那邊 看這裡 告訴我 問我吧 再說一次 再問一次 說清楚 說下去 繼續說 你知道嗎 你覺得呢 為什麼 怎麼了 怎麼辦 是什麼 是誰 在哪裡 什麼時候 到哪裡 怎麼會 不可能 有可能 沒有錯 不一定 當然可以 當然不是 我餓了 我渴了 我累了 好累 好冷 好熱 好痛 好苦 好怕 不舒服 想睡覺 想回家 想見你 想念你 想媽媽 想父親 想家 想你 想他 想她 我在這裡 我不在 你來了 你走吧 不要走 快走 回家吧 再等等 別說了 不必了 夠了 算了 隨便 無所謂 與你無關 不關你事 不要相信 開玩笑 只是故事 到此為止 還沒結束'],
 ['特殊用語','救我 別走 有人在看 幫我 找我 帶我走 帶我回家 陪陪我 等等我 不要離開 放過我 原諒我 聽我說 幫我找 找回玉佩 交還懷錶 送出信件 向父親 道別 再見女兒 完成木盒 尋回日記 告知兒子 真相 交還筆記 本 留下最後 照片 與妹妹 和解 完成演奏 別回頭 回頭看 看身後 看門口 看窗外 別靠近 別碰我 別碰它 別出聲 別說話 閉上眼睛 睜開眼睛 不要轉身 不要回頭 不要靠近 不要相信 不要打開 不要進去 不要出去 他在這裡 她在這裡 它在這裡 他在門外 門外有人 有人在等 有人來了 有人走了 我還在等 我不能走 無法離開 不能離開 不能說 不願說 不敢說 不想說 不要再問 別問我 我不記得 記憶模糊 記得一些 忘了一切 我記得 我忘了 你猜 猜猜看 誰知道 你知道嗎 你先回答 交換秘密 秘密未解 事情未了 尚未完成 找到真相 回去吧 快離開 離開這裡 留在這裡 我在等你 我在等他 還沒找到 不敢回去 走不出去 遺失之物 最後一面 最後一句 最後一次 最後照片 一個約定 未寄出信 未赴之約 失去家人 想念家人 告別家人 沒人救我 無人救我 我想回家 我想安息 請讓我走 讓我離開 別再打擾 不要傷害 不必害怕 我不恨你 我原諒你 我需要你 我相信你 我不信你 你在說謊 他在說謊 真相未明 幫我完成 重新開始 到此為止']
] as const;
export const CATEGORIES=lists.map(([name])=>name);
const clean=(s:string)=>s.trim().normalize('NFC');
const allowed=(s:string)=>/^[\p{Script=Han}]{1,4}$/u.test(s)&&!['重述','續言','止語','送仙'].includes(s);
const sets=lists.map(([,s])=>new Set(s.split(/\s+/).map(clean).filter(allowed)));
function add(cat:number,word:string){word=clean(word);if(allowed(word))sets[cat].add(word);else if(/^[\p{Script=Han}]+$/u.test(word))for(let i=0;i<word.length;i+=4)add(cat,word.slice(i,i+4));}
// Reserve every possible answer candidate, not merely this round's secret answer.
for(let i=0;i<sets.length;i++)for(const w of EXTRA_CATEGORY_WORDS[i]??[])if(allowed(w))sets[i].add(w);
const common=lists.map(([,words])=>new Set<string>(words.split(/\s+/).filter(allowed)));
const essential=sets.map(()=>new Set<string>());
function reserve(cat:number,word:string){word=clean(word);if(allowed(word)){sets[cat].add(word);essential[cat].add(word);}else if(/^[\p{Script=Han}]+$/u.test(word)){for(let i=0;i<word.length;i+=4)reserve(cat,word.slice(i,i+4));}}
for(const c of SPIRIT_CASES){for(const [key,cat] of [['job',11],['place',6],['death',10],['object',5],['relation',2],['fear',3],['like',5],['wish',16]] as const)reserve(cat,c[key]);}
for(const w of STORY_WISHES)reserve(16,w);
for(const w of Object.values(DEATH_EVENTS).flat())reserve(10,w);
for(const w of DEATH_PLACES)reserve(6,w);
for(const w of FAMILY_POOL)reserve(2,w);
for(const w of COLOR_POOL)reserve(7,w);
// Response vocabulary is guaranteed for both humans and the system in all modes.
for(const [cat,words] of [[15,'都好看 各有特色 看不見 不比較 願意聊 不想聊 都可以 你們都好 好有趣 還好 開玩笑 沒關係 不介意 不知道'],[16,'你猜 不想回答 無可奉告 不關我事 問別的 不便回答 沒有偏好 不好說 別鬧 不要比較'],[3,'信任 不信任 喜歡 不喜歡 好奇 開心 平靜 害怕 生氣']] as const)for(const w of words.split(' '))reserve(cat,w);

for(const [cat,words] of [[0,'別回頭 看身後 我還在等 有人在看 不要相信 門外有人 我記得 秘密 還沒結束 誰知道 有人來了 別出聲 等等我 請說清楚 再問一次 姓名 年齡 死因 職業 之前說 你問過 知道 不知道 不願說 不敢說 不想說 記不清 記得 忘了 有 沒有 好 還沒 願意 不願 不是 不確定'],[15,'謝謝 對不起 你好 放心 別怕 夠了 不必'],[16,'幫我 無可奉告 說慢一點 問清楚些 一次一題 我不清楚 不關我事'],[3,'憤怒 害怕 思念 孤單 平靜'],[4,'找回 交還 失足 落水 出海 返鄉 工作 受傷'],[10,'意外 疾病 往事 約定 回憶 紀念 離世'],[2,'家人 親人 朋友'] ] as const)for(const w of words.split(' '))reserve(cat,w);
for(const w of ['已婚','有伴侶','單身'])reserve(2,w);
for(const w of [...FOOD_POOL,...ANIMAL_POOL])reserve(5,w);
for(const w of HOBBY_POOL)reserve(4,w);
for(const w of ['聊聊','在這裡','慢慢說','我願意','可以啊','不客氣','還在等','想回家','比較喜歡'])reserve(15,w);
for(const w of ['問我吧','想說','生前','抱歉','約定'])reserve(15,w);
for(const p of PERSONAS){add(7,p.traits.split('、')[0]);reserve(7,p.name);for(const w of p.words)reserve(3,w);}
const publicNames=new Set(PROFILE_NAME_POOL);sets[14]=new Set([...publicNames,...sets[14]]);for(const name of publicNames)for(const char of name)reserve(14,char);
for(const words of WORD_BANKS)for(const word of words){const i=sets.findIndex(s=>s.has(word));reserve(i<0?16:i,word);}
export const CATEGORY_WORDS:readonly (readonly string[])[]=sets.map(s=>Object.freeze([...s]));
export const CATEGORY_BANK_BASE=100;
export const CATEGORY_MAX_PAGES=3;
export const CATEGORY_MAX_CELLS=48;
export type PublicDeck={version:6;seed:number;persona:number;story:number;focus:readonly string[]};
export function validDeck(p:unknown):p is PublicDeck{const d=p as PublicDeck;return !!d&&d.version===6&&Number.isInteger(d.seed)&&d.seed>=0&&d.seed<=0xffffffff&&Number.isInteger(d.persona)&&d.persona>=0&&d.persona<PERSONA_GROUPS.length&&Number.isInteger(d.story)&&d.story>=0&&d.story<STORY_HINTS.length&&Array.isArray(d.focus)&&d.focus.length<=8&&d.focus.every(w=>typeof w==='string'&&allowed(w));}
export function hashText(s:string){let h=2166136261;for(const c of s){h=Math.imul(h^c.charCodeAt(0),16777619);}h=Math.imul(h^(h>>>16),0x85ebca6b);h=Math.imul(h^(h>>>13),0xc2b2ae35);return (h^(h>>>16))>>>0;}
/** All inputs are public. Weight broad public clue/personality groups, not secret facts. */
export function makePublicDeck(question:string,traits:string,turnKey:string,clue:string=''):PublicDeck{const persona=personaGroup(traits),story=Math.max(0,STORY_HINTS.findIndex(x=>x===clue));const q=question.normalize('NFKC');const focus=[...new Set(CATEGORY_WORDS.flat().filter(w=>w.length>=2&&q.includes(w)))].sort((a,b)=>b.length-a.length||(a<b?-1:a>b?1:0)).slice(0,8);return {version:6,seed:hashText(turnKey+'|'+q+'|'+persona+'|'+story),persona,story,focus};}
export function visibleWordCount(cat:number){const n=CATEGORY_WORDS[cat]?.length??0;return Math.min(n,CATEGORY_MAX_CELLS*CATEGORY_MAX_PAGES,Math.max(essential[cat]?.size??0,Math.ceil(n*.82)));}
export function pageCount(cat:number){return visibleWordCount(cat)>0?Math.min(3,Math.ceil(visibleWordCount(cat)/CATEGORY_MAX_CELLS)):0;}
export function categoryBank(cat:number,page:number){return CATEGORY_BANK_BASE+cat*3+page;}
export function decodeCategoryBank(bank:number){const n=bank-CATEGORY_BANK_BASE,cat=Math.floor(n/3),page=n%3;return Number.isInteger(bank)&&n>=0&&cat<CATEGORIES.length&&page<pageCount(cat)?{cat,page}:undefined;}
const storyWords=[['親人','紀念','尋找','遺失','家人'],['親人','約定','完成','等待','交還'],['故人','物品','遺失','尋找','思念'],['託付','交還','物品','約定','等待']] as const;
const personaWords=PERSONA_GROUPS.map(g=>g.members.flatMap(i=>[...PERSONAS[i].words,...PERSONAS[i].traits.split('、')]));
const deckCache=new WeakMap<PublicDeck,Map<number,readonly string[]>>();
export const SAMPLING_WEIGHTS=[.30,.25,.20,.15,.10] as const;
function matches(w:string,keys:readonly string[]){return keys.some(k=>w===k||(k.length>=2&&w.length>=2&&(w.includes(k)||k.includes(w))));}
function sampleCategory(deck:PublicDeck,cat:number):readonly string[]{let cache=deckCache.get(deck);if(!cache){cache=new Map();deckCache.set(deck,cache);}const old=cache.get(cat);if(old)return old;
 const words=CATEGORY_WORDS[cat],count=visibleWordCount(cat),chosen=new Set(essential[cat]);if(chosen.size>count)throw Error('Required vocabulary exceeds three pages');
 const pool=words.filter(w=>!chosen.has(w));const remaining=count-chosen.size;
 const ordered=pool.map(w=>({w,score:hashText(`${deck.seed}|${cat}|sample|${w}`)})).sort((a,b)=>a.score-b.score||(a.w<b.w?-1:a.w>b.w?1:0)).map(x=>x.w);
 const predicates=[(w:string)=>common[cat].has(w),(w:string)=>matches(w,personaWords[deck.persona]),(w:string)=>matches(w,storyWords[deck.story]),(w:string)=>matches(w,deck.focus),()=>true];
 // Weighted quotas apply to the optional pool after all possible factual answers are reserved.
 // Sparse groups redistribute unused quotas to the common random pool.
 for(let i=0;i<predicates.length;i++){let quota=Math.floor(remaining*SAMPLING_WEIGHTS[i]);for(const w of ordered){if(quota<=0||chosen.size>=count)break;if(!chosen.has(w)&&predicates[i](w)){chosen.add(w);quota--;}}}
 for(const w of ordered){if(chosen.size>=count)break;chosen.add(w);}
 const result=Object.freeze([...chosen].sort((a,b)=>hashText(`${deck.seed}|${cat}|layout|${a}`)-hashText(`${deck.seed}|${cat}|layout|${b}`)||(a<b?-1:a>b?1:0)));cache.set(cat,result);return result;
}
export function categoryPage(deck:PublicDeck,bank:number):readonly string[]{const d=decodeCategoryBank(bank);if(!d||!validDeck(deck))return [];const visible=sampleCategory(deck,d.cat),size=Math.ceil(visible.length/pageCount(d.cat));return visible.slice(d.page*size,(d.page+1)*size);}
export function bankForWord(deck:PublicDeck,word:string):number|undefined{for(let cat=0;cat<CATEGORIES.length;cat++){if(!CATEGORY_WORDS[cat].includes(word))continue;for(let page=0;page<pageCount(cat);page++){const bank=categoryBank(cat,page);if(categoryPage(deck,bank).includes(word))return bank;}}}
export function baseWord(word:string){return (BASE_WORDS as readonly string[]).includes(word)||/^[0-9]$/.test(word);}
