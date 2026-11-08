// 關卡資料：sets 是好幾組題目，每組是要依序打出的字串；make 則每次隨機產生一組
const pick = (pool, n) => Array.from({length: n}, () => pool[Math.floor(Math.random() * pool.length)]);
const SYMBOLS = '!@#$%&*()-_?/.,:'.split('');
const CAPS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

const LEVELS = [
  { id:'warm', title:'熱身：字母和數字', desc:'不用 Shift，先確認手指找得到鍵。',
    tip:'這一關都是直接按，不用 Shift。數字也可以按鍵盤右邊的數字鍵',
    sets:[
      ['cat','dog','amy05','tom12','ben2026','lily99'],
      ['sun','pig','kid05','mom88','art2020','zoo13'],
      ['bird','fish','joy07','bee21','cup2024','map45'],
      ['milk','tree','sam19','pen32','toy2025','book66'],
    ] },
  { id:'enter', title:'Enter 確定鍵', desc:'打完字按 Enter，才算送出。',
    tip:'Enter 在右手小指旁邊。登入、搜尋、送出都要按它；題目裡的 ↵ 就是 Enter',
    sets:[
      ['a↵','b↵','cat↵','dog↵','hi↵','ok↵'],
      ['amy↵','tom05↵','sun↵','pig↵','book↵','kid2026↵'],
      ['Amy↵','Tom@12↵','www.code.org↵','amy@gmail.com↵','Hi!↵'],
      ['a↵b↵','cat↵dog↵','1↵2↵3↵','Amy↵Tom↵','abc↵def↵ghi↵'],
    ] },
  { id:'caps', title:'大寫字母', desc:'按住 Shift，再按字母。',
    tip:'左手小指按住左邊 Shift，右手按字母',
    sets:[
      ['A','B','D','M','S','K','T','G','P'],
      ['C','E','F','H','J','L','N','Q','R'],
      ['U','V','W','X','Y','Z','I','O'],
      ['Z','A','Q','M','W','D','K','R','N','B'],
    ] },
  { id:'capslock', title:'Caps Lock 大寫鎖定', desc:'整串都要大寫時，按一下 Caps Lock 就不用一直按 Shift。', caps:true,
    tip:'按一下 Caps Lock，燈亮了才開始打；打完要再按一次關掉。開始前先確認燈是熄的',
    sets:[
      ['[Caps]','ABC','HELLO','TOM','[Caps]','abc','[Caps]','COOL','[Caps]'],
      ['[Caps]','AMY','BEN','[Caps]','lily','[Caps]','JACK','EMMA','[Caps]'],
      ['[Caps]','NEHS','CODE','[Caps]','nehs','[Caps]','TAIWAN','[Caps]','ok'],
      ['[Caps]','ABC123','HI','[Caps]','Abc','[Caps]','USA','[Caps]','done'],
    ] },
  { id:'dot-at', title:'句點和 @', desc:'句點直接按，@ 要用 Shift。',
    tip:'@ 在數字 2 的上面，要先按住 Shift',
    sets:[
      ['.','@','.','@','@','.','@'],
      ['a.b','x@y','m.n','p@q','c.d','e@f'],
      ['1.5','2@3','a.1','b@2','3.4','9@9'],
      ['@@','..','@.@','.@.','a@b.c','x.y@z'],
    ] },
  { id:'num-sym', title:'數字上面的符號', desc:'! # $ % & 都在數字鍵上面。',
    tip:'每顆數字鍵有兩個字，上面那個要 Shift',
    sets:[
      ['!','#','$','%','&','!','#','$','%','&'],
      ['$','%','!','&','#','@','$','!'],
      ['!!','##','$$','%%','&&','!#','$%','&!'],
      ['1!','2@','3#','4$','5%','7&','a!','b#'],
    ] },
  { id:'paren', title:'括號和星星', desc:'* ( ) ^ 也是數字鍵上面的符號。',
    tip:'括號在 9 和 0 的上面',
    sets:[
      ['*','(',')','^','()','(*)','*'],
      ['(',')','*','^','(a)','(1)','*2'],
      ['()','(*)','^^','2*3','(5)','a*b','(ab)'],
      ['(1*2)','(a)(b)','2^3','*(*)','(x)','x^2','a*(b)'],
    ] },
  { id:'punc', title:'橫線、問號、斜線', desc:'有的要 Shift，有的不用，要看清楚。',
    tip:'? 和 _ 要 Shift；/ 、 , 、 - 直接按',
    sets:[
      ['-','_','?','/',',','a-b','a_b','what?','x/y'],
      ['/','?','_','-',',','a/b','x-y','how?','m_n'],
      ['1-2','3/4','a,b','why?','no_','who?','5/6','y-n'],
      ['a-b-c','1/2/3','x_y_z','ok?','yes,no','a?b','c/d/e','m-n'],
    ] },
  { id:'names', title:'大寫開頭的名字', desc:'第一個字大寫，後面小寫。',
    tip:'只有第一個字母要 Shift，打完就放開',
    sets:[
      ['Amy','Tom','Lily','Ben','Jack','Emma','Leo','Kevin'],
      ['Mary','John','Anna','Tina','Eric','Nick','Sam','Rose'],
      ['Alice','Peter','Susan','David','Cindy','Henry','Judy','Mike'],
      ['Taiwan','Pingtung','Jason','Nancy','Grace','Oscar','Penny','Dino'],
    ] },
  { id:'email', title:'電子郵件', desc:'登入 Google 會用到 @ 和句點。',
    tip:'@ 要 Shift，句點直接按',
    sets:[
      ['amy@gmail.com','tom@nehs.edu','ben05@gmail.com','lily@mail.com','jack@nehs.edu'],
      ['mary@gmail.com','john@nehs.edu','anna99@gmail.com','eric@mail.com','sam@nehs.edu'],
      ['a1@gmail.com','b2@nehs.edu','c3@mail.com','d4@gmail.com','e5@nehs.edu'],
      ['abc@gmail.com','my.name@gmail.com','tom.lee@nehs.edu','kid2026@mail.com','amy@nehs.ptc.edu.tw'],
    ] },
  { id:'url', title:'網址', desc:'www、點、斜線、冒號。',
    tip:'冒號 : 在 L 旁邊那顆，要 Shift',
    sets:[
      ['www.code.org','www.google.com','www.moe.edu.tw','https://code.org','https://www.google.com'],
      ['www.moe.gov.tw','www.youtube.com','code.org','https://studio.code.org','www.nehs.ptc.edu.tw'],
      ['https://google.com','www.yahoo.com.tw','https://www.moe.edu.tw','www.pts.org.tw','https://contest.hlc.edu.tw'],
      ['https://classroom.google.com','https://accounts.google.com','www.cloud.edu.tw','https://adl.edu.tw','https://www.wikipedia.org'],
    ] },
  { id:'pwd', title:'密碼練習', desc:'大寫、小寫、數字和符號混在一起。',
    tip:'這是練習用的假密碼，不要拿去真的登入',
    sets:[
      ['Amy#05','Tom@12','Ben!2026','Lily$88','Jack&7','Emma*10'],
      ['Mary#12','John@34','Anna!56','Eric$78','Nick&9','Rose*01'],
      ['abC#123','xyZ@456','Pqr!789','kLm$321','Dog&88','Cat*66'],
      ['Ab#1234','Gm@2026','Sun!pig5','IceCream$5','Hello!99','Tiger#07'],
    ] },
  { id:'mix', title:'綜合挑戰', desc:'每次題目都不一樣。',
    tip:'自己判斷：這個字要不要 Shift？',
    make:() => [...pick(SYMBOLS, 5), ...pick(CAPS, 3), ...pick(['Amy@12','Tom#05','A.b','x!y','Hi!','Go?'], 2)] },
  { id:'free', title:'自由練習', desc:'隨機出題，一輪 12 題，想玩幾輪都可以。',
    tip:'試試看把「鍵盤提示」關掉',
    make:() => [...pick(SYMBOLS, 6), ...pick(CAPS, 3), ...pick(['a@b','Q&A','#1','$5','50%','(ok)'], 3)] },
];

// 五分鐘打字挑戰（適性測驗）：題目從上面各關（第 1～12 關）抽，每個人起點依自己的練習紀錄，
// 考試中答得順就往上一關、卡住就往下一關。沒有鍵盤提示，成績送到試算表「適性測驗」。
const TEST = {
  id:'quiz', title:'五分鐘打字挑戰',
  desc:'老師說開始再按。題目會跟著你的程度變，五分鐘內盡量多打，越多越好！',
  minutes:5,
  skipAfter:20,   // 一題卡超過幾秒，出現「跳過」按鈕
};
