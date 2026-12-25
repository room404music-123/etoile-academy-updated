(() => {
'use strict';
const $ = id => document.getElementById(id);
const SAVE_KEY = 'etoile-academy-rebuild-save-v1';
const ACTIVE_IDOL_KEY = SAVE_KEY + '-active-idol';
const idolSaveKey = idol => SAVE_KEY + '-idol-' + idol;
const SOUND_KEY = 'etoile-academy-sfx';
const FAIRY_META_KEY = SAVE_KEY + '-fairy-meta';
const DAILY_RIVAL_TARGETS = [190,250,305,545,585,615,630];
const FESTIVAL_RIVAL_TARGET = 1085;
const LIVE_TURN_TYPES = ['vocal','dance','charm'];
const festivalTurnCount = 12;
const STAMINA_MAX=3, STAMINA_INTERVAL=30*60*1000;
const TRAINING_STAMINA_BASE=80, LESSON_STAMINA_COST=12, LIVE_CARD_STAMINA_COST=5, TURN_SKIP_STAMINA_RECOVERY=10, REST_STAMINA_RECOVERY=20, STREAM_STAMINA_RECOVERY=8, STORY_STAMINA_RECOVERY=6;
const PLAYABLE_IDOLS = ['mirai','reika','komugi'];
const liveTurnType = (turn, sequence) => sequence?.[turn] || LIVE_TURN_TYPES[turn % LIVE_TURN_TYPES.length];
function createLiveTurnSequence(count){const result=[];while(result.length<count){const cycle=[...LIVE_TURN_TYPES];for(let i=cycle.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[cycle[i],cycle[j]]=[cycle[j],cycle[i]];}result.push(...cycle);}return result.slice(0,count);}
function createFinalTurnSequence(stats,special){const keys=['vocal','dance','charm'],weights=keys.map(k=>Math.max(1,Number(stats?.[k])||0)),target=Object.fromEntries(keys.map(k=>[k,3])),counts={vocal:0,dance:0,charm:0},result=[];const draw=()=>{const total=weights.reduce((n,w)=>n+w,0);let r=Math.random()*total;for(let i=0;i<keys.length;i++){r-=weights[i];if(r<0)return keys[i];}return keys[keys.length-1];};for(let i=0;i<11;i++){const k=draw();result.push(k);counts[k]++;}for(const k of keys){while(counts[k]<target[k]){const donors=keys.filter(d=>counts[d]>target[d]);if(!donors.length)break;const donor=donors[Math.floor(Math.random()*donors.length)],indices=result.map((v,i)=>v===donor?i:-1).filter(i=>i>=0),index=indices[Math.floor(Math.random()*indices.length)];result[index]=k;counts[donor]--;counts[k]++;}}return shuffle(result).concat(special);}
function recoverStamina(){if(!state)return;const now=Date.now();state.stamina=Math.max(0,Math.min(STAMINA_MAX,Number(state.stamina)||0));state.staminaUpdatedAt=Number(state.staminaUpdatedAt)||now;if(state.stamina<STAMINA_MAX){const recovered=Math.floor((now-state.staminaUpdatedAt)/STAMINA_INTERVAL);if(recovered>0){state.stamina=Math.min(STAMINA_MAX,state.stamina+recovered);state.staminaUpdatedAt=state.stamina>=STAMINA_MAX?now:state.staminaUpdatedAt+recovered*STAMINA_INTERVAL;}}else state.staminaUpdatedAt=now;}
function staminaLabel(){recoverStamina();if(state.stamina>=STAMINA_MAX)return '全回復';const mins=Math.max(0,Math.ceil((STAMINA_INTERVAL-(Date.now()-state.staminaUpdatedAt))/60000));return '次の回復まで '+Math.floor(mins/60)+'時間'+String(mins%60).padStart(2,'0')+'分';}
function trainingStaminaMax(target=state){const level=Math.max(1,Number(target?.fairyLevel)||getFairyMeta().level||1);return TRAINING_STAMINA_BASE+Math.min(20,(level-1)*2)+Math.max(0,Number(target?.trainingStaminaBonus)||0);}
function recoverTrainingStamina(amount){if(!state)return 0;const before=Number(state.trainingStamina)||0;state.trainingStamina=Math.min(trainingStaminaMax(),before+Math.max(0,Number(amount)||0));return state.trainingStamina-before;}
function spendTrainingStamina(amount){if(!state||(Number(state.trainingStamina)||0)<amount)return false;state.trainingStamina-=amount;return true;}
function hasEquippedSignature(id=state?.idol){return !!id&&state?.equipped===initialCostumeByIdol[id];}
const LIVE_TURN_LABELS = {vocal:'ボーカル',dance:'ダンス',charm:'ビジュアル'};
const LIVE_CARD_LABELS = {vocal:'ボーカル',dance:'ダンス',charm:'ビジュアル'};
const HOME_IDOL_KEY = SAVE_KEY + '-home-idol';
let preparation = { idol: 'mirai', item: 'vocal', costume: 'uniform', ideaBookIds: [], scrapIds: [] };
function getFairyMeta(){try{const raw=JSON.parse(localStorage.getItem(FAIRY_META_KEY)||'{}');const xp=Math.max(0,Number(raw.xp)||0);return {xp,level:Math.max(1,Math.min(30,1+Math.floor(xp/50))) };}catch(e){return {xp:0,level:1};}}
function saveFairyMeta(meta){const xp=Math.max(0,Number(meta?.xp)||0);const value={xp,level:Math.max(1,Math.min(30,1+Math.floor(xp/50)))};try{localStorage.setItem(FAIRY_META_KEY,JSON.stringify(value));}catch(e){}return value;}
const idols = {
 mirai:{name:'星降 未来',emoji:'🍒',grade:1,unit:'トリコロール・パレット',song:'歌',costume:'淡恋チェリー',role:'明るく自然体で親しみやすい。責任感が強く、期待に応えようと頑張るアイドル。',special:'vocal',voice:'「私にできることなら、なんでも頑張るよ！」'},
 reika:{name:'如月 麗華',emoji:'🦋',grade:1,unit:'トリコロール・パレット',song:'表現',costume:'蝶の舞',role:'真面目で素直。向上心があり、丁寧で落ち着いた話し方をするアイドル。',special:'charm',voice:'「まだ自信はありません。でも、挑戦してみたいんです。」'},
 komugi:{name:'日高 こむぎ',emoji:'🌻',grade:1,unit:'トリコロール・パレット',song:'ダンス',costume:'輝く向日葵ワンピース',role:'明るく元気いっぱいで天真爛漫。失敗しても何度でも挑戦するアイドル。',special:'dance',voice:'「ねえねえ！一緒に練習しよーっ！」'},
 meru:{name:'夢見 める',emoji:'🎀',grade:1,unit:'夢掛ロゼッタ',song:'表現',costume:'お姫様の原石',role:'可愛いものが好き。アイドルとしての自分と素の自分とのギャップに悩んでいる。',special:'charm',voice:'「みんなに、めるの可愛いところをいっぱい見てほしいな♡」'},
 tsukiyo:{name:'願掛 月夜',emoji:'🌸',grade:1,unit:'夢掛ロゼッタ',song:'歌',costume:'願いをのせる羽衣',role:'聖人のように優しく穏やかで丁寧。笑顔のまま、無自覚に怖いことを言う。',special:'vocal',voice:'「私にできることがあれば、いつでも言ってくださいね。」'},
 arashi:{name:'朝比奈 嵐',emoji:'📢',grade:1,unit:'Amorphous',song:'ダンス',costume:'ダンス・アンド・シング！',role:'社交的で豪快な自信家。高笑いし、相手の実力も認める。',special:'vocal',voice:'「はーっはっはっは！私の勝ちだ！貴様のパフォーマンスも素晴らしかったがな！」'},
 setsuna:{name:'夜永 セツナ',emoji:'💫',grade:1,unit:'Amorphous',song:'歌',costume:'指先で弾けて、歌。',role:'極端に内向的で人見知り。短く控えめな返事で、信頼すると少しずつ心を開く。',special:'dance',voice:'「……あ、えっと。よろしくお願いします。」'},
 shinoha:{name:'広瀬 しのは',emoji:'🫧',grade:2,unit:'放課後メソッド',song:'歌',costume:'ゆるゆる〜ふわふわ〜',role:'マイペースで少し不思議。ゆっくり自然体に話し、感情表現は控えめ。',special:'vocal',voice:'「……あれ、もう始まってた？」'},
 ramu:{name:'千愛 らむ',emoji:'🫖',grade:2,unit:'放課後メソッド',song:'表現',costume:'気高く舞えドレス',role:'余裕のある上品なお嬢様口調。計算高く、現実的な視点を持つ。',special:'charm',voice:'「ごきげんよう！ 本日もよろしくお願いいたしますわ！」'},
 shion:{name:'束田 紫音',emoji:'🪻',grade:2,unit:'ソロ活動',song:'ダンス',costume:'うっかりラベンダーステップ',role:'明るくリアクションが大きい。忘れ物や独特な発想が多く、仲間思い。',special:'dance',voice:'「えっ！？ うわ忘れ物したかも！」'},
 arisu:{name:'猫宮 有栖',emoji:'🍊',grade:3,unit:'放課後メソッド',song:'ダンス',costume:'あんたの味方やで！',role:'柔らかい関西弁で話す、明るく面倒見のいいお姉さん。',special:'dance',voice:'「困ったときはお姉さんに任せとき！」'},
 yuri:{name:'日暮 揺',emoji:'🦢',grade:3,unit:'Elysian',song:'表現',costume:'今夜は一緒に',role:'ふわふわと柔らかく、大人っぽい余裕と距離感で自然に甘やかすお姉さん。',special:'charm',voice:'「ふふ、ゆっくりでいいのよ。急がなくても大丈夫。」'},
 haruka:{name:'星降 遥',emoji:'🗝️',grade:3,unit:'Elysian',song:'歌',costume:'Sweetest Secret',role:'落ち着きと自信のある圧倒的実力者。普段は優しいが勝負には妥協しない。',special:'vocal',voice:'「努力した時間は裏切らない。けれど、努力しただけで勝てるほど甘くもないわ。」'}
};
function idolPortrait(id, extra=''){const x=idols[id];return ['mirai','reika','komugi'].includes(id)?'<span class="idol-portrait-sprite portrait-'+id+' '+extra+'" role="img" aria-label="'+(x?.name||id)+'"></span>':'<span class="idol-portrait-fallback '+extra+'" role="img" aria-label="'+(x?.name||id)+'">'+(x?.emoji||'✦')+'</span>';}
const initialCostumeByIdol = {mirai:'starter-mirai',reika:'starter-reika',komugi:'starter-komugi'};
const costumes = [
 {id:'uniform',name:'はじまりの制服',emoji:'🎀',rarity:'N',desc:'基本の衣装。どんな一日にも似合う。',bonus:0},
 {id:'starter-mirai',name:'淡恋チェリー',emoji:'🍒',rarity:'SSR',desc:'オーディション開始時、ボーカルスキルカードの獲得点 +5（永続）。ボーカルターン開始時、手札のボーカルスキルカードの獲得点 +5（永続・2回まで）。',bonus:0,owner:'mirai'},
 {id:'starter-reika',name:'蝶の舞',emoji:'🦋',rarity:'SSR',desc:'ビジュアルターンに「完璧主義」を手札へ生成。基礎15点、30%でさらに+5点。使用数+1。1回だけ。',bonus:0,owner:'reika'},
 {id:'starter-komugi',name:'輝く向日葵ワンピース',emoji:'🌻',rarity:'SSR',desc:'毎ターン開始時、ダンススキルカードの獲得点 +2（累計+20まで）。最終ターンはさらに +2。',bonus:0,owner:'komugi'},
 {id:'starlight',name:'スターライト',emoji:'🌟',rarity:'R',desc:'歌の評価が少し上がるステージ衣装。',bonus:2},
 {id:'moon',name:'ムーンリット',emoji:'🌙',rarity:'SR',desc:'集中力が増す夜色の衣装。',bonus:4},
 {id:'crown',name:'プリズムクラウン',emoji:'👑',rarity:'SSR',desc:'大舞台で伝説を作る特別な衣装。',bonus:7},
 {id:'bloom',name:'ブルームドレス',emoji:'🌸',rarity:'SR',desc:'ファンの心をつかむ華やかなドレス。',bonus:4},
 {id:'neon',name:'ネオンビート',emoji:'💜',rarity:'R',desc:'ダンスの勢いを引き出す衣装。',bonus:2}
];
const eventPool = [
 {icon:'📱',title:'謎の匿名メッセージ',body:'「オーディションのセンターは、あなたじゃない方がいい」知らないアカウントから届いた。どうする？',choices:[['仲間に相談する','bond',3,'ひとりで抱えないことにした。仲間との信頼が深まった。'],['練習で見返す','vocal',3,'悔しさを練習にぶつけた。歌唱力が伸びた。'],['送り主を探る','charm',2,'冷静に情報を集めた。表現力が磨かれた。']]},
 {icon:'🎤',title:'突然の代役オファー',body:'先輩が体調不良で、校内ステージの代役が必要らしい。準備時間はほとんどない。',choices:[['勇気を出して引き受ける','fans',12,'急きょステージに立った。新しいファンが増えた！'],['仲間と一緒なら、と提案','bond',4,'仲間と一緒に挑戦することに。絆が強まった。'],['今回は見送って練習する','dance',3,'基礎を固める時間にした。ダンスが上達。']]},
 {icon:'☕',title:'ライバルの意外な一面',body:'ライバルの凛音が、誰もいない練習室で何度も同じ振りを練習していた。声をかける？',choices:[['アドバイスを交換する','bond',3,'互いの努力を認め合った。絆が少し深まった。'],['勝負を申し込む','fans',8,'次のステージで勝負する約束をした。気合が入る！'],['静かに自分の練習へ','charm',2,'相手の努力に刺激を受けた。表現力が上がった。']]},
 {icon:'🌧️',title:'雨の日の帰り道',body:'練習帰り、落ち込んでいる後輩を見かけた。予定より帰りが遅くなりそう。',choices:[['話を聞いてあげる','bond',4,'誰かを支えることも、アイドルの大切な仕事。絆が深まった。'],['一緒にダンスを練習','dance',3,'雨音に合わせてステップを踏んだ。ダンスが上達！'],['励ましの歌を贈る','vocal',3,'歌に気持ちを込めた。歌唱力が上がった。']]},
 {icon:'📸',title:'バズるチャンス！',body:'あなたの練習動画が少し話題に。今なら発信次第で注目を集められそう。',choices:[['歌のワンフレーズを投稿','fans',15,'動画が広がり、ファンが増えた！'],['仲間との裏側を投稿','bond',3,'飾らない姿が好評。仲間との絆も深まった。'],['次の完成度を優先する','charm',3,'焦らず作品を磨くことにした。表現力が上がった。']]},
 {icon:'🧁',title:'差し入れ争奪戦',body:'練習室に限定スイーツが届いた。最後のひとつをめぐって仲間と目が合う。',choices:[['半分こしよう','bond',4,'分け合ったおいしさで、場が和んだ。絆が深まった。'],['早食い勝負をする','fans',5,'なぜか見ていた後輩にウケた。ファンが少し増えた。'],['糖分を補給して練習','vocal',2,'元気を取り戻した。歌唱力が上がった。']]},
 {icon:'📰',title:'根も葉もないうわさ',body:'校内掲示板に、あなたについての妙なうわさが書かれている。',choices:[['事実を落ち着いて説明','charm',3,'誠実な対応で誤解が解けた。表現力が上がった。'],['仲間に支えてもらう','bond',4,'味方がいると実感できた。絆が深まった。'],['ステージで実力を示す','fans',10,'パフォーマンスで空気を変えた。ファンが増えた！']]}
];
let developerMode=sessionStorage.getItem('etoile-academy-dev-mode')==='on';
const DEV_SAVE_KEY=SAVE_KEY+'-developer-test';
const DEV_MISSION_KEY='etoile-academy-missions-developer-test-v1';
const DEV_HOME_IDOL_KEY=HOME_IDOL_KEY+'-developer-test';
let state;
let closetSort='default';
let pendingEvent = null;
let battle = null;
let toastTimer;
function freshState(name='ルミ', idol='mirai') {
 const fairyMeta=getFairyMeta(),fairyBonus=fairyMeta.level-1;
 const stats={vocal:12+fairyBonus,dance:12+fairyBonus,charm:12+fairyBonus,bond:10};
 const starter=initialCostumeByIdol[idol]||'starter-mirai';
 const fresh={name:name||'ルミ',idol,fairyName:name||'ルミ',fairyLevel:fairyMeta.level,fairyXp:fairyMeta.xp,skillUses:{reika:0},prologueSeen:false,productionActive:false,stamina:3,staminaUpdatedAt:Date.now(),trainingStamina:TRAINING_STAMINA_BASE+Math.min(20,fairyBonus*2),trainingStaminaBonus:0,prepPoints:0,ownedSkillCards:[],cardDeck:[],inheritedCards:[],activeIdeaBookIds:[],activeIdeaBookSummary:[],activeScrapIds:[],archiveGranted:false,lastIdeaBookId:null,lastScrapId:null,pendingCardPick:null,cardPickDoneDays:[],prepItems:[],restUsedDays:[],weekLessonSchedule:[],day:1,stats,fans:0,jewels:100,money:500,tickets:1,costumeCoins:0,lessonLevels:{vocal:1,dance:1,charm:1},runCount:0,actions:4,doneActions:[],sessionStarted:false,lessonIndex:0,lessonPhase:'lesson',lessonSchedule:[],supportHand:[],storyIndex:0,storySeen:[],logs:[],eventDays:[],closet:['uniform'],equipped:'uniform',pendingStarter:starter,ending:false,won:false,liveAttempted:false,liveScore:0,sfx:localStorage.getItem(SOUND_KEY)!=='off'};
 prepareLessonDay(fresh);return fresh;
}
function loadState(){try{const activeIdol=localStorage.getItem(ACTIVE_IDOL_KEY);const raw=developerMode?localStorage.getItem(DEV_SAVE_KEY):((activeIdol&&localStorage.getItem(idolSaveKey(activeIdol)))||localStorage.getItem(SAVE_KEY));if(!raw)return null;const s=JSON.parse(raw);if(!s||!s.stats||!Number.isFinite(s.day))return null;if(s.idol==='meru')s.idol='reika';if(s.idol==='setsuna')s.idol='komugi';if(!PLAYABLE_IDOLS.includes(s.idol))s.idol='mirai';s.closet=Array.isArray(s.closet)?s.closet:['uniform'];s.closet=Array.isArray(s.closet)?s.closet.filter(id=>costumes.some(c=>c.id===id)):['uniform'];if(!s.equipped||!s.closet.includes(s.equipped))s.equipped='uniform';s.costumeCoins=Number.isFinite(s.costumeCoins)?Math.max(0,s.costumeCoins):0;s.money=Number.isFinite(s.money)?s.money:500;s.tickets=Number.isFinite(s.tickets)?s.tickets:1;s.fairyName=typeof s.fairyName==='string'&&s.fairyName?s.fairyName:(s.name||'ルミ');s.name=s.fairyName;s.prologueSeen=typeof s.prologueSeen==='boolean'?s.prologueSeen:true;s.productionActive=!!s.productionActive;s.stamina=Number.isFinite(s.stamina)?Math.max(0,Math.min(STAMINA_MAX,s.stamina)):STAMINA_MAX;s.staminaUpdatedAt=Number.isFinite(s.staminaUpdatedAt)?s.staminaUpdatedAt:Date.now();s.trainingStaminaBonus=Math.max(0,Number(s.trainingStaminaBonus)||0);s.trainingStamina=Number.isFinite(s.trainingStamina)?Math.max(0,Math.min(trainingStaminaMax(s),s.trainingStamina)):trainingStaminaMax(s);s.prepPoints=Math.max(0,Number(s.prepPoints)||0);s.ownedSkillCards=Array.isArray(s.ownedSkillCards)?s.ownedSkillCards:[];s.cardDeck=Array.isArray(s.cardDeck)?s.cardDeck.filter(e=>e&&SKILL_CARD_MAP[e.id]).map(e=>({id:e.id,upgraded:!!e.upgraded})):[];s.inheritedCards=Array.isArray(s.inheritedCards)?s.inheritedCards.filter(e=>e&&SKILL_CARD_MAP[e.id]).map(e=>({id:e.id,upgraded:!!e.upgraded,scrapId:e.scrapId||null})):[];s.activeIdeaBookIds=Array.isArray(s.activeIdeaBookIds)?s.activeIdeaBookIds:[];s.activeIdeaBookSummary=Array.isArray(s.activeIdeaBookSummary)?s.activeIdeaBookSummary:[];s.activeScrapIds=Array.isArray(s.activeScrapIds)?s.activeScrapIds:[];s.archiveGranted=!!s.archiveGranted;s.lastIdeaBookId=s.lastIdeaBookId||null;s.lastScrapId=s.lastScrapId||null;s.pendingCardPick=s.pendingCardPick&&Array.isArray(s.pendingCardPick.choices)&&s.pendingCardPick.choices.length?s.pendingCardPick:null;s.cardPickDoneDays=Array.isArray(s.cardPickDoneDays)?s.cardPickDoneDays:[];s.prepItems=Array.isArray(s.prepItems)?s.prepItems:[];s.restUsedDays=Array.isArray(s.restUsedDays)?s.restUsedDays:[];s.lessonLevels=s.lessonLevels||{vocal:1,dance:1,charm:1};const hasWeeklySchedule=Array.isArray(s.weekLessonSchedule)&&s.weekLessonSchedule.length===4;s.weekLessonSchedule=hasWeeklySchedule?s.weekLessonSchedule:null;if(!s.weekLessonSchedule){const focus=idols[s.idol]?.special||'vocal';s.weekLessonSchedule=shuffle([focus,focus,...['vocal','dance','charm'].filter(k=>k!==focus)]);}const lessonDays=[1,3,5,6],lessonIndex=lessonDays.indexOf(Number(s.day)||1);s.lessonSchedule=lessonIndex>=0?[s.weekLessonSchedule[lessonIndex]]:[];s.lessonIndex=hasWeeklySchedule?Math.max(0,Math.min(1,Number(s.lessonIndex)||0)):0;s.lessonPhase=s.lessonIndex>=1?'complete':(lessonIndex>=0?'lesson':'complete');s.actions=lessonIndex>=0&&s.lessonIndex===0?1:0;s.dayActivityDone=hasWeeklySchedule?!!s.dayActivityDone:false;delete s.exLessonLevel;s.runCount=Number.isFinite(s.runCount)?s.runCount:0;s.lifetimeFans=Number.isFinite(s.lifetimeFans)?s.lifetimeFans:s.fans||0;s.skillUses=s.skillUses&&typeof s.skillUses==='object'?s.skillUses:{reika:0};s.skillUses.reika=Math.max(0,Number(s.skillUses.reika)||0);const fairyMeta=getFairyMeta();s.fairyLevel=fairyMeta.level;s.fairyXp=fairyMeta.xp;s.trainingStamina=Math.min(trainingStaminaMax(s),Math.max(0,Number.isFinite(Number(s.trainingStamina))?Number(s.trainingStamina):trainingStaminaMax(s)));return s;}catch(e){return null;}}

// ===== Archive Systems: アイデア帳 (Idea Books) & スクラップ (Scraps) =====
// Kept strictly separate from each other and from state.cardDeck.
const IDEA_BOOKS_KEY = SAVE_KEY + '-idea-books';
const DEV_IDEA_BOOKS_KEY = DEV_SAVE_KEY + '-idea-books';
const SCRAPS_KEY = SAVE_KEY + '-scraps';
const DEV_SCRAPS_KEY = DEV_SAVE_KEY + '-scraps';
const IDEA_BOOK_SELECT_LIMIT = 2;
const SCRAP_SELECT_LIMIT = 2;
const IDEA_BONUS_DEFS = [
 {kind:'vocalStart',label:'開始時ボーカル',unit:'',min:2,max:6,apply:(st,v)=>{st.stats.vocal=clamp(st.stats.vocal+v);}},
 {kind:'danceStart',label:'開始時ダンス',unit:'',min:2,max:6,apply:(st,v)=>{st.stats.dance=clamp(st.stats.dance+v);}},
 {kind:'charmStart',label:'開始時表現力',unit:'',min:2,max:6,apply:(st,v)=>{st.stats.charm=clamp(st.stats.charm+v);}},
 {kind:'bondStart',label:'開始時絆',unit:'',min:2,max:5,apply:(st,v)=>{st.stats.bond=clamp(st.stats.bond+v);}},
 {kind:'staminaMax',label:'開始時体力上限',unit:'',min:4,max:10,apply:(st,v)=>{st.trainingStaminaBonus=(st.trainingStaminaBonus||0)+v;}},
 {kind:'prepPoints',label:'開始時準備pt',unit:'pt',min:2,max:5,apply:(st,v)=>{st.prepPoints=(st.prepPoints||0)+v;}}
];
const IDEA_BONUS_MAP = Object.fromEntries(IDEA_BONUS_DEFS.map(d=>[d.kind,d]));
const ideaBooksStorageKey = () => developerMode ? DEV_IDEA_BOOKS_KEY : IDEA_BOOKS_KEY;
const scrapsStorageKey = () => developerMode ? DEV_SCRAPS_KEY : SCRAPS_KEY;
function loadIdeaBooks(){
 try{
  const raw=JSON.parse(localStorage.getItem(ideaBooksStorageKey())||'[]');
  return Array.isArray(raw)?raw.filter(b=>b&&b.id&&Array.isArray(b.bonuses)):[];
 }catch(e){return [];}
}
function saveIdeaBooks(list){
 try{localStorage.setItem(ideaBooksStorageKey(),JSON.stringify(Array.isArray(list)?list:[]));}catch(e){}
}
function loadScraps(){
 try{
  const raw=JSON.parse(localStorage.getItem(scrapsStorageKey())||'[]');
  return Array.isArray(raw)?raw.filter(s=>s&&s.id&&s.stats):[];
 }catch(e){return [];}
}
function saveScraps(list){
 try{localStorage.setItem(scrapsStorageKey(),JSON.stringify(Array.isArray(list)?list:[]));}catch(e){}
}
function formatArchiveDate(ts){
 const d=new Date(Number(ts)||Date.now());
 return d.getFullYear()+'/'+String(d.getMonth()+1).padStart(2,'0')+'/'+String(d.getDate()).padStart(2,'0');
}
function formatIdeaBonus(b){
 const def=IDEA_BONUS_MAP[b?.kind];
 const lbl=b?.label||def?.label||'ボーナス';
 const unit=def?.unit||'';
 return lbl+' +'+Number(b?.value||0)+unit;
}
function createIdeaBookFromRun(runState,won=false){
 const id='idea-'+Date.now()+'-'+Math.random().toString(36).slice(2,6);
 const idolId=PLAYABLE_IDOLS.includes(runState?.idol)?runState.idol:'mirai';
 const idolShort=(idols[idolId]?.name||'未来').split(' ')[1]||'未来';
 const pool=shuffle([...IDEA_BONUS_DEFS]).slice(0,2);
 const bonusScale=won?1:0.75;
 const bonuses=pool.map(def=>{
  const raw=def.min+Math.floor(Math.random()*(def.max-def.min+1));
  const value=Math.max(1,Math.round(raw*bonusScale));
  return {kind:def.kind,value,label:def.label};
 });
 const book={
  id,
  createdAt:Date.now(),
  title:idolShort+'のアイデア帳 #'+(loadIdeaBooks().length+1),
  sourceIdol:idolId,
  bonuses,
  consumable:false,
  tags:[]
 };
 const list=loadIdeaBooks();
 list.unshift(book);
 saveIdeaBooks(list);
 return book;
}
function createScrapFromRun(runState,score=0,rival=FESTIVAL_RIVAL_TARGET){
 const id='scrap-'+Date.now()+'-'+Math.random().toString(36).slice(2,6);
 const idolId=PLAYABLE_IDOLS.includes(runState?.idol)?runState.idol:'mirai';
 const deck=Array.isArray(runState?.cardDeck)?runState.cardDeck.filter(e=>e&&SKILL_CARD_MAP[e.id]):[];
 const picked=deck.length?deck[Math.floor(Math.random()*deck.length)]:null;
 const idolShort=(idols[idolId]?.name||'未来').split(' ')[1]||'未来';
 const scrap={
  id,
  createdAt:Date.now(),
  title:idolShort+'の育成記録 #'+(loadScraps().length+1),
  idol:idolId,
  costumeId:runState?.equipped||'uniform',
  won:!!runState?.won,
  score:Math.round(Number(score)||0),
  rivalScore:Math.round(Number(rival)||FESTIVAL_RIVAL_TARGET),
  stats:{
   vocal:Number(runState?.stats?.vocal)||0,
   dance:Number(runState?.stats?.dance)||0,
   charm:Number(runState?.stats?.charm)||0,
   bond:Number(runState?.stats?.bond)||0
  },
  fans:Number(runState?.fans)||0,
  fairyName:runState?.fairyName||runState?.name||'ルミ',
  fairyLevel:Number(runState?.fairyLevel)||getFairyMeta().level,
  inheritedCard:picked?{id:picked.id,upgraded:!!picked.upgraded}:null,
  deckSnapshot:deck.map(e=>({id:e.id,upgraded:!!e.upgraded})),
  logsHighlight:(runState?.logs||[]).slice(-4).map(l=>String(l.text||'')).filter(Boolean),
  reusable:true
 };
 const list=loadScraps();
 list.unshift(scrap);
 saveScraps(list);
 return scrap;
}
function grantRunArchivesIfNeeded(score,rival){
 if(!state||state.archiveGranted)return {ideaBook:null,scrap:null};
 const ideaBook=createIdeaBookFromRun(state,!!state.won);
 const scrap=createScrapFromRun(state,score,rival);
 state.archiveGranted=true;
 state.lastIdeaBookId=ideaBook.id;
 state.lastScrapId=scrap.id;
 return {ideaBook,scrap};
}
function applySelectedIdeaBooks(nextState,selectedIds){
 const ids=[...new Set((selectedIds||[]).filter(Boolean))].slice(0,IDEA_BOOK_SELECT_LIMIT);
 const all=loadIdeaBooks();
 const applied=[],summary=[];
 ids.forEach(id=>{
  const book=all.find(b=>b.id===id);
  if(!book)return;
  applied.push(book.id);
  (book.bonuses||[]).forEach(b=>{
   const def=IDEA_BONUS_MAP[b.kind];
   if(def)def.apply(nextState,Number(b.value)||0);
   summary.push(formatIdeaBonus(b));
  });
 });
 nextState.activeIdeaBookIds=applied;
 nextState.activeIdeaBookSummary=summary;
 nextState.trainingStamina=trainingStaminaMax(nextState);
 return applied;
}
function applySelectedScraps(nextState,selectedIds){
 const ids=[...new Set((selectedIds||[]).filter(Boolean))].slice(0,SCRAP_SELECT_LIMIT);
 const all=loadScraps();
 const applied=[],inherited=[];
 ids.forEach(id=>{
  const scrap=all.find(s=>s.id===id);
  if(!scrap)return;
  applied.push(scrap.id);
  if(scrap.inheritedCard&&SKILL_CARD_MAP[scrap.inheritedCard.id]){
   inherited.push({id:scrap.inheritedCard.id,upgraded:!!scrap.inheritedCard.upgraded,scrapId:scrap.id});
  }
 });
 nextState.activeScrapIds=applied;
 nextState.inheritedCards=inherited;
 return applied;
}
function activeArchiveBannerHtml(){
 const ideas=state?.activeIdeaBookSummary||[];
 const inh=state?.inheritedCards||[];
 if(!ideas.length&&!inh.length)return '';
 const ideaHtml=ideas.length?'<div class="archive-chip-row"><span class="archive-chip-title">📓 アイデア帳</span>'+ideas.map(t=>'<span class="archive-chip">'+esc(t)+'</span>').join('')+'</div>':'';
 const inhHtml=inh.length?'<div class="archive-chip-row"><span class="archive-chip-title">🗂 引き継ぎ</span>'+inh.map(e=>{const d=SKILL_CARD_MAP[e.id];return d?'<span class="archive-chip archive-chip-scrap">'+d.icon+' '+esc(d.name)+(e.upgraded?'+':'')+'</span>':'';}).join('')+'</div>':'';
 return '<div class="card archive-active-strip">'+ideaHtml+inhHtml+'</div>';
}
let archiveTab='idea';
let archiveScrapPreviewId=null;
function openArchiveModal(tab='idea'){
 archiveTab=tab==='scrap'?'scrap':'idea';
 archiveScrapPreviewId=null;
 renderArchiveModal();
}
function openScrapDetailModal(scrapId){
 archiveTab='scrap';
 archiveScrapPreviewId=scrapId;
 renderArchiveModal();
}
function renderArchiveModal(){
 let modal=$('archiveModal');
 if(!modal){modal=document.createElement('div');modal.id='archiveModal';modal.className='overlay';document.body.appendChild(modal);}
 const ideas=loadIdeaBooks();
 const scraps=loadScraps();
 let body='';
 if(archiveTab==='idea'){
  body=ideas.length?'<div class="archive-list">'+ideas.map(b=>{
   const idInfo=idols[b.sourceIdol]||idols.mirai;
   const bonuses=(b.bonuses||[]).map(x=>'<span class="archive-chip">'+esc(formatIdeaBonus(x))+'</span>').join('');
   return '<div class="archive-card"><div class="archive-card-head"><strong>📓 '+esc(b.title)+'</strong><small>'+formatArchiveDate(b.createdAt)+' · '+idInfo.emoji+' '+esc(idInfo.name.split(' ')[1])+'</small></div><div class="archive-chip-row">'+bonuses+'</div><div class="archive-card-actions"><span class="archive-tag">育成開始時に最大2個まで選択</span><button type="button" class="secondary dev-mini" data-delete-idea="'+esc(b.id)+'">削除</button></div></div>';
  }).join('')+'</div>':'<div class="empty-state">まだアイデア帳がないよ。育成を最後まで終えると獲得できるよ！</div>';
 }else if(archiveScrapPreviewId){
  const scrap=scraps.find(s=>s.id===archiveScrapPreviewId);
  if(!scrap){archiveScrapPreviewId=null;renderArchiveModal();return;}
  const idInfo=idols[scrap.idol]||idols.mirai;
  const costumeName=costumes.find(c=>c.id===scrap.costumeId)?.name||'はじまりの制服';
  const inh=scrap.inheritedCard&&SKILL_CARD_MAP[scrap.inheritedCard.id];
  const inhDef=inh?SKILL_CARD_MAP[scrap.inheritedCard.id]:null;
  const inhUp=inh&&scrap.inheritedCard.upgraded;
  const deckChips=(scrap.deckSnapshot||[]).map(e=>{const d=SKILL_CARD_MAP[e.id];return d?'<span class="archive-chip">'+d.icon+' '+esc(d.name)+(e.upgraded?'+':'')+'</span>':'';}).join('');
  body='<div class="scrap-detail"><button type="button" class="secondary dev-mini" data-archive-back>← 一覧に戻る</button>'
   +'<div class="scrap-preview-frame"><canvas id="scrapCanvas" width="720" height="960"></canvas></div>'
   +'<div class="archive-card-head"><strong>'+idInfo.emoji+' '+esc(scrap.title)+'</strong><span class="archive-badge '+(scrap.won?'is-win':'is-lose')+'">'+(scrap.won?'合格':'挑戦')+' '+scrap.score+'pt</span></div>'
   +'<p class="tiny-note" style="margin:2px 0 6px">'+esc(idInfo.name)+'（'+esc(idInfo.unit)+'） · '+esc(costumeName)+' · '+formatArchiveDate(scrap.createdAt)+'</p>'
   +(inhDef?'<div class="archive-card"><strong>引き継ぎスキルカード（再利用可）</strong><div class="archive-chip-row" style="margin-top:4px"><span class="archive-chip archive-chip-scrap">'+inhDef.icon+' '+esc(inhDef.name)+(inhUp?'+':'')+'（'+RARITY_LABELS[inhDef.rarity]+'）</span></div><small class="tiny-note">'+esc(inhUp?inhDef.upgradedDesc:inhDef.desc)+'</small></div>':'<div class="archive-card"><small class="tiny-note">この育成ではスキルカードを獲得していないため、引き継ぎカードはありません。</small></div>')
   +(deckChips?'<div class="archive-card"><strong>獲得デッキ記録</strong><div class="archive-chip-row" style="margin-top:4px">'+deckChips+'</div></div>':'')
   +'<div class="dev-row-2"><button type="button" class="primary dev-btn" data-save-scrap-img="'+esc(scrap.id)+'">画像を保存（PNG）</button><button type="button" class="danger dev-btn" data-delete-scrap="'+esc(scrap.id)+'">スクラップ削除</button></div></div>';
 }else{
  body=scraps.length?'<div class="archive-list">'+scraps.map(s=>{
   const idInfo=idols[s.idol]||idols.mirai;
   const cardDef=s.inheritedCard?SKILL_CARD_MAP[s.inheritedCard.id]:null;
   return '<div class="archive-card"><div class="archive-card-head"><strong>🗂 '+esc(s.title)+'</strong><span class="archive-badge '+(s.won?'is-win':'is-lose')+'">'+(s.won?'合格':'挑戦')+' '+s.score+'pt</span></div><p class="tiny-note" style="margin:2px 0 5px">'+idInfo.emoji+' '+esc(idInfo.name)+' · Vo'+s.stats.vocal+' Da'+s.stats.dance+' Vi'+s.stats.charm+' 絆'+s.stats.bond+' · '+formatArchiveDate(s.createdAt)+'</p><div class="archive-chip-row">'+(cardDef?'<span class="archive-chip archive-chip-scrap">引き継ぎ：'+cardDef.icon+' '+esc(cardDef.name)+(s.inheritedCard.upgraded?'+':'')+'</span>':'<span class="archive-chip">引き継ぎカードなし</span>')+'<span class="archive-tag">再利用可</span></div><div class="archive-card-actions"><button type="button" class="primary dev-mini" data-open-scrap-detail="'+esc(s.id)+'">詳細・画像保存</button><button type="button" class="secondary dev-mini" data-delete-scrap="'+esc(s.id)+'">削除</button></div></div>';
  }).join('')+'</div>':'<div class="empty-state">まだスクラップがないよ。育成を最後まで終えると記録が保存されるよ！</div>';
 }
 modal.innerHTML='<div class="modal archive-modal"><div class="dev-header"><div><span class="eyebrow">ACADEMY ARCHIVE</span><h2>アイデア帳・スクラップ</h2></div><button type="button" class="secondary dev-close-x" data-close-archive aria-label="閉じる">×</button></div>'
  +'<div class="archive-tabs"><button type="button" class="dev-tab'+(archiveTab==='idea'?' active':'')+'" data-archive-tab="idea">📓 アイデア帳 ('+ideas.length+')</button><button type="button" class="dev-tab'+(archiveTab==='scrap'?' active':'')+'" data-archive-tab="scrap">🗂 スクラップ ('+scraps.length+')</button></div>'
  +'<div class="archive-body">'+body+'</div></div>';
 modal.querySelector('[data-close-archive]')?.addEventListener('click',()=>modal.classList.remove('show'));
 modal.querySelectorAll('[data-archive-tab]').forEach(btn=>btn.addEventListener('click',()=>{archiveTab=btn.dataset.archiveTab;archiveScrapPreviewId=null;renderArchiveModal();}));
 modal.querySelector('[data-archive-back]')?.addEventListener('click',()=>{archiveScrapPreviewId=null;renderArchiveModal();});
 modal.classList.add('show');
 if(archiveScrapPreviewId){
  const scrap=scraps.find(s=>s.id===archiveScrapPreviewId);
  const canvas=modal.querySelector('#scrapCanvas');
  if(scrap&&canvas)drawScrapCanvas(canvas,scrap);
 }
}
function drawScrapCanvas(canvas,scrap){
 const ctx=canvas.getContext('2d');
 if(!ctx)return;
 const W=canvas.width,H=canvas.height;
 const grad=ctx.createLinearGradient(0,0,W,H);
 grad.addColorStop(0,'#1b1536');grad.addColorStop(0.55,'#2e2152');grad.addColorStop(1,'#4a2858');
 ctx.fillStyle=grad;ctx.fillRect(0,0,W,H);
 ctx.fillStyle='rgba(255,216,138,0.12)';
 ctx.beginPath();ctx.arc(620,120,180,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='rgba(240,110,169,0.12)';
 ctx.beginPath();ctx.arc(90,820,210,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle='rgba(255,230,170,0.45)';ctx.lineWidth=4;
 ctx.strokeRect(24,24,W-48,H-48);
 const idInfo=idols[scrap.idol]||idols.mirai;
 const costumeName=costumes.find(c=>c.id===scrap.costumeId)?.name||'はじまりの制服';
 ctx.fillStyle='#e8c97a';ctx.font='700 22px sans-serif';
 ctx.fillText('ÉTOILE ACADEMY · SCRAP RECORD',56,82);
 ctx.fillStyle='#c9bddf';ctx.font='600 20px sans-serif';
 ctx.textAlign='right';ctx.fillText(formatArchiveDate(scrap.createdAt),W-56,82);ctx.textAlign='left';
 ctx.fillStyle='#ffffff';ctx.font='800 44px sans-serif';
 ctx.fillText(idInfo.emoji+' '+idInfo.name,56,158);
 ctx.fillStyle='#dfd3f5';ctx.font='600 24px sans-serif';
 ctx.fillText(idInfo.unit+' / '+costumeName,56,202);
 ctx.fillStyle=scrap.won?'#ffd873':'#b8b0d4';
 ctx.fillRect(56,232,160,48);
 ctx.fillStyle='#1d1536';ctx.font='800 26px sans-serif';
 ctx.fillText(scrap.won?'★ 合格':'挑戦記録',78,266);
 ctx.fillStyle='#fff6dc';ctx.font='800 42px sans-serif';
 ctx.fillText(scrap.score+' pt',236,271);
 ctx.fillStyle='#bfb2db';ctx.font='600 22px sans-serif';
 ctx.fillText('vs '+scrap.rivalScore+' pt',430,270);
 const stats=[['ボーカル',scrap.stats.vocal,'#ff8ab8'],['ダンス',scrap.stats.dance,'#7cd4ff'],['表現力',scrap.stats.charm,'#ffd97d'],['絆',scrap.stats.bond,'#c49dff']];
 let y=346;
 stats.forEach(([label,val,color])=>{
  ctx.fillStyle='#efe8ff';ctx.font='700 24px sans-serif';ctx.fillText(label,56,y);
  ctx.textAlign='right';ctx.fillText(String(val),W-56,y);ctx.textAlign='left';
  ctx.fillStyle='rgba(255,255,255,0.14)';ctx.fillRect(56,y+12,W-112,18);
  ctx.fillStyle=color;ctx.fillRect(56,y+12,Math.max(4,Math.min(100,val)/100*(W-112)),18);
  y+=68;
 });
 ctx.fillStyle='#d8cbed';ctx.font='600 22px sans-serif';
 ctx.fillText('ファン '+scrap.fans+'　·　妖精 '+scrap.fairyName+'（Lv.'+scrap.fairyLevel+'）',56,y+14);
 const boxY=y+46;
 ctx.fillStyle='rgba(255,255,255,0.08)';ctx.fillRect(56,boxY,W-112,170);
 ctx.strokeStyle='rgba(255,216,138,0.45)';ctx.lineWidth=2;ctx.strokeRect(56,boxY,W-112,170);
 ctx.fillStyle='#ffe294';ctx.font='800 22px sans-serif';
 ctx.fillText('引き継ぎスキルカード（再利用可）',80,boxY+42);
 const cardDef=scrap.inheritedCard?SKILL_CARD_MAP[scrap.inheritedCard.id]:null;
 if(cardDef){
  const up=!!scrap.inheritedCard.upgraded;
  ctx.fillStyle='#ffffff';ctx.font='800 32px sans-serif';
  ctx.fillText(cardDef.icon+' '+cardDef.name+(up?'+':'')+'  ['+RARITY_LABELS[cardDef.rarity]+']',80,boxY+94);
  ctx.fillStyle='#e4daf5';ctx.font='500 20px sans-serif';
  const desc=up?cardDef.upgradedDesc:cardDef.desc;
  ctx.fillText(desc.slice(0,28),80,boxY+132);
  if(desc.length>28)ctx.fillText(desc.slice(28,56),80,boxY+158);
 }else{
  ctx.fillStyle='#c4b9da';ctx.font='600 24px sans-serif';
  ctx.fillText('記録されたスキルカードなし',80,boxY+104);
 }
 ctx.fillStyle='#b8a7df';ctx.font='600 20px sans-serif';
 const snap=(scrap.deckSnapshot||[]).slice(0,8).map(e=>{const d=SKILL_CARD_MAP[e.id];return d?d.name+(e.upgraded?'+':''):'';}).filter(Boolean).join(' / ');
 ctx.fillText(snap?('デッキ記録: '+snap).slice(0,44):'Étoile Academy — 星を育てる学園',56,H-64);
}
function downloadScrapImage(scrapId){
 const scrap=loadScraps().find(s=>s.id===scrapId);
 if(!scrap){toast('スクラップが見つからなかったよ。');return;}
 const canvas=$('scrapCanvas')||document.createElement('canvas');
 canvas.width=720;canvas.height=960;
 drawScrapCanvas(canvas,scrap);
 try{
  const dataUrl=canvas.toDataURL('image/png');
  const a=document.createElement('a');
  a.href=dataUrl;
  a.download='etoile-scrap-'+scrap.idol+'-'+scrap.score+'pt.png';
  document.body.appendChild(a);a.click();a.remove();
  toast('育成記録の画像を保存したよ！');
 }catch(e){
  toast('画像保存に失敗しました。');
 }
}


function save(){try{if(state&&state.idol){const fairyMeta=getFairyMeta();state.fairyLevel=fairyMeta.level;state.fairyXp=fairyMeta.xp;if(developerMode){localStorage.setItem(DEV_SAVE_KEY,JSON.stringify(state));}else{localStorage.setItem(SAVE_KEY,JSON.stringify(state));localStorage.setItem(idolSaveKey(state.idol),JSON.stringify(state));localStorage.setItem(ACTIVE_IDOL_KEY,state.idol);}}}catch(e){}}

const prologuePages = {
 mirai:[
  '私が未来と出会ったのは、10年以上前のことだった。\n\n未来（幼少期）「あたしのようせいさん、まだかなぁ？」\n\n私が姿を現すと、未来はぱっと笑顔になった。\n\n未来（幼少期）「わあ！ ようせいさんだあ！」',
  '未来（幼少期）「ねえねえ、おなまえは？」\n\nあなた「私は「＋FAIRY＋」だよ。」\n\n未来（幼少期）「＋FAIRY＋！ これからよろしくね！」\n\nそれから、私は未来のそばで、たくさんの時間を過ごしてきた。',
  '＊　＊　＊\n\nそして今日。アイドル養成学園の入学式を終えた未来は、椅子に座るなり机に突っ伏した。\n\n未来「スピーチ、めっちゃ緊張したー！！」\n\nあなた「でも、ちゃんとできてたよ。」\n\n未来「そうかな？」\n\nあなた「うん。中学でも頑張ってたじゃん！」\n\n未来は照れくさそうに笑った。',
  '未来「でも、これからが本番だよね！ ここには夢を叶えようって頑張ってる人がたくさんいるんだもん。」\n\nあなた「ゆっくり頑張ればいいんだよ。」\n\n未来「うん。でも、誰かの期待を裏切りたくない。頑張るね！」\n\n未来はいつもの明るい笑顔を見せた。それでも、私は少し心配だった。\n\nあなた（心配だな……。）\n\n未来が自分の気持ちを置き去りにしてしまわないように。私はこれからも、そばで見守っていこう。\n\n――星降 未来の、新しい毎日が始まる。'
 ],
 reika:[
  '私が麗華と出会ったのは、10年以上前のことだった。\n\n麗華（幼少期）「物音……だれ？」\n\nあなた「あ、えーっと……」\n\n麗華は不思議そうに私を見つめた。怖がるでもなく、ただ静かに私を見極めようとしているようだった。',
  'あなた「私は妖精だよ。これから麗華のそばにいるんだ。」\n\n麗華（幼少期）「……ふうん。あなたの名前は？」\n\nあなた「＋FAIRY＋だよ。」\n\n麗華（幼少期）「そう。よろしく。」\n\nあまりにもあっさりした返事に、私は少し拍子抜けした。けれど、しばらくして麗華は本から顔を上げた。\n\n麗華（幼少期）「……そこにいてもいいよ。」\n\nそれが麗華なりの歓迎だったのかもしれない。',
  '＊　＊　＊\n\n長い時間が過ぎ、麗華もアイドル養成学園に入学した。\n\n麗華「入学式って案外疲れるね。」\n\nあなた「お疲れさま。緊張した？」\n\n麗華「別に。……ねえ、私は明日から何すればいいの？」\n\nあなた「まだ始まったばかりだし、ゆっくり過ごせばいいよ。友達もいるでしょ？」',
  '麗華「……別にトップアイドルとか目指してないんだけど。」\n\nあなた「うん。麗華がどうしたいかは、麗華が決めればいいんだよ。」\n\n麗華は黙って窓の外を見た。\n\n麗華「……不安だな。」\n\nあなた「そっか。分からないことだらけだもんね。」\n\n麗華「まあ、少しずつ慣れればいいのかな。」\n\n私は麗華の隣に並んだ。夢に向かってまっすぐ走る必要はない。麗華には麗華の歩き方がある。\n\nあなた（明日から楽しみだ！）\n\n――如月 麗華の、新しい毎日が始まる。'
 ],
 komugi:[
  '私がこむぎと出会ったのは、10年以上前のことだった。\n\nあなた「こむぎの夢？」\n\nこむぎ（幼少期）「うん！ うち、アイドルになる！」\n\nこむぎは迷うことなく、目をきらきらさせて答えた。',
  'こむぎ（幼少期）「歌って踊って、みんなを笑顔にするんだ！ うち、絶対アイドルになるからね！」\n\nあなた「素敵な夢だね。応援してるよ。」\n\nこむぎ（幼少期）「約束だよ！」\n\n差し出された小さな指に、私は自分の指を重ねた。\n\nあなた「約束！」',
  '＊　＊　＊\n\nそして今日。入学式を終えたこむぎは、やる気いっぱいに拳を握った。\n\nこむぎ「ふー！ 明日から頑張らなきゃ！」\n\nあなた「頑張りすぎには注意だね。」\n\nこむぎ「えー？ だって、やっとアイドルへの第一歩なんだよ！ 歌もダンスも、もっと上手になりたいもん！」',
  'あなた「うん。でも、ちゃんと休むのも大切だよ。」\n\nこむぎ「よし！ いっぱい頑張って、いっぱい休む！」\n\nこむぎ「ねえ、明日からも一緒だよね？」\n\nあなた「もちろん。私は＋FAIRY＋。ずっとこむぎのそばにいるよ。」\n\nこむぎ「うおおおお！ うちの底力見せてやる！」\n\nあなた「わっ！？ 急に大声出さないでよ！」\n\nこむぎ「あははっ！ ごめんごめん！」\n\nあなた（元気なのはいいこと！）\n\nこむぎの明るさは、これから出会う誰かの背中も押すのだろう。楽しいことばかりではないかもしれない。それでも、私はこむぎの隣で一緒に歩いていく。\n\n――日高 こむぎの、新しい毎日が始まる。'
 ]
};
function showPrologue(returnTo='home'){
 const idol=state.idol||'mirai', char=idols[idol].name, fairyName=state.name||state.fairyName||'ルミ';
 const genericPages=['私が＋IDOL＋と出会った日、＋IDOL＋は自分の夢について話してくれた。','あなた「これからも、そばで応援させてね。」\n\n＋IDOL＋「うん。よろしくね！」','＊　＊　＊\n\n時が過ぎ、＋IDOL＋はアイドル養成学園に入学した。','＋IDOL＋「ここからが本番だね。」\n\nあなた「一緒に、一歩ずつ進んでいこう。」\n\n――＋IDOL＋と妖精の、新しい毎日が始まる。'];
 const sourcePages=prologuePages[idol]||genericPages;
 // Keep the original wording, but show only one sentence at a time.
  const paragraphSeparator=new RegExp("\\n\\n+");const sentencePattern=new RegExp("[^。！？]+(?:。|！|？)(?:」)?|[^。！？]+$","g");const pages=sourcePages.flatMap(page=>page.split(paragraphSeparator).flatMap(paragraph=>paragraph.match(sentencePattern)||[]).map(line=>line.trim()).filter(Boolean));
 let index=0;
 $('setupOverlay').classList.remove('show');
 const screen=$('storyScreen');screen.classList.add('show');screen.setAttribute('aria-hidden','false');
 screen.innerHTML='<header class="fairy-story-top"><div class="fairy-story-brand">✦ Étoile Academy <small>PROLOGUE · はじまりの約束</small></div><button id="prologueSkip" class="fairy-story-skip">スキップ ×</button></header><main class="fairy-story-main"><div class="fairy-story-stars">✧　✦　⋆　✦　✧</div><div class="fairy-story-chapter">PROLOGUE · '+esc(char)+' とあなたの物語</div><div class="fairy-story-art">'+idolPortrait(idol)+'</div><div class="fairy-story-name">'+esc(char)+' ＆ '+esc(state.name||state.fairyName||'ルミ')+'（あなた／妖精）</div><div class="fairy-story-dialogue"><div id="prologueCount"></div><p id="prologueText"></p></div><div class="fairy-story-controls"><button id="prologuePrev" class="secondary">← 前へ</button><button id="prologueNext" class="primary">次へ　→</button></div></main>';
 const finish=()=>{state.prologueSeen=true;save();screen.classList.remove('show');screen.setAttribute('aria-hidden','true');if(state.ending){showFestivalEnding();return;}renderHome();renderPlan();renderStory();renderLive();renderCloset();showScreen(returnTo==='story'?'story':'home');toast(returnTo==='story'?'プロローグを読み直したよ。':'アイドルとの約束を胸に、学園生活が始まったよ！');};
 const render=()=>{$('prologueCount').textContent='PAGE '+String(index+1).padStart(2,'0')+' / '+String(pages.length).padStart(2,'0');$('prologueText').textContent=pages[index].replaceAll('＋FAIRY＋',fairyName).replaceAll('＋IDOL＋',char);$('prologuePrev').disabled=index===0;$('prologueNext').textContent=index===pages.length-1?'学園生活へ　✦':'次へ　→';};
 $('prologuePrev')?.addEventListener('click',()=>{if(index>0){index--;render();}});$('prologueNext')?.addEventListener('click',()=>{if(index<pages.length-1){index++;render();}else finish();});$('prologueSkip')?.addEventListener('click',finish);render();
}
function prepareIntro(){
 const eventOverlay=$('eventOverlay');if(eventOverlay){eventOverlay.classList.remove('show');eventOverlay.hidden=true;}
 const prepOverlay=$('productionPrepOverlay');if(prepOverlay)prepOverlay.classList.remove('show');
 const saved=state&&state.stats;
 const storedName=localStorage.getItem(SAVE_KEY+'-fairy-name');
 const nameLabel=document.querySelector('label[for="playerName"]');
 const nameInput=$('playerName');
 const nameNote=nameInput.nextElementSibling;
 const showName=!storedName;
 if(nameLabel)nameLabel.hidden=!showName;
 nameInput.hidden=!showName;
 if(nameNote&&nameNote.classList.contains('tiny-note'))nameNote.hidden=!showName;
 nameInput.value=saved?(state.fairyName||state.name||storedName||'ルミ'):(storedName||'ルミ');
 document.querySelectorAll('.idol-pick').forEach(b=>b.classList.toggle('selected',b.dataset.idol===(saved?state.idol:(localStorage.getItem(ACTIVE_IDOL_KEY)||'mirai'))));renderCostumeChoices();$('beginGame').textContent='物語を始める →';
 $('setupError').textContent='';$('setupOverlay').classList.add('show');
}

function clamp(v,min=0,max=100){return Math.max(min,Math.min(max,Number(v)||0));}
function statName(key){return ({vocal:'ボーカル',dance:'ダンス',charm:'表現'})[key]||key;}
const lessonLabels={vocal:'ボーカル',dance:'ダンス',charm:'表現'};
const lessonIcons={vocal:'🎤',dance:'💃',charm:'✨'};
const supportCardPool=[
 {id:'last-review',name:'振り返りノート',icon:'📖',desc:'直前のレッスン分野を大きく伸ばす（+8）',effect:'previous',gain:8},
 {id:'next-focus',name:'先読みの作戦',icon:'🎯',desc:'次のレッスン分野を強化する（+8）',effect:'next',gain:8},
 {id:'all-round',name:'ひらめきの星',icon:'🌟',desc:'3能力を少しずつ伸ばす（各+2）',effect:'all',gain:2},
 {id:'bond-letter',name:'応援メッセージ',icon:'♡',desc:'絆+3、3能力も各+1',effect:'bond',gain:5},
 {id:'risk-challenge',name:'本番想定の特訓',icon:'⚡',desc:'次のレッスンが60%で+12、40%で+3',effect:'risk',gain:13},
 {id:'sync-support',name:'呼吸を合わせて',icon:'✧',desc:'次のレッスン+5、絆+2',effect:'sync',gain:5},
 {id:'fan-letter',name:'ファンレター',icon:'💌',desc:'能力は伸びないがファン+25',effect:'fans',gain:25}
];
function shuffle(list){const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function prepareLessonDay(target=state){if(!target)return;const focus=idols[target.idol]?.special||'vocal';if(!Array.isArray(target.weekLessonSchedule)||target.weekLessonSchedule.length!==4)target.weekLessonSchedule=shuffle([focus,focus,...['vocal','dance','charm'].filter(k=>k!==focus)]);const days=[1,3,5,6],idx=days.indexOf(Number(target.day)||1);target.lessonSchedule=idx>=0?[target.weekLessonSchedule[idx]]:[];target.lessonIndex=0;target.lessonPhase=idx>=0?'lesson':'complete';target.supportHand=[];target.actions=idx>=0?1:0;target.doneActions=[];target.dayActivityDone=false;}
function drawSupportHand(){return shuffle(supportCardPool).slice(0,3).map(c=>({...c}));}
function applySupportCard(card){
 if(!card||!state)return;
 const nextKey=state.lessonSchedule?.[state.lessonIndex],previousKey=state.lessonSchedule?.[state.lessonIndex-1];
 let result='';
 if(card.effect==='previous'&&previousKey)state.stats[previousKey]=clamp(state.stats[previousKey]+card.gain);
 else if(card.effect==='next'&&nextKey)state.stats[nextKey]=clamp(state.stats[nextKey]+card.gain);
 else if(card.effect==='risk'&&nextKey){const success=Math.random()<.6,gain=success?12:3;state.stats[nextKey]=clamp(state.stats[nextKey]+gain);result=success?'成功！ 次のレッスン +12':'不発……それでも次のレッスン +3';}
 else if(card.effect==='sync'&&nextKey){state.stats[nextKey]=clamp(state.stats[nextKey]+5);state.stats.bond=clamp(state.stats.bond+2);}
 else if(card.effect==='fans')state.fans+=25;
 else if(card.effect==='bond'){state.stats.bond=clamp(state.stats.bond+3);['vocal','dance','charm'].forEach(k=>state.stats[k]=clamp(state.stats[k]+1));}
 else if(['vocal','dance','charm','bond'].includes(card.effect))state.stats[card.effect]=clamp(state.stats[card.effect]+card.gain);
 else if(card.effect==='all')['vocal','dance','charm'].forEach(k=>state.stats[k]=clamp(state.stats[k]+card.gain));
 else if(card.effect==='allbond')['vocal','dance','charm','bond'].forEach(k=>state.stats[k]=clamp(state.stats[k]+card.gain));
 addLog(card.icon,card.name+'を使ってサポート！ '+(result||card.desc)+'。');
 state.lessonPhase='lesson';state.supportHand=[];
 save();renderPlan();renderHome();sfx('card');
}
function toast(msg){const el=$('toast');el.textContent=msg;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2400);}
let audioCtx=null;
function unlockAudio(){if(!state?.sfx)return;try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;audioCtx=audioCtx||new C();if(audioCtx.state==='suspended')audioCtx.resume();}catch(e){}}
document.addEventListener('pointerdown',unlockAudio,{passive:true});
function sfx(kind='tap'){if(!state?.sfx)return;try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;audioCtx=audioCtx||new C();if(audioCtx.state==='suspended')audioCtx.resume();const now=audioCtx.currentTime;const seq=kind==='win'?[660,830,990]:kind==='event'?[440,660]:kind==='live'?[523,659,784]:[kind==='rare'?880:kind==='card'?590:440];seq.forEach((hz,i)=>{const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=kind==='rare'?'triangle':'sine';o.frequency.setValueAtTime(hz,now+i*.1);g.gain.setValueAtTime(.0001,now+i*.1);g.gain.exponentialRampToValueAtTime(.09,now+i*.1+.015);g.gain.exponentialRampToValueAtTime(.0001,now+i*.1+.16);o.connect(g);g.connect(audioCtx.destination);o.start(now+i*.1);o.stop(now+i*.1+.17);});}catch(e){}}
function updateSoundButton(){$('soundToggle').textContent=state?.sfx?'🔊 SE ON':'🔇 SE OFF';$('soundToggle').setAttribute('aria-pressed',String(!!state?.sfx));}
function syncProductionNavigation(){
 const active=!!state?.productionActive;
 document.querySelectorAll('[data-production-nav]').forEach(el=>{
  el.hidden=!active;
  el.setAttribute('aria-hidden',String(!active));
  el.disabled=!active;
 });
 document.querySelectorAll('[data-area-explore-nav]').forEach(el=>{
  el.hidden=active;
  el.setAttribute('aria-hidden',String(active));
  el.disabled=active;
 });
 document.querySelectorAll('[data-nonproduction-nav]').forEach(el=>{
  el.hidden=active;
  el.setAttribute('aria-hidden',String(active));
  el.disabled=active;
 });
}
function showScreen(screen){
 if(state?.productionActive&&!developerMode&&!['plan','live'].includes(screen)){toast('育成中はメニューから終了してね。');return;}
 if(screen==='live'&&state?.productionActive&&!developerMode&&!state.ending&&state.actions>0){toast('今日のスケジュールをすべて終えると、オーディションに参加できるよ。');return;}
 const allowedScreens=['home','plan','gacha','upgrade','story','live','closet'];
 if(!allowedScreens.includes(screen))return;
 const productionScreens=['plan','upgrade','live'];
 if(productionScreens.includes(screen) && !(typeof state !== 'undefined' && state && state.productionActive)){syncProductionNavigation();showScreen('home');return;}
 const screens=document.querySelectorAll('#gameMain .screen');
 screens.forEach(el=>{
  const active=el.id==='screen-'+screen;
  el.classList.toggle('active',active);
  el.style.display=active?'block':'none';
  el.setAttribute('aria-hidden',String(!active));
 });
 document.querySelectorAll('[data-screen]').forEach(el=>{
  const active=el.dataset.screen===screen;
  el.classList.toggle('active',active);
  if(active)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');
 });
 syncProductionNavigation();
 if(screen==='home')renderHome();
 else if(screen==='plan')renderPlan();
 else if(screen==='gacha')renderGacha();
 else if(screen==='upgrade')renderUpgrade();
 else if(screen==='story')renderStory();
 else if(screen==='live')renderLive();
 else if(screen==='closet')renderCloset();
 window.scrollTo({top:0,behavior:'smooth'});
}
function statusCard(key,icon){const v=state.stats[key];return '<div class="stat-card"><div class="stat-top">'+statName(key)+'<span class="stat-icon">'+icon+'</span></div><div class="stat-number">'+v+'<small> / 100</small></div><div class="meter"><span style="width:'+v+'%"></span></div></div>';}
function nextStoryText(){const s=state.storyIndex;const char=idols[state.idol].name;const lines=[
 {label:'EPISODE 01 · THE FIRST STEP',title:'「センターに立ちたい」',body:'入学して初めての朝。掲示板に貼られた最終オーディションのポスターを見て、あなたは思わず足を止めた。\n\n7日後、学園でいちばん大きなステージが開かれる。けれど、同じ夢を追うライバル・凛音は、すでに完成されたスターだった。\n\n'+char+'「ねえ。簡単じゃないのはわかってる。でも……本気で目指してみない？」',choices:[['「絶対にセンターを取ろう！」','bold'],['「まずは自分たちらしいステージを作ろう」','kind'],['「仲間を集めて作戦会議しよう」','team']]},
 {label:'EPISODE 02 · A RIVAL',title:'「勝ちたい理由」',body:'練習室の鏡越しに、凛音と目が合った。\n\n凛音「勝つって言うだけなら簡単。あなたは、何を見せてくれるの？」\n\n言い返したい。でも、彼女の言葉が胸に残る。',choices:[['正面から勝負を宣言する','bold'],['相手の実力を認め、学べるところを探す','kind'],['自分たちの強みを仲間と話し合う','team']]},
 {label:'EPISODE 03 · THE CRACK',title:'「うまくいかない日」',body:'何度合わせても、振り付けがそろわない。焦りから言葉が強くなって、練習室に沈黙が落ちた。\n\n'+char+'「……このままじゃ、みんなバラバラになっちゃう」\n\nあなたは、どうする？',choices:[['いったん休憩して、全員の話を聞く','kind'],['目標を決め直して、もう一度合わせる','bold'],['それぞれの得意分野を活かす構成に変える','team']]},
 {label:'EPISODE 04 · THE SECRET',title:'「ライバルの涙」',body:'夜の練習室。ひとりで残っていた凛音が、初めて弱音をこぼした。\n\n凛音「期待されるほど、失敗できなくなる。あなたたちがまぶしく見える日もあるんだ」\n\nライバルは、ただの敵じゃないのかもしれない。',choices:[['「私も怖いよ」と本音を話す','kind'],['「それでもステージでは全力で勝負しよう」','bold'],['一緒に練習しようと誘う','team']]},
 {label:'EPISODE 05 · THE CHOICE',title:'「最後の作戦会議」',body:'オーディションまであと少し。歌を磨くか、ダンスをそろえるか、それとも表現で勝負するか。全部を完璧にする時間はない。\n\n'+char+'「何を選んでも、私たちのステージ。最後まで信じてる」',choices:[['歌を主役にする','vocal'],['ダンスを主役にする','dance'],['表現と絆を主役にする','charm']]}
];return lines[Math.min(s,lines.length-1)];}
const MISSION_KEY='etoile-academy-missions-v1';
function missionDate(d=new Date()){return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();}
function missionData(){let x;try{x=JSON.parse(localStorage.getItem(developerMode?DEV_MISSION_KEY:MISSION_KEY)||'{}')}catch(e){x={}}if(!x||typeof x!=='object')x={};const today=missionDate();if(x.day!==today){x.day=today;x.daily={activity:0,actions:0,live:0,story:0};x.claimed=[];x.loginClaimed=false;}const d=new Date();d.setDate(d.getDate()-((d.getDay()+6)%7));const week=missionDate(d);if(x.week!==week){x.week=week;x.weekly={actions:0,live:0,story:0};x.weekClaims=[];}x.daily=x.daily||{activity:0,actions:0,live:0,story:0};x.weekly=x.weekly||{actions:0,live:0,story:0};x.claimed=x.claimed||[];x.weekClaims=x.weekClaims||[];if(x.lastLogin!==today){const y=new Date();y.setDate(y.getDate()-1);x.streak=x.lastLogin===missionDate(y)?(x.streak||0)+1:1;x.lastLogin=today;x.loginClaimed=false;}try{localStorage.setItem(developerMode?DEV_MISSION_KEY:MISSION_KEY,JSON.stringify(x))}catch(e){}return x;}
function missionSave(x){try{localStorage.setItem(developerMode?DEV_MISSION_KEY:MISSION_KEY,JSON.stringify(x))}catch(e){}}
function missionRewards(r){state.jewels=(state.jewels||0)+(r.jewels||0);state.money=(state.money||0)+(r.money||0);state.fans=(state.fans||0)+(r.fans||0);state.tickets=(state.tickets||0)+(r.tickets||0);save();}
function renderMissions(){const panel=$('missionPanel');if(!panel)return;const d=missionData();const defs=[{id:'activity',label:'今日の活動を1回完了',goal:1,reward:{jewels:20,money:50},daily:true},{id:'actions',label:'レッスンを合計4回',goal:4,reward:{jewels:80,money:250}},{id:'live',label:'最終オーディションに挑戦',goal:1,reward:{jewels:50,fans:25}},{id:'story',label:'ストーリーを1回選択',goal:1,reward:{money:80,jewels:10}}];function row(m){const p=m.daily?d.daily:d.weekly;const claims=m.daily?d.claimed:d.weekClaims;const n=Math.min(m.goal,p[m.id]||0);const key=(m.daily?'d:':'w:')+m.id;const claimed=claims.includes(key);const rewards=Object.entries(m.reward).map(([k,v])=>(({jewels:'💎',money:'💰',fans:'♡',tickets:'🎟️'}[k])+'+'+v)).join(' ');return '<div class="mission-row"><div class="mission-info"><strong>'+m.label+'</strong><small>'+n+'/'+m.goal+' · '+rewards+'</small><div class="mission-meter"><span style="width:'+(n/m.goal*100)+'%"></span></div></div><button class="mission-claim" data-claim-mission="'+key+'" '+(claimed||n<m.goal?'disabled':'')+'>'+(claimed?'受取済':n>=m.goal?'受け取る':'未達成')+'</button></div>'; }const login=50+Math.min(6,(d.streak||1)-1)*10;panel.innerHTML='<div class="section-title"><h3>ミッション＆ログインボーナス</h3><small>報酬を受け取ろう</small></div><div class="mission-columns"><section class="card"><div class="card-head"><h3>☀ ログインボーナス</h3><span class="tag">連続 '+d.streak+' 日</span></div><p class="mission-login-note">今日の報酬：💎 '+login+'</p><button class="primary" data-claim-login '+(d.loginClaimed?'disabled':'')+'>'+(d.loginClaimed?'受取済':'受け取る')+'</button></section><section class="card"><div class="card-head"><h3>✦ デイリーミッション</h3><span class="tag">毎日更新</span></div>'+defs.filter(m=>m.daily).map(row).join('')+'</section><section class="card"><div class="card-head"><h3>🏆 ウィークリーミッション</h3><span class="tag">月曜更新</span></div>'+defs.filter(m=>!m.daily).map(row).join('')+'</section></div>';}
function missionProgress(type){const d=missionData();d.daily[type]=(d.daily[type]||0)+1;d.weekly[type]=(d.weekly[type]||0)+1;missionSave(d);}
function claimMission(key){const d=missionData();const daily=key.startsWith('d:');const id=key.slice(2);const m=(daily?[{id:'activity',goal:1,reward:{jewels:20,money:50}}]:[{id:'actions',goal:4,reward:{jewels:80,money:250}},{id:'live',goal:1,reward:{jewels:50,fans:25}},{id:'story',goal:1,reward:{money:80,jewels:10}}]).find(x=>x.id===id);const p=daily?d.daily:d.weekly,claims=daily?d.claimed:d.weekClaims;if(!m||claims.includes(key)||((p[id]||0)<m.goal)){toast('まだ達成していないよ。');return;}claims.push(key);missionRewards(m.reward);missionSave(d);renderHome();toast('ミッション報酬を受け取ったよ！');}
function claimLogin(){const d=missionData();if(d.loginClaimed){toast('今日は受取済みだよ。');return;}d.loginClaimed=true;missionRewards({jewels:50+Math.min(6,(d.streak||1)-1)*10});missionSave(d);renderHome();toast('ログインボーナスを受け取ったよ！');}
function renderHome(){recoverStamina();
 const homeIdol=localStorage.getItem(developerMode?DEV_HOME_IDOL_KEY:HOME_IDOL_KEY)||state.idol||'mirai';
 const idol=idols[homeIdol]||idols.mirai;
 const lines={
  mirai:['よろしくね！','私にできることなら、なんでも頑張るよ！','期待してくれてるなら、それに応えたいな。'],
  reika:['私も、もっと頑張らないといけませんね。','まだ自信はありません。でも、挑戦してみたいんです。','自分に何ができるのか、確かめてみたいです。'],
  komugi:['ねえねえ！一緒に練習しよーっ！','こむぎ、ずーっとアイドルになりたかったんだ！','次は絶対できるもん！'],
  meru:['みんなに、めるの可愛いところをいっぱい見てほしいな♡','はぁ！？ なんでめるがそんなことしなきゃいけないわけ！'],
  tsukiyo:['私にできることがあれば、いつでも言ってくださいね。','誰かの力になれるのって、素敵なことだと思うんです。','ふふ、大丈夫ですよ。逃げられないようにしておきますからね。'],
  arashi:['はーっはっはっは！私の勝ちだ！貴様のパフォーマンスも素晴らしかったがな！','お前、なかなかやるじゃないか！','さあ、次はどいつが私の相手をしてくれる！'],
  setsuna:['……あ、えっと。よろしくお願いします。','私、人と話すの……あんまり得意じゃなくて。','……もう少しだけ、ここにいてもいいですか？'],
  shinoha:['……あれ、もう始まってた？','頑張るのって、難しいね。私にはちょっと、向いてないかも。','でも……できないままなのは、少し悔しい。','ねえ。私がステージに立つのって、そんなに不思議？','……ふふ。今日はちょっとだけ、調子がいいみたい。'],
  ramu:['ごきげんよう！ 本日もよろしくお願いいたしますわ！','わたくし、もっと素敵なアイドルになりたいんです！','あらあら、そんなに簡単に信じてしまってよろしいのですか？','ふふっ、もちろん計算のうちですわ。','アイドルというものは、夢を売るお仕事でしょう？ でしたら、わたくし自身も商品価値を高めなくては。'],
  shion:['えっ！？ うわ忘れ物したかも！','私アイドルだからトイレ行かないよ！','〇〇と頑張れて楽しかったよ。','行け行け！ 勝てる勝てる！','あー、そういうのはちょっと受け付けてないんで。はい。'],
  arisu:['あははっ、そんな緊張せんでもええよ！','困ったときはお姉さんに任せとき！','ええやんええやん！ めっちゃええ感じやで！','頑張ってるん、ちゃんと見とるからな。','無理して笑わんでもええんよ。うちはいつでも味方やから。'],
  yuri:['あらあら、どうしたの？ そんなに慌てちゃって。','ふふ、ゆっくりでいいのよ。急がなくても大丈夫。','頑張ったわね。よしよし、えらいえらい。','そんな顔されたら、もっと甘やかしたくなっちゃうわ。','ステージの上では、私のことをいっぱい見ていてね？'],
  haruka:['その程度で満足するつもり？ まだ先があるでしょう。','努力した時間は裏切らない。けれど、努力しただけで勝てるほど甘くもないわ。','私を目標にするのは構わない。でも、追いつくつもりなら覚悟して。','未来なら大丈夫。あの子は、私が思っているよりずっと強いから。','……期待しているわ。あなたにも、未来にも。','あの子の期待を裏切るわけにはいかない。それだけは、絶対に。']
 }; const quotes=lines[homeIdol]||[idol.voice||'今日もよろしくね。'];
 const quote=quotes[(state.homeLineIndex||0)%quotes.length];
 const picker=Object.entries(idols).map(([id,x])=>'<button class="home-idol-choice '+(id===homeIdol?'selected':'')+'" data-home-idol="'+id+'">'+x.emoji+' '+x.name+'</button>').join('');
 $('dayBadge').textContent='MY PAGE';
 $('screen-home').innerHTML='<div class="mypage-top"><span class="eyebrow">ÉTOILE ACADEMY · MY PAGE</span><span class="mypage-day">日常のひととき · 妖精 Lv.'+getFairyMeta().level+'</span></div><section class="mypage-stage idol-'+homeIdol+'"><div class="mypage-glow"></div><div class="mypage-copy"><span class="eyebrow">WELCOME BACK</span><h1>'+esc(idol.name)+'</h1><p>'+esc(idol.role)+'</p><div class="idol-dialogue"><span class="dialogue-label">VOICE</span><p id="homeIdolLine">'+esc(quote)+'</p><button class="dialogue-next" data-home-line>別のセリフを聞く ↻</button></div></div><div class="mypage-portrait" aria-label="'+esc(idol.name)+'">'+idolPortrait(homeIdol)+'</div><div class="mypage-caption">TODAY WITH　✦　'+esc(idol.name)+'</div></section><section class="home-idol-setting"><span class="eyebrow">HOME IDOL</span><strong>ホームに遊びに来てくれるアイドル</strong><div class="home-idol-choices">'+picker+'</div></section><section class="home-production-entry"><div><span class="eyebrow">FAIRY SUPPORT</span><h2>妖精としてアイドルをサポート</h2><p>アイドルと一緒に、レッスンとステージに向き合おう。</p></div><div class="stamina-home">スタミナ <strong>'+state.stamina+' / '+STAMINA_MAX+'</strong><small>'+staminaLabel()+'（30分で1回復）</small><br>体力 <strong>'+state.trainingStamina+' / '+trainingStaminaMax()+'</strong><small>育成中の行動・カード使用で消費</small></div><button class="primary" data-start-production '+(state.stamina<1?'disabled':'')+'>サポートを始める　→</button></section><div class="mypage-shortcuts"><button class="mypage-link" data-go="gacha"><span>✧</span><b>ガチャ</b><small>衣装との出会い</small></button><button class="mypage-link" data-go="closet"><span>♔</span><b>衣装ルーム</b><small>衣装スキル強化</small></button><button class="mypage-link" data-go="story"><span>▤</span><b>ストーリー</b><small>物語を読む</small></button><button class="mypage-link" data-open-archive="idea"><span>📓</span><b>アイデア帳</b><small>'+loadIdeaBooks().length+'冊 · ボーナス</small></button><button class="mypage-link" data-open-archive="scrap"><span>🗂</span><b>スクラップ</b><small>'+loadScraps().length+'枚 · 記録/画像</small></button></div>';
}
function lessonDecision(key){
 const current=Number(state.stats[key])||0,room=Math.max(0,100-current),bond=Number(state.stats.bond)||0;
 const bondGain=bond<50?2:bond<80?1:0;
 const potential=room>=20?'大きい':room>=8?'まだある':room>0?'少ない':'上限';
 const bondStatus=bond<35?'絆を育てる余地が大きい':bond<65?'絆もまだ伸ばせる':bond<85?'絆は十分育っている':'絆はかなり深まっている';
 const stats=[['vocal',state.stats.vocal],['dance',state.stats.dance],['charm',state.stats.charm]].sort((a,b)=>b[1]-a[1]);
 const labels={vocal:'ボーカル',dance:'ダンス',charm:'表現力'};
 return {current,room,bond,bondGain,potential,bondStatus,scoreFocusLabel:labels[stats[0][0]],scoreWeakLabel:labels[stats[2][0]]};
}
function festivalRivalBase(){return FESTIVAL_RIVAL_TARGET;}
function festivalRivalRange(){return {min:FESTIVAL_RIVAL_TARGET,max:FESTIVAL_RIVAL_TARGET};}
function projectedFestivalLiveScore(){
 const avgPower=(state.stats.vocal+state.stats.dance+state.stats.charm)/3,costume=costumes.find(x=>x.id===state.equipped);
 return Math.round((10.5+avgPower*.42+Math.floor(state.stats.bond*.12)+(costume?.bonus||0))*3+6.5+(getFairyMeta().level-1)*3);
}

function trainingStaminaGaugeHtml(variant='plan'){
 const cur=Math.max(0,Number(state?.trainingStamina)||0),max=Math.max(1,trainingStaminaMax());
 const pct=Math.max(0,Math.min(100,Math.round((cur/max)*100)));
 const level=pct<=20?'danger':pct<=40?'caution':'ok';
 const label=level==='danger'?'体力ピンチ！':level==='caution'?'やや低下':'体力';
 return '<div class="stamina-gauge stamina-gauge-'+variant+' stamina-'+level+'" role="meter" aria-label="体力" aria-valuemin="0" aria-valuemax="'+max+'" aria-valuenow="'+cur+'"><div class="stamina-gauge-head"><span>♥ '+label+'</span><strong>'+cur+' <small>/ '+max+'</small></strong></div><div class="stamina-gauge-track"><span style="width:'+pct+'%"></span></div></div>';
}
function pendingCardBannerHtml(){if(!state?.pendingCardPick?.choices?.length)return '';return '<div class="card pending-card-banner"><div class="card-head"><h3>🃏 今日のスキルカード獲得</h3><span class="tag">3択</span></div><p class="subcopy">活動のごほうびカードを選べるよ！ 同じカードを選ぶと強化（+）されるよ。</p><button class="primary wide" data-open-card-pick>スキルカードを選ぶ（3択）→</button></div>';}
function renderDeckSummaryHtml(allowUpgrade=false){const deck=state?.cardDeck||[];if(!deck.length)return '<div class="empty-state">まだスキルカードを獲得していないよ。日々のレッスンや活動で集めよう！</div>';return '<div class="deck-summary-grid">'+deck.map((entry,idx)=>{const def=SKILL_CARD_MAP[entry.id];if(!def)return '';const up=!!entry.upgraded,cost=up?def.upgradedCost:def.cost,desc=up?def.upgradedDesc:def.desc;return '<div class="deck-summary-card rarity-'+def.rarity+(up?' is-upgraded':'')+'"><div class="card-badge-row"><span class="rarity-badge rarity-'+def.rarity+'">'+RARITY_LABELS[def.rarity]+'</span><span class="kind-badge kind-'+def.kind+'">'+(def.kind==='active'?'アクティブ':'メンタル')+'</span><span class="cost-badge">体力 '+cost+'</span></div><strong>'+def.icon+' '+esc(def.name)+(up?'+':'')+'</strong><small>'+esc(desc)+'</small>'+(allowUpgrade?'<button class="secondary" data-prep-upgrade-card="'+idx+'" '+(up||state.prepPoints<3?'disabled':'')+'>'+(up?'強化済み':'強化する · 3pt')+'</button>':'')+'</div>';}).join('')+'</div>';}
function renderStoryDay(){if(state.storySeen.includes(state.storyIndex)&&!state.dayActivityDone){const unread=[0,1,2,3,4].find(i=>!state.storySeen.includes(i));if(unread!==undefined)state.storyIndex=unread;}const story=nextStoryText(),alreadySeen=state.storySeen.includes(state.storyIndex),done=!!state.dayActivityDone||alreadySeen,choices=done?'<div class="notice">'+(state.dayActivityDone?'今日は活動終了。':'このエピソードは読了済みだよ。次の日へ進もう。')+'</div>':story.choices.map((c,i)=>'<button class="choice-btn" data-story-choice="'+i+'">'+['A','B','C'][i]+'　'+c[0]+'</button>').join('');$('screen-plan').innerHTML='<div class="production-heading"><div class="section-head"><div class="eyebrow">DAY 02 · STORY</div><h2>パラメータアップストーリー</h2><p>'+esc(story.body)+'</p></div><button class="secondary production-menu-button" data-open-production-menu>メニュー ☰</button></div>'+trainingStaminaGaugeHtml('plan')+'<div class="choice-stack">'+choices+'</div>'+pendingCardBannerHtml()+restButtonHtml()+'<button class="primary wide" data-next-day '+(!done?'disabled':'')+'>3日目へ →</button>';}
function renderBusinessDay(){const done=!!state.dayActivityDone;$('screen-plan').innerHTML='<div class="production-heading"><div class="section-head"><div class="eyebrow">DAY 04 · BUSINESS</div><h2>営業活動</h2><p>ミニライブでファンを増やすか、配信で少し体力を回復するか選ぼう。</p></div><button class="secondary production-menu-button" data-open-production-menu>メニュー ☰</button></div>'+trainingStaminaGaugeHtml('plan')+'<div class="choice-stack">'+(done?'<div class="notice">今日の営業は完了。</div>':'<button class="primary" data-business-choice="mini">ミニライブに出演する<small>ファン +20 · 準備ポイント +3</small></button><button class="secondary" data-business-choice="stream">配信をする<small>体力 +'+STREAM_STAMINA_RECOVERY+' · ファン +5 · 準備ポイント +3</small></button>')+'</div>'+pendingCardBannerHtml()+restButtonHtml()+'<button class="primary wide" data-next-day '+(!done?'disabled':'')+'>5日目へ →</button>';}
function restButtonHtml(){const used=(state.restUsedDays||[]).includes(state.day),done=!!state.dayActivityDone;return '<div class="card"><h3>休息</h3><p>休息すると今日はほかの活動を選べない。体力を '+REST_STAMINA_RECOVERY+' 回復（1日1回）。</p><button class="secondary wide" data-rest-day '+(used||done||state.trainingStamina>=trainingStaminaMax()?'disabled':'')+'>'+(used||done?'今日は活動終了':state.trainingStamina>=trainingStaminaMax()?'体力は満タン':'休息する　+'+REST_STAMINA_RECOVERY)+'</button></div>';}
function restToday(){if(state.dayActivityDone||(state.restUsedDays||[]).includes(state.day))return;const n=recoverTrainingStamina(REST_STAMINA_RECOVERY);if(n<=0)return;state.restUsedDays.push(state.day);state.dayActivityDone=true;state.lessonPhase='complete';state.actions=0;state.lessonIndex=Math.max(1,Number(state.lessonIndex)||0);save();renderPlan();renderHome();toast('休息したよ。今日はこれで活動終了！ 体力 +'+n);setTimeout(()=>offerDayEnd(),350);}
function chooseBusiness(kind){if(state.day!==4||state.dayActivityDone)return;if(kind==='stream'){const n=recoverTrainingStamina(STREAM_STAMINA_RECOVERY);state.fans+=5;addLog('📱','配信で体力 +'+n+'、ファン +5。');}else{state.fans+=20;state.stats.bond=clamp(state.stats.bond+2);addLog('🎤','ミニライブでファン +20、絆 +2。');}state.prepPoints=(state.prepPoints||0)+3;state.dayActivityDone=true;missionProgress('activity');offerDailyCardPick('営業活動');save();renderPlan();renderHome();toast('営業完了！ 準備ポイント +3。スキルカードを選ぼう！');}
const prepSkillDefinitions=[{id:'voice-note',name:'ボーカル強化カード',type:'vocal',base:18,icon:'🎤',desc:'ボーカルのスキルカード。18pt。'},{id:'dance-step',name:'ステップアップカード',type:'dance',base:18,icon:'💃',desc:'ダンスのスキルカード。18pt。'},{id:'charm-light',name:'スポットライトカード',type:'charm',base:18,icon:'✨',desc:'表現のスキルカード。18pt。'}];
function renderPrepDeckCompactHtml(){
 const deck=state?.cardDeck||[];
 if(!deck.length)return '<div class="prep-empty-deck">獲得済みスキルカードなし</div>';
 return '<div class="prep-deck-list">'+deck.map((entry,idx)=>{
  const def=SKILL_CARD_MAP[entry.id];if(!def)return '';
  const up=!!entry.upgraded,cost=up?def.upgradedCost:def.cost,desc=up?def.upgradedDesc:def.desc;
  return '<div class="prep-deck-row rarity-'+def.rarity+(up?' is-upgraded':'')+'"><span class="prep-deck-icon">'+def.icon+'</span><div class="prep-deck-body"><div class="prep-deck-top"><span class="rarity-badge rarity-'+def.rarity+'">'+RARITY_LABELS[def.rarity]+'</span><strong>'+esc(def.name)+(up?'+':'')+'</strong><span class="cost-badge">体力 '+cost+'</span></div><small>'+esc(desc)+'</small></div><button class="secondary prep-upgrade-btn" data-prep-upgrade-card="'+idx+'" '+(up||state.prepPoints<3?'disabled':'')+'>'+(up?'済':'強化 3pt')+'</button></div>';
 }).join('')+'</div>';
}
function renderExamPreparation(){
 const owned=state.ownedSkillCards||[];
 const used=(state.restUsedDays||[]).includes(state.day),done=!!state.dayActivityDone;
 const restDisabled=used||done||state.trainingStamina>=trainingStaminaMax();
 const statBtns=[['vocal','🎤','Vo'],['dance','💃','Da'],['charm','✨','Vi']].map(([k,ic,lbl])=>'<button class="secondary prep-chip-btn" data-prep-stat="'+k+'" '+(state.prepPoints<3?'disabled':'')+'><b>'+ic+' '+lbl+' +4</b><small>3pt</small></button>').join('');
 const skillBtns=prepSkillDefinitions.map(c=>{const has=owned.includes(c.id);const short=c.type==='vocal'?'Vo18':c.type==='dance'?'Da18':'Vi18';return '<button class="secondary prep-chip-btn" data-prep-skill="'+c.id+'" '+(has||state.prepPoints<5?'disabled':'')+'><b>'+c.icon+' '+short+'</b><small>'+(has?'獲得済':'5pt')+'</small></button>';}).join('');
 const actionBtn=state.festivalBattleCompleted?'<button class="primary wide prep-start-btn" data-festival-ending>結果を見る →</button>':'<button class="primary wide prep-start-btn" data-start-festival>最終オーディション開始 →</button>';
 $('screen-plan').innerHTML='<div class="prep-compact"><div class="prep-top-bar"><div><span class="eyebrow">DAY 07 · FINAL PREP</span><h2>最終オーディション準備</h2></div><button class="secondary production-menu-button" data-open-production-menu>☰</button></div><div class="prep-status-strip">'+trainingStaminaGaugeHtml('compact')+'<div class="prep-pt-pill"><span>準備</span><strong>'+(state.prepPoints||0)+'<em>pt</em></strong></div></div>'+actionBtn+'<section class="prep-panel"><div class="prep-panel-head"><h3>回復・強化ショップ</h3><small>1週間で貯めたptを消費</small></div><div class="prep-row-2"><button class="secondary prep-chip-btn" data-prep-recover '+(state.prepPoints<4||state.trainingStamina>=trainingStaminaMax()?'disabled':'')+'><b>♥ 体力 +20</b><small>4pt</small></button><button class="secondary prep-chip-btn" data-rest-day '+(restDisabled?'disabled':'')+'><b>🛌 休息 +'+REST_STAMINA_RECOVERY+'</b><small>'+(used||done?'使用済':state.trainingStamina>=trainingStaminaMax()?'満タン':'無料')+'</small></button></div><div class="prep-sub-label">能力アップ</div><div class="prep-row-3">'+statBtns+'</div><div class="prep-sub-label">パフォーマンスカード追加</div><div class="prep-row-3">'+skillBtns+'</div></section><section class="prep-panel"><div class="prep-panel-head"><h3>マイデッキ（'+(state.cardDeck?.length||0)+'枚）</h3><small>未強化は3ptで強化</small></div>'+renderPrepDeckCompactHtml()+'</section></div>';
}
function buyPrepRecovery(){if(state.prepPoints<4||state.trainingStamina>=trainingStaminaMax())return;state.prepPoints-=4;const n=recoverTrainingStamina(20);save();renderPlan();toast('体力を '+n+' 回復したよ。');}
function buyPrepStat(k){if(!['vocal','dance','charm'].includes(k)||state.prepPoints<3)return;state.prepPoints-=3;state.stats[k]=clamp(state.stats[k]+4);state.prepItems.push(k);save();renderPlan();toast(statName(k)+' +4！');}
function buyPrepSkill(id){const c=prepSkillDefinitions.find(x=>x.id===id);if(!c||state.prepPoints<5||state.ownedSkillCards.includes(id))return;state.prepPoints-=5;state.ownedSkillCards.push(id);save();renderPlan();toast(c.name+'を獲得！');}
function buyPrepUpgradeCard(idx){const entry=state.cardDeck?.[idx];if(!entry||entry.upgraded||state.prepPoints<3)return;state.prepPoints-=3;entry.upgraded=true;save();renderPlan();sfx('win');toast((SKILL_CARD_MAP[entry.id]?.name||'カード')+'を強化（+）したよ！');}
function renderPlan(){
 if(!state.productionActive){$('screen-plan').innerHTML='<div class="empty-state">アイドルの活動を始めると、ここでレッスンが始まるよ。</div>';return;}
 if($('dayBadge'))$('dayBadge').textContent='SEASON 01 · DAY '+state.day;
 if(state.day===2){renderStoryDay();return;}
 if(state.day===4){renderBusinessDay();return;}
 if(state.day===7){renderExamPreparation();return;}
 const schedule=state.lessonSchedule||[];
 const current=state.dayActivityDone?null:(schedule[state.lessonIndex]||null);
 const progress=current?'<span class="lesson-step current">'+lessonIcons[current]+' '+lessonLabels[current]+'</span>':'<span class="lesson-step done">✓ 完了</span>';
 let activity='';
 if(current){
  const d=lessonDecision(current);
  const factors='<div class="lesson-factors"><div class="factor-card"><small>伸びしろ · '+statName(current)+'</small><strong>'+d.current+' / 100</strong><span>残り '+d.room+' · '+d.potential+'</span></div><div class="factor-card"><small>絆 · '+d.bond+' / 100</small><strong>'+d.bondStatus+'</strong><span>「気持ちを支える」で絆 +'+d.bondGain+'</span></div><div class="factor-card"><small>ステージで活きる力</small><strong>'+d.scoreFocusLabel+'</strong><span>現在の最高能力。低い分野は '+d.scoreWeakLabel+'</span></div></div>';
  activity='<div class="lesson-current"><div class="eyebrow">IDOL-SELECTED LESSON · DAY '+state.day+'</div><div class="lesson-current-icon">'+lessonIcons[current]+'</div><h3>'+lessonLabels[current]+'レッスン</h3><p>'+esc(idols[state.idol].name)+'が決めた今日のレッスン。妖精は支え方を選ぼう。</p>'+factors+'<div class="lesson-approach-grid"><button class="secondary" data-lesson-approach="steady"><strong>安定を優先</strong><small>確実に能力を伸ばす</small></button><button class="primary" data-lesson-approach="challenge"><strong>限界に挑戦</strong><small>成功すれば大きく成長。失敗しても前進</small></button><button class="secondary" data-lesson-approach="bond"><strong>気持ちを支える</strong><small>能力と絆を一緒に育てる</small></button></div></div>';
 }else{
  activity='<div class="lesson-current"><h3>今日のレッスンはすべて終了！</h3><p>次の日の活動に備えよう。</p></div>';
 }
 $('screen-plan').innerHTML='<div class="production-heading"><div class="section-head"><div class="eyebrow">WEEKLY ACTIVITY · DAY '+state.day+' / 7</div><h2>'+esc(idols[state.idol].name)+'の今日のレッスン</h2><p>1日につきレッスンは1回。レッスン後にスキルカードを1枚獲得できるよ。</p></div><button class="secondary production-menu-button" data-open-production-menu>メニュー ☰</button></div>'+trainingStaminaGaugeHtml('plan')+activeArchiveBannerHtml()+'<div class="produce-status"><div class="stats-grid">'+statusCard('vocal','♫')+statusCard('dance','♧')+statusCard('charm','✧')+statusCard('bond','♡')+'</div><div class="produce-wallet">準備ポイント '+(state.prepPoints||0)+'　·　💎 '+state.jewels+'　♡ '+state.fans+'　💰 '+(state.money||0)+'</div></div><div class="lesson-schedule"><div class="section-title"><h3>今日のレッスン</h3><small>1日1回 · 残り '+state.actions+'</small></div><div class="lesson-steps">'+progress+'</div></div>'+activity+pendingCardBannerHtml()+'<div class="card"><div class="card-head"><h3>獲得済みスキルカード</h3><span class="tag">'+(state.cardDeck?.length||0)+'枚</span></div>'+renderDeckSummaryHtml(false)+'</div><div class="card"><div class="card-head"><h3>今日のログ</h3><span class="tag">'+state.logs.length+'件</span></div><div class="log-list">'+(state.logs.slice(-4).reverse().map(l=>'<div class="log-item"><span>'+l.icon+'</span><div>'+esc(l.text)+'</div></div>').join('')||'<div class="empty-state">今日の活動はまだ始まっていないよ。</div>')+'</div></div>'+restButtonHtml()+(current?'':'<button class="primary wide" data-next-day>次の日へ →</button>');
}
function renderStory(){
 const s=nextStoryText();const already=state.storySeen.includes(state.storyIndex);
 const episodeTitles=['「センターに立ちたい」','「勝ちたい理由」','「うまくいかない日」','「ライバルの涙」','「最後の作戦会議」'];
 $('screen-story').innerHTML='<div class="section-head"><div class="eyebrow">STORY MODE · '+s.label+'</div><h2>最終オーディションまでの7日間</h2><p>読み終えたエピソードも、いつでも選んで読み直せるよ。</p></div><div class="episode-archive"><button class="secondary wide" data-read-prologue>✦ プロローグを読み直す</button><div class="eyebrow">EPISODE ARCHIVE · 読み直す</div><div class="choice-stack episode-archive-list">'+episodeTitles.map((title,i)=>'<button class="choice-btn" data-read-story="'+i+'">'+(state.storySeen.includes(i)?'✓ ':'')+'EP '+String(i+1).padStart(2,'0')+'　'+title+(i===state.storyIndex?'　◀':'')+'</button>').join('')+'</div></div><div class="story-layout"><div class="story-stage"><div class="scene-label">'+s.label+'</div><h2>'+s.title+'</h2><p>'+esc(s.body)+'</p>'+(already?'<div class="notice">読了済みエピソード（選択結果は保存されています）。何度でも読み直せるよ。</div>':'<div class="choice-stack">'+s.choices.map((c,i)=>'<button class="choice-btn" data-story-choice="'+i+'">'+['A','B','C'][i]+'　'+c[0]+'</button>').join('')+'</div>')+(state.storyIndex<4?'<button class="secondary wide" data-next-story>次のエピソードへ →</button>':'<div class="notice">オーディション本番が近い。最後の準備をしよう。</div>')+'</div><aside class="story-side"><div class="cast-big">'+idolPortrait(state.idol)+'</div><strong>'+esc(idols[state.idol].name)+'</strong><p>'+esc(idols[state.idol].role)+'</p><div class="eyebrow">YOUR CHOICES</div><div class="log-list">'+(state.storySeen.length?state.storySeen.map(i=>'<div class="log-item"><span>✦</span><div>エピソード '+(i+1)+' をクリア</div></div>').join(''):'<div class="empty-state">まだ選択していないよ。</div>')+'</div></aside></div>';
}
function renderLive(){
 if(!state.productionActive){$('screen-live').innerHTML='<div class="empty-state">活動開始後にオーディションへ挑戦できるよ。</div>';return;}
 if($('dayBadge'))$('dayBadge').textContent='SEASON 01 · DAY '+state.day;
 const live=$('screen-live');
 if(!battle&&!state.ending&&state.festivalBattleCompleted){
  const won=!!state.festivalWon,score=state.festivalScore??0,rival=state.festivalRivalScore??FESTIVAL_RIVAL_TARGET;
  live.innerHTML='<div class="production-heading"><div class="section-head"><div class="eyebrow">AUDITION RESULT</div><h2>ステージの結果</h2></div><button class="secondary production-menu-button" data-open-production-menu>メニュー ☰</button></div><div class="ending-card"><div class="end-icon">'+(won?'🏆':'✨')+'</div><h2>'+(won?'勝利！あなたたちのステージ！':'惜敗。でも、ここから強くなる。')+'</h2><p>最終スコア '+score+' 対 '+rival+'</p><button class="primary wide" data-festival-ending>オーディション結果を見る →</button></div>';
  return;
 }
 if(!battle&&!state.ending&&state.day<7){live.innerHTML='<div class="empty-state">最終オーディションは7日目に行われるよ。</div>';return;}
 if(battle&&!battle.finished){
  const turnLabel=LIVE_TURN_LABELS[battle.turnType]||'ライブ';
  const turnIcon=battle.turnType==='vocal'?'🎤':battle.turnType==='dance'?'💃':'✨';
  const effect=battle.effect?'<div class="battle-skill-effect floating-skill-toast"><span>'+battle.effect.icon+'</span><div><strong>'+esc(battle.effect.title)+'</strong><small>'+esc(battle.effect.detail)+'</small></div></div>':'';
  const remainingPlays=Math.max(0,(battle.maxPlaysThisTurn||1)-(battle.playsThisTurn||0));
  const buffChips=[];
  if(battle.permParamBonus>0)buffChips.push('<span class="buff-chip">パラ+'+battle.permParamBonus+'</span>');
  if(battle.tempParamBonus>0)buffChips.push('<span class="buff-chip buff-temp">今T+'+battle.tempParamBonus+'</span>');
  if(battle.nextTurnParamBonus>0)buffChips.push('<span class="buff-chip buff-next">次T+'+battle.nextTurnParamBonus+'</span>');
  if(battle.paramBoostTurns>0)buffChips.push('<span class="buff-chip buff-param">パラ量+50%·'+battle.paramBoostTurns+'T</span>');
  const totalScorePct=(battle.permScorePct||0)+(battle.scoreBoostTurns>0?25:0)+(battle.mythTurns>0?250:0);
  if(totalScorePct>0)buffChips.push('<span class="buff-chip buff-score">スコア+'+totalScorePct+'%'+(battle.scoreBoostTurns>0?'('+battle.scoreBoostTurns+'T)':'')+'</span>');
  if(battle.hairstyleActive)buffChips.push('<span class="buff-chip buff-gold">ヘア+5</span>');
  if(battle.costReduceTurns>0)buffChips.push('<span class="buff-chip buff-green">軽減-30%·'+battle.costReduceTurns+'T</span>');
  if(battle.mythTurns>0)buffChips.push('<span class="buff-chip buff-myth">神話×2·'+battle.mythTurns+'T</span>');
  if(battle.earlySleepTurn===battle.turn-1)buffChips.push('<span class="buff-chip buff-gold">早寝連携</span>');
  const curStamina=Math.max(0,Number(state.trainingStamina)||0),maxStamina=Math.max(1,trainingStaminaMax());
  const staPct=Math.max(0,Math.min(100,Math.round((curStamina/maxStamina)*100)));
  const staLv=staPct<=20?'danger':staPct<=40?'caution':'ok';
  const canPlayAny=battle.hand.some(c=>curStamina>=effectiveCardCost(c));
  const handHtml=battle.hand.map((c,i)=>{
   const cost=effectiveCardCost(c);
   const affordable=curStamina>=cost;
   const disabled=battle.cardSelectionPending||battle.waiting||!affordable;
   const isSkill=!!c.defId;
   const rarityCls=isSkill?' rarity-'+c.rarity:'';
   const matchTurn=!isSkill&&c.type===battle.turnType;
   const shortTag=isSkill?'<span class="rarity-badge rarity-'+c.rarity+'">'+RARITY_LABELS[c.rarity]+'</span>':'<span class="type-badge type-'+c.type+(matchTurn?' type-match':'')+'">'+LIVE_CARD_LABELS[c.type]+(matchTurn?'★':'')+'</span>';
   const kindTag='<span class="kind-badge kind-'+(c.kind||'active')+'">'+(c.kind==='mental'?'メ':'ア')+'</span>';
   const onceTag=c.singleUse?'<span class="once-badge">1回</span>':'';
   const descText=isSkill?esc(c.desc):('基礎 '+c.base+'pt'+(matchTurn?' · 一致×1.5':''));
   const extraNote=(c.defId==='early-rise'&&battle.earlySleepTurn===battle.turn-1)?'<b class="combo-ready-note">✦ 早寝連携+1回</b>':'';
   return '<button class="performance-card battle-card-compact'+rarityCls+(matchTurn?' is-turn-match':'')+(battle.selectedCardIndex===i?' card-selected':'')+'" data-play-card="'+i+'" '+(disabled?'disabled':'')+' aria-pressed="'+(battle.selectedCardIndex===i?'true':'false')+'"><span class="picon">'+c.icon+'</span><div class="bcard-body"><div class="bcard-head">'+shortTag+kindTag+onceTag+'<strong>'+esc(c.name)+'</strong></div><small>'+descText+'</small>'+extraNote+'</div><div class="bcard-cost'+(!affordable?' cost-short':'')+'"><small>体力</small><b>'+cost+'</b></div></button>';
  }).join('');
  const scoreDiff=battle.player-battle.rival;
  const diffLabel=scoreDiff>=0?'+'+scoreDiff:String(scoreDiff);
  const hudHtml='<div class="battle-hud-sticky"><div class="battle-hud-top"><span class="hud-turn">T'+(battle.turn+1)+'/'+battle.turnCount+'</span><span class="hud-type hud-type-'+battle.turnType+'">'+turnIcon+' '+turnLabel+'</span><span class="hud-plays">残<b>'+remainingPlays+'</b>回</span><button class="hud-menu-btn" data-open-production-menu aria-label="メニュー">☰</button></div><div class="battle-sta-inline stamina-'+staLv+'" role="meter" aria-label="体力" aria-valuemin="0" aria-valuemax="'+maxStamina+'" aria-valuenow="'+curStamina+'"><span class="sta-txt">♥ <b>'+curStamina+'</b><small>/'+maxStamina+'</small></span><div class="sta-bar"><span style="width:'+staPct+'%"></span></div></div><div class="battle-score-row"><div><small>あなた</small><strong>'+battle.player+'</strong></div><div class="score-vs"><small>差</small><b class="'+(scoreDiff>=0?'ahead':'behind')+'">'+diffLabel+'</b></div><div><small>凛音</small><strong>'+battle.rival+'</strong></div><div><small>コンボ</small><strong>'+battle.combo+'x</strong></div></div><div class="battle-piles-strip"><span>山'+(battle.deck?.length||0)+' 捨'+(battle.discard?.length||0)+' 除'+(battle.exhausted?.length||0)+'</span>'+(buffChips.length?'<div class="buff-chips-scroll">'+buffChips.join('')+'</div>':'')+'</div></div>';
  const actionFooter=(!canPlayAny&&!battle.waiting?'<button class="secondary wide battle-action-btn" data-skip-turn>体力不足：スキップ（+'+TURN_SKIP_STAMINA_RECOVERY+'回復）</button>':'')+(battle.waiting?'<button class="primary wide battle-action-btn" data-next-turn>'+(battle.turn>=battle.turnCount-1?'結果を見る →':'次のターンへ →')+'</button>':'');
  live.innerHTML='<div class="live-stage live-stage-compact">'+hudHtml+'<div class="performance-options battle-hand-compact">'+handHtml+'</div><div class="live-log live-log-compact" id="battleLog">'+esc(battle.log||'手札からカードを選ぼう。')+'</div>'+actionFooter+'</div>'+effect;
  return;
 }
 if(battle&&battle.finished){
  const nextAction=battle.mode==='festival'?'<button class="primary wide" data-festival-ending>オーディション結果を見る →</button>':(state.day>=7?'<button class="primary wide" data-start-festival>最終オーディションへ →</button>':'<button class="secondary wide" data-next-day>休んで次の日へ →</button>');
  live.innerHTML='<div class="production-heading"><div class="section-head"><div class="eyebrow">AUDITION RESULT</div><h2>ステージの結果</h2></div><button class="secondary production-menu-button" data-open-production-menu>メニュー ☰</button></div><div class="ending-card"><div class="end-icon">'+(battle.won?'🏆':'✨')+'</div><h2>'+(battle.won?'勝利！あなたたちのステージ！':'惜敗。でも、ここから強くなる。')+'</h2><p>最終スコア '+(battle.mode==='festival'?battle.finalScore:battle.player)+' 対 '+battle.rival+'<br>ファン +'+battle.rewardFans+' · ジュエル +'+battle.rewardJewels+(battle.won?' · 絆 +3':' · 絆 +1')+'</p>'+(state.actions<=0&&!state.ending?nextAction:'')+'</div>';
  return;
 }
 live.innerHTML='<div class="production-heading"><div class="section-head"><div class="eyebrow">AUDITION BATTLE · LIVE PERFORMANCE</div><h2>'+(state.ending?'オーディション結果':'オーディションに挑戦')+'</h2><p>能力と選択がスコアに反映される、ターン制の戦略バトル。勝てばファンとジュエルを獲得できる。</p></div><button class="secondary production-menu-button" data-open-production-menu>メニュー ☰</button></div><div class="live-stage"><div class="eyebrow">LIVE BATTLE · VS RINNE</div><h2>'+(state.day>=7?'最終オーディション':'校内オーディション')+'</h2><p>'+(state.day>=7?'7日間の努力を、最後のステージにぶつけよう。':'本番に向けて今の実力を試そう。')+' ライブ参加は1日1回。参加費は'+(state.day>=7?'無料（最終オーディション）':'💎10')+'。</p><div class="live-metrics"><div class="live-metric"><small>歌唱力</small><strong>'+state.stats.vocal+'</strong></div><div class="live-metric"><small>ダンス</small><strong>'+state.stats.dance+'</strong></div><div class="live-metric"><small>表現力</small><strong>'+state.stats.charm+'</strong></div></div><div class="live-log">相棒：'+esc(idols[state.idol].name)+' · 衣装：'+esc(costumes.find(c=>c.id===state.equipped)?.name||'はじまりの制服')+'<br>ターン分野はランダム。手札は山札から3枚（早起きサーチ時は＋1枚）。</div><button class="primary wide" data-start-festival '+(state.day!==7||state.festivalBattleCompleted?'disabled':'')+'>最終オーディションに参加する →</button>'+'</div>';
}
function renderUpgrade(){if(!state.productionActive){$('screen-upgrade').innerHTML='<div class="empty-state">活動開始後に利用できるよ。</div>';return;}
 const levels=state.lessonLevels||{vocal:1,dance:1,charm:1};
 const labels={vocal:'ボーカルレッスン',dance:'ダンスレッスン',charm:'表現レッスン'};
 const icons={vocal:'🎤',dance:'💃',charm:'✨'};
 const normalCards=['vocal','dance','charm'].map(k=>{const lv=levels[k]||1,cost=100*lv;return '<div class="card"><div class="card-head"><h3>'+icons[k]+' '+labels[k]+'</h3><span class="tag">Lv.'+lv+'</span></div><p class="subcopy">'+({vocal:'歌唱力の成長効率を上げる。',dance:'ダンスの成長効率を上げる。',charm:'表現力の成長効率を上げる。'}[k])+'</p><button class="secondary" data-open-upgrade="'+k+'">強化する</button><div class="upgrade-controls" data-upgrade-panel="'+k+'" hidden><p>Lv.'+lv+' → Lv.'+(lv+1)+'　必要なお金：💰 '+cost+'</p><button class="primary" data-upgrade-lesson="'+k+'" '+((state.money||0)<cost||lv>=10?'disabled':'')+'>'+(lv>=10?'最大レベル':'Lv.'+(lv+1)+'に上げる')+'</button></div></div>';}).join('');
 $('screen-upgrade').innerHTML='<div class="section-head"><div class="eyebrow">TRAINING & ENHANCEMENT</div><h2>育成強化ルーム</h2><p>ボーカル・ダンス・表現の3種類のレッスンを強化しよう。それぞれ最大Lv.10まで強化できるよ。</p></div><div class="section-title"><h3>💰 '+(state.money||0)+'　🎟️ '+(state.tickets||0)+'　💎 '+state.jewels+'</h3><small>通常レッスン最大 Lv.10</small></div><div class="action-grid">'+normalCards+'</div>';
}
function gachaPool(){return costumes.filter(c=>c.id!=='uniform');}
const GACHA_RATES={SSR:3,SR:17,R:80};
function gachaCostumeRate(costume,pool){const count=pool.filter(c=>c.rarity===costume.rarity).length;return count?GACHA_RATES[costume.rarity]/count:0;}
function drawGachaCostume(pool){
 const roll=Math.random()*100;
 const rarity=roll<GACHA_RATES.SSR?'SSR':roll<GACHA_RATES.SSR+GACHA_RATES.SR?'SR':'R';
 const candidates=pool.filter(c=>c.rarity===rarity);
 if(!candidates.length)return pool[Math.floor(Math.random()*pool.length)];
 return candidates[Math.floor(Math.random()*candidates.length)];
}
function renderGacha(){
 state.costumeCoins=Number(state.costumeCoins)||0;
 const pool=gachaPool();
 const rarityRows=['SSR','SR','R'].map(rarity=>'<tr><th>'+rarity+'</th><td>'+GACHA_RATES[rarity].toFixed(2)+'%</td></tr>').join('');
 const itemRows=pool.map(c=>'<tr><th>'+esc(c.name)+'</th><td>'+c.rarity+'</td><td>'+gachaCostumeRate(c,pool).toFixed(2)+'%</td></tr>').join('');
 $('screen-gacha').innerHTML='<div class="section-head"><div class="eyebrow">COSTUME GACHA</div><h2>衣装ガチャ</h2><p>チケットを使って新しい衣装を獲得しよう。すでに持っている衣装が出た場合はレア度に応じた衣装コインに変換される。</p></div><div class="gacha-stage"><div class="gacha-stage-art">✧</div><div class="eyebrow">ÉTOILE COSTUME COLLECTION</div><h2>新しい輝きを、その手に。</h2><div class="gacha-banner">✦　COSTUME COLLECTION　✦</div><p>所持チケット：<strong>'+(state.tickets||0)+'</strong> 枚　／　ジュエル：<strong>'+state.jewels+'</strong>　／　衣装コイン：<strong>'+state.costumeCoins+'</strong></p><div class="gacha-actions"><button class="primary" data-gacha '+((state.tickets||0)<1?'disabled':'')+'>1回ガチャを引く　🎟️ ×1</button><button class="secondary" data-buy-ticket '+(state.jewels<35?'disabled':'')+'>チケット交換　💎35</button></div><button class="secondary" type="button" data-gacha-rates aria-expanded="false">提供割合</button><div id="gachaRatesPanel" class="gacha-info card" hidden><h3>提供割合</h3><p>1回ごとの抽選確率です。レアリティ抽選後、そのレアリティに含まれる衣装から均等に1種類を抽選します。</p><h4>レアリティ別</h4><table><thead><tr><th>レアリティ</th><th>提供割合</th></tr></thead><tbody>'+rarityRows+'</tbody></table><h4>衣装別</h4><table><thead><tr><th>衣装名</th><th>レアリティ</th><th>提供割合</th></tr></thead><tbody>'+itemRows+'</tbody></table><p>・1回につきチケット1枚を消費します。チケットはジュエル35個で1枚交換できます。<br>・「はじまりの制服」は抽選対象外です。<br>・同じ衣装が重複して当選する場合があります。重複時はSSR：衣装コイン30枚、SR：18枚、R：8枚に変換されます。<br>・現在、回数による確定枠や天井はありません。<br>・開催期間の設定はなく、常設のガチャです。</p></div><div id="gachaResult" class="notice" style="display:none"></div></div><div class="gacha-info card"><h3>ガチャについて</h3><p>衣装が重複した場合はレア度に応じた衣装コインに変換されるよ。</p></div>';
}
function renderCloset(){
 const owned=costumes.filter(c=>state.closet.includes(c.id));
 const rarityOrder={SSR:0,SR:1,R:2,N:3};
 const sorted=[...owned].sort((a,b)=>{
  if(closetSort==='rarity')return (rarityOrder[a.rarity]??9)-(rarityOrder[b.rarity]??9)||a.name.localeCompare(b.name,'ja');
  if(closetSort==='name')return a.name.localeCompare(b.name,'ja');
  return costumes.indexOf(a)-costumes.indexOf(b);
 });
 const sortButton=(value,label)=>'<button type="button" class="'+(closetSort===value?'primary':'secondary')+'" data-closet-sort="'+value+'">'+label+'</button>';
 $('screen-closet').innerHTML='<div class="section-head"><div class="eyebrow">COSTUME COLLECTION</div><h2>衣装ルーム</h2><p>所持している衣装を確認できるよ。着用する衣装は活動開始前の準備画面で選べるよ。</p></div><div class="closet-sort-controls"><span class="subcopy">並び替え：</span>'+sortButton('default','初期順')+sortButton('rarity','レア度順')+sortButton('name','名前順')+'</div><div class="closet-grid">'+sorted.map(c=>'<div class="costume-card '+(state.equipped===c.id?'equipped':'')+'"><div class="costume-art">'+c.emoji+'</div><span class="rarity">'+c.rarity+'</span><h3>'+c.name+'</h3><p>'+c.desc+'</p><p class="subcopy">'+(state.equipped===c.id?'現在の育成で選択中':(c.owner?'アイドル固有衣装':'未装備'))+'</p></div>').join('')+'</div><div class="notice">衣装レベル・スキル強化はありません。固有SSRの効果は、対応するアイドルがその衣装を着用している場合のみ発動します。</div>';
}
function totalPower(){return Math.round((state.stats.vocal+state.stats.dance+state.stats.charm)/3+state.stats.bond*.18);}
function rivalPower(){return 25+Math.min(45,state.day*5);}
function esc(s){return String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');}
function addLog(icon,text){state.logs.push({icon,text});if(state.logs.length>30)state.logs.shift();}
function applyChoice(key,amount,text){if(key==='fans')state.fans+=amount;else if(key==='jewels')state.jewels+=amount;else state.stats[key]=clamp(state.stats[key]+amount);addLog(key==='fans'?'💗':key==='bond'?'♡':'✦',text);save();}
function beginDay(){if(!state.productionActive)return;prepareLessonDay(state);state.sessionStarted=true;state.liveAttempted=false;state.liveScore=0;battle=null;pendingEvent=null;save();showScreen('plan');renderPlan();toast('DAY '+state.day+' 開始！');}
function showEvent(ev){const overlay=$('eventOverlay');if(!overlay||!ev)return;overlay.hidden=false;$('eventKicker').textContent='UNEXPECTED EVENT · DAY '+state.day;$('eventIcon').textContent=ev.icon;$('eventTitle').textContent=ev.title;$('eventBody').textContent=ev.body;$('eventChoices').innerHTML=ev.choices.map((c,i)=>'<button class="choice-btn" data-event-choice="'+i+'">'+['A','B','C'][i]+'　'+c[0]+'</button>').join('');overlay.classList.add('show');sfx('event');}
function chooseEvent(i){if(!pendingEvent)return;const c=pendingEvent.choices[i];applyChoice(c[1],c[2],c[3]);const overlay=$('eventOverlay');overlay?.classList.remove('show');if(overlay)overlay.hidden=true;pendingEvent=null;renderHome();toast('イベント結果：ステータスが変化した！');}
function useAction(approach='steady'){
 if(!state.productionActive||state.ending||state.dayActivityDone||state.lessonPhase!=='lesson'||state.actions<=0)return;
 if(!spendTrainingStamina(LESSON_STAMINA_COST)){toast('体力が足りないよ。休息して回復しよう。');return;}
 const key=state.lessonSchedule?.[state.lessonIndex];if(!key)return;
 const lv=(state.lessonLevels||{})[key]||1,base=6+lv;
 let gain=base,detail='',bondAdded=0;
 if(approach==='challenge'){const success=Math.random()<.55;gain=success?15:1;detail=success?'挑戦成功！':'挑戦失敗……';}
 else if(approach==='bond'){gain=2;bondAdded=state.stats.bond<50?2:state.stats.bond<80?1:0;state.stats.bond=clamp(state.stats.bond+bondAdded);detail='絆 +'+bondAdded;}
 else{approach='steady';detail='安定した成長';}
 state.stats[key]=clamp(state.stats[key]+gain);state.money=(state.money||0)+20;
 addLog(lessonIcons[key],idols[state.idol].name+'が'+lessonLabels[key]+'レッスン！ '+(approach==='challenge'?detail+' ':'')+statName(key)+' +'+gain+(approach==='bond'?'、絆 +'+bondAdded:'')+'。');
 state.lessonIndex++;state.actions=0;state.prepPoints=(state.prepPoints||0)+2;state.lessonPhase='complete';state.supportHand=[];state.dayActivityDone=true;missionProgress('actions');missionProgress('activity');
 offerDailyCardPick(lessonLabels[key]+'レッスン');
 sfx('card');save();renderPlan();renderHome();
 toast('レッスン完了！ 準備ポイント +2。スキルカードを選ぼう！');
}
function offerDayEnd(){if(state.ending||!state.productionActive||state.day>=7)return;const existing=document.querySelector('#dayEndModal');if(existing)return;const modal=document.createElement('div');modal.id='dayEndModal';modal.className='overlay show';modal.innerHTML='<div class="modal event-modal"><div class="eyebrow">DAY '+state.day+' COMPLETE</div><h2>今日の活動、おつかれさま！</h2>'+trainingStaminaGaugeHtml('plan')+'<p class="modal-lead">準備ポイント '+(state.prepPoints||0)+'</p><div class="choice-stack"><button class="primary" data-next-day>次の日へ →</button><button class="secondary" data-close-day-end>画面に戻る</button></div></div>';document.body.appendChild(modal);}
function nextDay(){if(!state.productionActive||state.day>=7)return;const m=$('dayEndModal');if(m)m.remove();state.day++;beginDay();}
function showFestivalEnding(){
 state.productionActive=false;state.ending=true;
 const hasFestivalResult=Number.isFinite(state.festivalScore)&&Number.isFinite(state.festivalRivalScore);
 const score=hasFestivalResult?state.festivalScore:(battle?.mode==='festival'?battle.player:totalPower()+Math.floor(state.fans/10)+(state.liveScore||0));
 const rival=hasFestivalResult?state.festivalRivalScore:(battle?.mode==='festival'?battle.rival:FESTIVAL_RIVAL_TARGET);
 state.won=hasFestivalResult?!!state.festivalWon:(battle?.mode==='festival'?!!battle.won:score>=rival);
 let updated=getFairyMeta();
 if(!state.festivalRewardClaimed){
  state.money=(state.money||0)+(state.won?500:250);state.tickets=(state.tickets||0)+(state.won?3:1);
  state.costumeCoins=(Number(state.costumeCoins)||0)+(state.won?20:5);
  updated=saveFairyMeta({xp:updated.xp+(state.won?100:50)});
  state.fairyLevel=updated.level;state.fairyXp=updated.xp;state.festivalRewardClaimed=true;
 }else{updated=getFairyMeta();state.fairyLevel=updated.level;state.fairyXp=updated.xp;}
 const granted=grantRunArchivesIfNeeded(score,rival);
 const ideaBook=granted.ideaBook||loadIdeaBooks().find(b=>b.id===state.lastIdeaBookId)||null;
 const scrap=granted.scrap||loadScraps().find(s=>s.id===state.lastScrapId)||null;
 const scrapCardDef=scrap?.inheritedCard?SKILL_CARD_MAP[scrap.inheritedCard.id]:null;
 const archiveRewardHtml=(ideaBook||scrap)?'<div class="ending-archive-rewards">'
  +(ideaBook?'<div class="archive-card"><strong>📓 アイデア帳を獲得！</strong><div class="archive-chip-row" style="margin-top:4px">'+(ideaBook.bonuses||[]).map(b=>'<span class="archive-chip">'+esc(formatIdeaBonus(b))+'</span>').join('')+'</div></div>':'')
  +(scrap?'<div class="archive-card"><strong>🗂 スクラップを保存！</strong><p class="tiny-note" style="margin:2px 0 4px">'+(scrapCardDef?'ランダム引き継ぎ：'+scrapCardDef.icon+' '+esc(scrapCardDef.name)+(scrap.inheritedCard.upgraded?'+':''):'育成記録を保存（引き継ぎカードなし）')+'</p><button type="button" class="secondary dev-mini" data-open-scrap-detail="'+esc(scrap.id)+'">記録を見る / 画像保存</button></div>':'')
  +'</div>':'';
 save();
 syncProductionNavigation();
 $('screen-home').innerHTML='<div class="eyebrow">FINAL AUDITION</div><div class="ending-card"><div class="end-icon">'+(state.won?'🏆':'🌠')+'</div><h2>'+(state.won?'あなたたちが、学園の星になった！':'悔しさは、次のステージへの光。')+'</h2><p>7日間の努力、選んだ物語、仲間との絆。すべてを込めたステージの結果は……<br><strong>'+score+' pt vs '+rival+' pt</strong><br>'+(state.won?'観客の歓声が響き渡る。凛音は悔しそうに笑って、あなたに手を差し出した。「次は絶対に負けないから」':'凛音のステージには届かなかった。でも、相棒はあなたの手をぎゅっと握った。「ここで終わりじゃない。もう一度、挑戦しよう」')+'</p><div class="notice"><strong>妖精 Lv.'+updated.level+'</strong><p>オーディション経験値 '+updated.xp+' EXP（'+(state.won?'+100':' +50')+'） · 衣装コイン +'+(state.won?20:5)+'</p><small>妖精Lvは全アイドルで共有。Lvが上がると、次の活動開始時の全能力とライブカードが強化されるよ。</small></div>'+archiveRewardHtml+'<div class="stats-grid">'+statusCard('vocal','♫')+statusCard('dance','♧')+statusCard('charm','✧')+statusCard('bond','♡')+'</div><div class="choice-stack"><button class="secondary" data-return-home>ホームへ戻る</button><button class="primary" data-restart>育成を引き継いで周回する ↻</button></div></div>';
 document.querySelectorAll('.screen').forEach(el=>{const active=el.id==='screen-home';el.classList.toggle('active',active);el.style.display=active?'block':'none';el.setAttribute('aria-hidden',String(!active));});
 document.querySelectorAll('[data-screen]').forEach(el=>{const active=el.dataset.screen==='home';el.classList.toggle('active',active);if(active)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');});
 toast(state.won?'オーディション合格！ アイデア帳・スクラップを獲得！':'オーディション終了。アイデア帳・スクラップを保存したよ。');sfx(state.won?'win':'event');
}
const RARITY_LABELS={bronze:'銅',silver:'銀',gold:'金',rainbow:'虹'};
const RARITY_WEIGHTS={bronze:50,silver:30,gold:16,rainbow:4};
const SKILL_CARD_DEFS=[
 {id:'hydration',name:'水分補給',unlockLv:3,rarity:'bronze',kind:'mental',icon:'💧',cost:3,upgradedCost:0,singleUse:true,desc:'体力を5回復、スキルカード使用数+1。（1回のみ）',upgradedDesc:'体力を5回復、スキルカード使用数+1。（1回のみ）'},
 {id:'refresh',name:'気分転換',unlockLv:4,rarity:'bronze',kind:'mental',icon:'🌿',cost:5,upgradedCost:3,singleUse:true,allowDuplicate:true,desc:'パラメータ上昇+3。（永続・1回のみ）',upgradedDesc:'パラメータ上昇+3。（永続・1回のみ）'},
 {id:'warmup',name:'ウォーミングアップ',unlockLv:5,rarity:'silver',kind:'mental',icon:'🔥',cost:6,upgradedCost:3,singleUse:true,desc:'パラメータ上昇+3、スコア上昇量+20%。（永続・1回のみ）',upgradedDesc:'パラメータ上昇+3、スコア上昇量+20%。（永続・1回のみ）'},
 {id:'early-sleep',name:'早寝',unlockLv:6,rarity:'gold',kind:'mental',icon:'🌙',cost:8,upgradedCost:5,singleUse:true,desc:'次ターン、パラメータ上昇+30(1T)。「早起き」が山札/捨て札/手札にあれば次ターン手札に追加。（1回のみ）',upgradedDesc:'次ターン、パラメータ上昇+35(1T)。「早起き」が山札/捨て札/手札にあれば次ターン手札に追加。（1回のみ）'},
 {id:'early-rise',name:'早起き',unlockLv:6,rarity:'gold',kind:'active',icon:'☀️',cost:8,upgradedCost:5,singleUse:true,desc:'パラメータ上昇50。1ターン前に「早寝」使用ならスキルカード使用数+1。（1回のみ）',upgradedDesc:'パラメータ上昇50(2回)。1ターン前に「早寝」使用ならスキルカード使用数+1。（1回のみ）'},
 {id:'hairstyle',name:'ヘアスタイル',unlockLv:7,rarity:'gold',kind:'mental',icon:'🎀',cost:3,upgradedCost:1,singleUse:true,desc:'パラメータ上昇+3。以降、アクティブ使用時、スコア+5。（永続・1回のみ）',upgradedDesc:'パラメータ上昇+3。以降、アクティブ使用時、スコア+5。（永続・1回のみ）'},
 {id:'makeup',name:'メイクチェック',unlockLv:8,rarity:'silver',kind:'mental',icon:'💄',cost:4,upgradedCost:4,singleUse:true,desc:'パラメータ上昇量強化+50%(3T)、スコア上昇量+25%(5T)。（1回のみ）',upgradedDesc:'パラメータ上昇量強化+50%(3T)、スコア上昇量+25%(永続)。（1回のみ）'},
 {id:'appointment',name:'アポ取り',unlockLv:9,rarity:'bronze',kind:'mental',icon:'📋',cost:5,upgradedCost:3,singleUse:true,allowDuplicate:true,desc:'消費体力減少30%(3T)。（1回のみ）',upgradedDesc:'消費体力減少30%(3T)。（1回のみ）'},
 {id:'idol-myth',name:'偶像',unlockLv:10,rarity:'rainbow',kind:'mental',icon:'👑',cost:7,upgradedCost:4,singleUse:true,desc:'「神話」(スコア上昇量+250%、体力消費2倍)を3T付与、スキルカード使用数+1。（1回のみ）',upgradedDesc:'「神話」(スコア上昇量+250%、体力消費2倍)を5T付与、スキルカード使用数+1。（1回のみ）'}
];
const SKILL_CARD_MAP=Object.fromEntries(SKILL_CARD_DEFS.map(c=>[c.id,c]));
function applyPercentIncrease(value,pct){if(!pct||value<=0)return value;const raw=value*(1+pct/100);const floored=Math.floor(raw);return floored<=value?Math.ceil(raw):floored;}
function effectiveCardCost(card){const base=Math.max(0,Number(card?.cost??LIVE_CARD_STAMINA_COST));if(base===0)return 0;const mult=(battle?.mythTurns>0?2:1)*(battle?.costReduceTurns>0?0.7:1);return Math.max(0,Math.floor(base*mult));}
function isCardBlockedByNoDuplicate(def){
 if(!def||def.allowDuplicate)return false;
 const owned=(state?.cardDeck||[]).find(e=>e.id===def.id);
 return !!(owned&&owned.upgraded);
}
function rollWeightedSkillCard(excludeIds=[]){
 const pool=SKILL_CARD_DEFS.filter(c=>!excludeIds.includes(c.id)&&!isCardBlockedByNoDuplicate(c));
 if(!pool.length)return null;
 const total=pool.reduce((n,c)=>n+(RARITY_WEIGHTS[c.rarity]||10),0);
 let r=Math.random()*total;
 for(const c of pool){r-=(RARITY_WEIGHTS[c.rarity]||10);if(r<0)return c;}
 return pool[pool.length-1];
}
function createDailyCardChoices(){
 const picked=[];
 for(let i=0;i<3;i++){const c=rollWeightedSkillCard(picked);if(c)picked.push(c.id);}
 return picked;
}
function offerDailyCardPick(sourceLabel='今日の活動',force=false){
 if(!state||!state.productionActive||state.day>=7)return;
 state.cardPickDoneDays=Array.isArray(state.cardPickDoneDays)?state.cardPickDoneDays:[];
 if(!force&&state.cardPickDoneDays.includes(state.day))return;
 const choices=createDailyCardChoices();
 if(!choices.length){
  state.prepPoints=(state.prepPoints||0)+2;
  if(!state.cardPickDoneDays.includes(state.day))state.cardPickDoneDays.push(state.day);
  save();toast('これ以上獲得できるカードがないため、準備ポイント +2！');
  if(state.dayActivityDone&&state.day<7)setTimeout(()=>offerDayEnd(),320);
  return;
 }
 state.pendingCardPick={choices,source:sourceLabel,day:state.day};
 save();
 setTimeout(()=>openDailyCardPickModal(),320);
}
function openDailyCardPickModal(){
 if(!state?.pendingCardPick?.choices?.length)return;
 let modal=$('cardPickModal');
 if(modal)modal.remove();
 modal=document.createElement('div');
 modal.id='cardPickModal';
 modal.className='overlay show';
 const pick=state.pendingCardPick;
 const cardsHtml=pick.choices.map(id=>{
  const def=SKILL_CARD_MAP[id];if(!def)return '';
  const ownedEntry=(state.cardDeck||[]).find(e=>e.id===id);
  const canUpgrade=!def.allowDuplicate&&ownedEntry&&!ownedEntry.upgraded;
  const status=def.allowDuplicate&&ownedEntry?'追加獲得（重複可）':canUpgrade?'強化 → '+def.name+'+':def.allowDuplicate?'新規獲得（重複可）':'新規獲得';
  const showUpgraded=!!canUpgrade;
  const cost=showUpgraded?def.upgradedCost:def.cost;
  const desc=showUpgraded?def.upgradedDesc:def.desc;
  return '<button type="button" class="pick-card rarity-'+def.rarity+'" data-pick-card="'+def.id+'"><div class="card-badge-row"><span class="rarity-badge rarity-'+def.rarity+'">'+RARITY_LABELS[def.rarity]+'</span><span class="kind-badge kind-'+def.kind+'">'+(def.kind==='active'?'アクティブ':'メンタル')+'</span><span class="cost-badge">体力 '+cost+'</span></div><span class="pick-card-icon">'+def.icon+'</span><strong>'+esc(def.name)+(showUpgraded?'+':'')+'</strong><small>'+esc(desc)+'</small><span class="pick-card-meta">解放Lv.'+def.unlockLv+' · '+status+'</span></button>';
 }).join('');
 modal.innerHTML='<div class="modal card-pick-modal"><div class="eyebrow">DAILY CARD PICK · DAY '+pick.day+'</div><h2>スキルカードを1枚選ぼう！</h2><p class="modal-lead">'+esc(pick.source)+'のごほうびだよ。所持中の未強化カードを選ぶと強化（+）されるよ（一部重複可）。</p><div class="pick-card-grid">'+cardsHtml+'</div><div class="choice-stack"><button type="button" class="secondary" data-skip-card-pick>今回は受け取らない</button></div></div>';
 document.body.appendChild(modal);
}
function chooseDailyCard(cardId){
 const pick=state?.pendingCardPick;if(!pick||!pick.choices.includes(cardId))return;
 const def=SKILL_CARD_MAP[cardId];if(!def)return;
 state.cardDeck=Array.isArray(state.cardDeck)?state.cardDeck:[];
 const existing=state.cardDeck.find(e=>e.id===cardId);
 let msg='';
 if(def.allowDuplicate&&existing){state.cardDeck.push({id:cardId,upgraded:false});msg='🃏 スキルカード「'+def.name+'」を追加獲得したよ！';addLog('🃏','スキルカード追加：'+def.name);}
 else if(existing&&!existing.upgraded){existing.upgraded=true;msg='✨ '+def.name+'を「'+def.name+'+」に強化したよ！';addLog('✨','スキルカード強化：'+def.name+'+');}
 else if(!existing){state.cardDeck.push({id:cardId,upgraded:false});msg='🃏 スキルカード「'+def.name+'」を獲得したよ！';addLog('🃏','スキルカード獲得：'+def.name+'（'+RARITY_LABELS[def.rarity]+'）');}
 else{state.prepPoints=(state.prepPoints||0)+2;msg=def.name+'は重複不可のため、準備ポイント +2！';addLog('✦',def.name+'重複不可：準備ポイント +2。');}
 state.cardPickDoneDays=Array.isArray(state.cardPickDoneDays)?state.cardPickDoneDays:[];
 if(!state.cardPickDoneDays.includes(state.day))state.cardPickDoneDays.push(state.day);
 state.pendingCardPick=null;
 $('cardPickModal')?.remove();
 save();renderPlan();renderHome();sfx('win');toast(msg);
 if(state.dayActivityDone&&state.day<7)setTimeout(()=>offerDayEnd(),320);
}
function skipDailyCardPick(){
 state.cardPickDoneDays=Array.isArray(state.cardPickDoneDays)?state.cardPickDoneDays:[];
 if(!state.cardPickDoneDays.includes(state.day))state.cardPickDoneDays.push(state.day);
 state.pendingCardPick=null;
 $('cardPickModal')?.remove();
 save();renderPlan();
 if(state.dayActivityDone&&state.day<7)setTimeout(()=>offerDayEnd(),250);
}
const cardPool=[
 {name:'サビで勝負！',type:'vocal',kind:'active',icon:'🎤',base:12,cost:LIVE_CARD_STAMINA_COST,desc:'歌唱力で観客をつかむ'},
 {name:'キレキレターン',type:'dance',kind:'active',icon:'💃',base:12,cost:LIVE_CARD_STAMINA_COST,desc:'ダンスで魅せる'},
 {name:'視線を独り占め',type:'charm',kind:'active',icon:'✨',base:12,cost:LIVE_CARD_STAMINA_COST,desc:'表現力で惹きつける'},
 {name:'ハーモニー',type:'vocal',kind:'active',icon:'♫',base:9,cost:LIVE_CARD_STAMINA_COST,desc:'安定した歌声'},
 {name:'フォーメーション',type:'dance',kind:'active',icon:'❖',base:9,cost:LIVE_CARD_STAMINA_COST,desc:'息の合った動き'},
 {name:'ファンサービス',type:'charm',kind:'active',icon:'♡',base:9,cost:LIVE_CARD_STAMINA_COST,desc:'観客の心をつかむ'}
];
function buildBattleDeck(){
 const extra={'voice-note':{name:'ボーカル強化カード',type:'vocal',kind:'active',icon:'🎤',base:18,cost:LIVE_CARD_STAMINA_COST,desc:'獲得したスキルカード。'},'dance-step':{name:'ステップアップカード',type:'dance',kind:'active',icon:'💃',base:18,cost:LIVE_CARD_STAMINA_COST,desc:'獲得したスキルカード。'},'charm-light':{name:'スポットライトカード',type:'charm',kind:'active',icon:'✨',base:18,cost:LIVE_CARD_STAMINA_COST,desc:'獲得したスキルカード。'}};
 const list=cardPool.map((c,i)=>({...c,uid:'base-'+i}));
 (state.ownedSkillCards||[]).forEach((id,i)=>{if(extra[id])list.push({...extra[id],uid:'prep-'+id+'-'+i});});
 (state.cardDeck||[]).forEach((entry,i)=>{
  const def=SKILL_CARD_MAP[entry.id];if(!def)return;
  const up=!!entry.upgraded;
  list.push({uid:'skill-'+def.id+'-'+i,defId:def.id,name:def.name+(up?'+':''),baseName:def.name,rarity:def.rarity,kind:def.kind,type:battleTurnFallbackType(def.kind),icon:def.icon,base:def.id==='early-rise'?50:0,cost:up?def.upgradedCost:def.cost,upgraded:up,singleUse:!!def.singleUse,desc:up?def.upgradedDesc:def.desc});
 });
 (state.inheritedCards||[]).forEach((entry,i)=>{
  const def=SKILL_CARD_MAP[entry.id];if(!def)return;
  const up=!!entry.upgraded;
  list.push({uid:'scrap-'+def.id+'-'+i,defId:def.id,source:'scrap',name:def.name+(up?'+':''),baseName:def.name,rarity:def.rarity,kind:def.kind,type:battleTurnFallbackType(def.kind),icon:def.icon,base:def.id==='early-rise'?50:0,cost:up?def.upgradedCost:def.cost,upgraded:up,singleUse:!!def.singleUse,desc:'[スクラップ引き継ぎ] '+(up?def.upgradedDesc:def.desc)});
 });
 return shuffle(list);
}
function battleTurnFallbackType(kind){return kind==='active'?'active':'mental';}
function applySignatureBonusesToCard(c,turn=battle?.turn||0){
 if(!c||c.defId)return c;
 const copy={...c,base:Number(c.base)||0};
 if(hasEquippedSignature('mirai')&&copy.type==='vocal')copy.base+=(battle.miraiVocalBonus||5)+(battle.miraiCardBonuses?.[copy.name]||0);
 if(hasEquippedSignature('komugi')&&copy.type==='dance'){
  const finalBonus=turn===battle.turnCount-1?2:0;
  copy.base+=(battle.komugiDanceBonus||0)+finalBonus;
 }
 return copy;
}
function drawFromDeck(count=3){
 const drawn=[];
 for(let i=0;i<count;i++){
  if(!battle.deck.length&&battle.discard.length){battle.deck=shuffle(battle.discard);battle.discard=[];}
  let raw=battle.deck.pop();
  if(!raw)raw={...cardPool[Math.floor(Math.random()*cardPool.length)],uid:'fallback-'+Math.random().toString(36).slice(2,7)};
  drawn.push(applySignatureBonusesToCard(raw,battle.turn));
 }
 return drawn;
}
function hasEarlyRiseAvailable(){
 return (battle.deck||[]).some(c=>c.defId==='early-rise')||(battle.discard||[]).some(c=>c.defId==='early-rise')||(battle.hand||[]).some(c=>c.defId==='early-rise');
}
function pullEarlyRiseIntoHand(){
 if(battle.hand.some(c=>c.defId==='early-rise'))return false;
 const fromDeck=battle.deck.findIndex(c=>c.defId==='early-rise');
 if(fromDeck>=0){battle.hand.push(battle.deck.splice(fromDeck,1)[0]);return true;}
 const fromDiscard=battle.discard.findIndex(c=>c.defId==='early-rise');
 if(fromDiscard>=0){battle.hand.push(battle.discard.splice(fromDiscard,1)[0]);return true;}
 return false;
}
function setBattleEffect(icon,title,detail){
 if(!battle)return;
 const token=(battle.effectToken||0)+1;battle.effectToken=token;battle.effect={icon,title,detail};
 setTimeout(()=>{if(battle&&battle.effectToken===token){battle.effect=null;renderLive();}},1700);
}
function prepareBattleTurn(){
 const type=liveTurnType(battle.turn,battle.turnTypes);battle.turnType=type;battle.playsThisTurn=0;battle.maxPlaysThisTurn=1;
 battle.tempParamBonus=battle.nextTurnParamBonus||0;battle.nextTurnParamBonus=0;
 if(hasEquippedSignature('komugi'))battle.komugiDanceBonus=Math.min(20,(battle.komugiDanceBonus||0)+2);
 battle.hand=drawFromDeck(3);battle.selectedCardIndex=-1;battle.cardSelectionPending=false;
 let earlyRiseSearched=false;
 if(battle.forceEarlyRiseNextTurn){battle.forceEarlyRiseNextTurn=false;earlyRiseSearched=pullEarlyRiseIntoHand();}
 let miraiBoostedNames=[];
 if(type==='vocal'&&hasEquippedSignature('mirai')&&(battle.miraiVocalTurnBoosts||0)<2){
  const handVocals=battle.hand.filter(c=>c.type==='vocal');
  if(handVocals.length){
   battle.miraiCardBonuses=battle.miraiCardBonuses||{};
   const seenNames=new Set();
   handVocals.forEach(c=>{
    c.base+=5;
    if(!seenNames.has(c.name)){
     seenNames.add(c.name);
     battle.miraiCardBonuses[c.name]=(battle.miraiCardBonuses[c.name]||0)+5;
    }
   });
   battle.miraiVocalTurnBoosts=(battle.miraiVocalTurnBoosts||0)+1;
   miraiBoostedNames=[...seenNames];
  }
 }
 if(type==='charm'&&hasEquippedSignature('reika')&&!battle.reikaSkillUsed){
  battle.hand.push({name:'完璧主義',type:'charm',kind:'active',icon:'🦋',base:15,cost:LIVE_CARD_STAMINA_COST,desc:'基礎15pt。30%の確率でさらに+5pt。使用すると、このターンにもう1枚使える。',special:'reika'});
  battle.reikaSkillUsed=true;
  battle.log='ビジュアルターン！「完璧主義」が手札に加わった。使用すると、このターンにもう1枚使えるよ。';
  setBattleEffect('🦋','蝶の舞','「完璧主義」が手札に加わった！ 使用するとこのターンにもう1枚使える。');
 }else{
  battle.log=LIVE_TURN_LABELS[type]+'ターン！山札から3枚引いたよ。'+(earlyRiseSearched?' 「早寝」の効果で「早起き」が手札に追加！':'');
  if(earlyRiseSearched){
   setBattleEffect('☀️','早寝の効果発動！','「早起き」が手札に加わった！ このターンに使用するとスキルカード使用数+1。');
  }else if(miraiBoostedNames.length&&battle.turn>0){
   setBattleEffect('🍒','淡恋チェリー','手札の「'+miraiBoostedNames.join('」「')+'」が永続 +5！（'+battle.miraiVocalTurnBoosts+'/2回目）');
  }else if(hasEquippedSignature('komugi')&&battle.hand.some(card=>card.type==='dance')){
   const isFinal=battle.turn===battle.turnCount-1;
   setBattleEffect('🌻','輝く向日葵ワンピース','ダンスカード +'+(battle.komugiDanceBonus||0)+(isFinal?'（最終ターン追加 +2）':'')+'！');
  }
 }
 return miraiBoostedNames;
}
function startLive(isFestival=false){
 if(!state.productionActive){toast('活動を始めてね。');return;}
 if(!isFestival){toast('オーディションは7日目の最終準備後に行うよ。');return;}
 if(state.day!==7){toast('最終オーディションは7日目に挑戦できるよ。');return;}
 if(state.festivalBattleCompleted){showScreen('live');renderLive();toast('すでに最終オーディションは終了しているよ。');return;}
 if(battle&&!battle.finished){showScreen('live');renderLive();return;}
 state.festivalBattleStarted=true;
 state.skillUses={reika:0};missionProgress('live');missionProgress('activity');
 const turnCount=festivalTurnCount;
 battle={mode:'festival',turn:0,turnCount,rivalTarget:FESTIVAL_RIVAL_TARGET,player:0,rival:0,combo:0,lastType:null,deck:buildBattleDeck(),discard:[],exhausted:[],hand:[],waiting:false,finished:false,won:false,reikaSkillUsed:false,reikaExtraPlayGranted:false,miraiVocalBonus:5,miraiVocalTurnBoosts:0,miraiCardBonuses:{},komugiDanceBonus:0,permParamBonus:0,tempParamBonus:0,nextTurnParamBonus:0,permScorePct:0,paramBoostTurns:0,scoreBoostTurns:0,costReduceTurns:0,mythTurns:0,hairstyleActive:false,earlySleepTurn:-99,forceEarlyRiseNextTurn:false,turnTypes:createFinalTurnSequence(state.stats,idols[state.idol]?.special||'vocal'),log:'手札からカードを選ぼう。'};
 const boosted=prepareBattleTurn();
 if(hasEquippedSignature('mirai')){
  const extra=boosted.length?' ＋ 手札の「'+boosted.join('」「')+'」が永続 +5（'+battle.miraiVocalTurnBoosts+'/2回目）':'';
  setBattleEffect('🍒','淡恋チェリー','スキル発動！ボーカルスキルカードが永続 +5！'+extra);
 }
 save();sfx('live');showScreen('live');renderLive();
}
function playCard(i){
 if(!battle||battle.finished||battle.waiting||battle.cardSelectionPending)return;
 const activeBattle=battle;
 const card=activeBattle.hand[i];
 if(!card)return;
 const cost=effectiveCardCost(card);
 if((Number(state.trainingStamina)||0)<cost){toast('体力が足りないよ（必要：'+cost+'）。');return;}
 activeBattle.cardSelectionPending=true;
 activeBattle.selectedCardIndex=i;
 renderLive();
 setTimeout(()=>{if(battle!==activeBattle)return;activeBattle.cardSelectionPending=false;resolvePlayCard(i);},280);
}
function addParamBuff(amount){
 const boosted=applyPercentIncrease(amount,battle.paramBoostTurns>0?50:0);
 return boosted;
}
function resolvePlayCard(i){
 if(!battle||battle.finished||battle.waiting)return;
 const c=battle.hand[i];if(!c)return;
 const cost=effectiveCardCost(c);
 if(!spendTrainingStamina(cost))return;
 const paramBoostPct=battle.paramBoostTurns>0?50:0;
 const scorePctTotal=(battle.permScorePct||0)+(battle.scoreBoostTurns>0?25:0)+(battle.mythTurns>0?250:0);
 let points=0;
 let logParts=[];
 let isReikaSpecial=c.special==='reika';
 let reikaBonusHit=false;
 if(c.defId){
  const up=!!c.upgraded;
  if(c.defId==='hydration'){
   const rec=recoverTrainingStamina(5);
   battle.maxPlaysThisTurn=(battle.maxPlaysThisTurn||1)+1;
   logParts.push('体力 +'+rec+'回復、スキルカード使用数+1！');
   setBattleEffect('💧',c.name,'体力 +'+rec+'回復！ このターンもう1枚使えるよ。');
  }else if(c.defId==='refresh'){
   const gain=addParamBuff(3);
   battle.permParamBonus=(battle.permParamBonus||0)+gain;
   logParts.push('永続パラメータ上昇 +'+gain+(paramBoostPct?'（強化+50%適用）':'')+'！');
   setBattleEffect('🌿',c.name,'永続パラメータ上昇 +'+gain+'！');
  }else if(c.defId==='warmup'){
   const gain=addParamBuff(3);
   battle.permParamBonus=(battle.permParamBonus||0)+gain;
   battle.permScorePct=(battle.permScorePct||0)+20;
   logParts.push('永続パラメータ上昇 +'+gain+'、スコア上昇量 +20%（永続）！');
   setBattleEffect('🔥',c.name,'パラ +'+gain+' ＆ スコア +20%（永続）！');
  }else if(c.defId==='early-sleep'){
   const baseNext=up?35:30;
   const gain=addParamBuff(baseNext);
   battle.nextTurnParamBonus=(battle.nextTurnParamBonus||0)+gain;
   battle.earlySleepTurn=battle.turn;
   const found=hasEarlyRiseAvailable();
   if(found)battle.forceEarlyRiseNextTurn=true;
   logParts.push('次ターン パラメータ上昇 +'+gain+(found?'。「早起き」を次ターン手札に追加！':'。'));
   setBattleEffect('🌙',c.name,'次ターン パラ +'+gain+(found?' ＆「早起き」を予約！':'！'));
  }else if(c.defId==='early-rise'){
   const hits=up?2:1;
   const paramBonus=(battle.permParamBonus||0)+(battle.tempParamBonus||0);
   let totalRaw=0;
   for(let h=0;h<hits;h++){
    const rawHit=applyPercentIncrease(50+paramBonus,paramBoostPct);
    totalRaw+=rawHit;
   }
   points=totalRaw;
   if(battle.hairstyleActive){points+=5;logParts.push('ヘアスタイル +5');}
   points=Math.floor(points*(1+scorePctTotal/100));
   const comboReady=battle.earlySleepTurn===battle.turn-1;
   if(comboReady){battle.maxPlaysThisTurn=(battle.maxPlaysThisTurn||1)+1;logParts.unshift('早寝連携！使用数+1！');}
   logParts.unshift((hits>1?hits+'回発動で ':'')+points+'pt獲得！');
   setBattleEffect('☀️',c.name,points+'pt獲得！'+(comboReady?' 早寝連携で使用数+1！':''));
  }else if(c.defId==='hairstyle'){
   const gain=addParamBuff(3);
   battle.permParamBonus=(battle.permParamBonus||0)+gain;
   battle.hairstyleActive=true;
   logParts.push('永続パラメータ上昇 +'+gain+'、以降アクティブ使用時スコア+5！');
   setBattleEffect('🎀',c.name,'パラ +'+gain+' ＆ アクティブ使用時スコア+5（永続）！');
  }else if(c.defId==='makeup'){
   battle.paramBoostTurns=3;
   if(up){battle.permScorePct=(battle.permScorePct||0)+25;logParts.push('パラ上昇量強化 +50%（3T）、スコア上昇量 +25%（永続）！');setBattleEffect('💄',c.name,'パラ上昇量 +50%（3T）＆ スコア +25%（永続）！');}
   else{battle.scoreBoostTurns=5;logParts.push('パラ上昇量強化 +50%（3T）、スコア上昇量 +25%（5T）！');setBattleEffect('💄',c.name,'パラ上昇量 +50%（3T）＆ スコア +25%（5T）！');}
  }else if(c.defId==='appointment'){
   battle.costReduceTurns=3;
   logParts.push('消費体力 -30%（3T）！');
   setBattleEffect('📋',c.name,'消費体力 -30%（3T）！');
  }else if(c.defId==='idol-myth'){
   const dur=up?5:3;
   battle.mythTurns=dur;
   battle.maxPlaysThisTurn=(battle.maxPlaysThisTurn||1)+1;
   logParts.push('「神話」付与（'+dur+'T：スコア+250%・体力消費2倍）、スキルカード使用数+1！');
   setBattleEffect('👑',c.name,'神話 '+dur+'T！ スコア+250%・体力消費2倍・使用数+1！');
  }
 }else{
  const stat=state.stats[c.type]||0;
  const costume=costumes.find(x=>x.id===state.equipped);
  const paramBonus=(battle.permParamBonus||0)+(battle.tempParamBonus||0);
  points=isReikaSpecial?c.base+paramBonus:c.base+Math.floor(stat*.42)+Math.floor(state.stats.bond*.12)+paramBonus;
  if(!isReikaSpecial){
   if(!['starter-mirai','starter-reika','starter-komugi'].includes(costume?.id))points+=(costume?.bonus||0);
   points+=Math.max(0,getFairyMeta().level-1)*2;
  }
  points=applyPercentIncrease(points,paramBoostPct);
  if(isReikaSpecial){
   state.skillUses=state.skillUses||{reika:0};
   state.skillUses.reika=(Number(state.skillUses.reika)||0)+1;
   if(!battle.reikaExtraPlayGranted){battle.maxPlaysThisTurn=(battle.maxPlaysThisTurn||1)+1;battle.reikaExtraPlayGranted=true;}
   if(Math.random()<.3){reikaBonusHit=true;points+=5;logParts.push('完璧主義が発動！ +5pt');}
   setBattleEffect('🦋','蝶の舞','完璧主義を発動！'+(reikaBonusHit?' 追加 +5pt！':' 15pt獲得！')+' このターンもう1枚使える。');
  }
  if(c.type===battle.turnType)points=Math.floor(points*1.5);
  if(battle.lastType===c.type){const bonus=5+battle.combo*3;points+=bonus;battle.combo++;logParts.push('コンボ +'+bonus+'pt！');}
  else if(battle.lastType){battle.combo=0;}
  battle.lastType=c.type;
  if(battle.hairstyleActive){points+=5;logParts.push('ヘアスタイル +5');}
  if(scorePctTotal>0)points=Math.floor(points*(1+scorePctTotal/100));
  logParts.unshift(points+'pt獲得。');
 }
 battle.player+=points;
 if(battle.playsThisTurn===0){
  const target=battle.rivalTarget;
  const rival=Math.floor(target/battle.turnCount)+(battle.turn<target%battle.turnCount?1:0);
  battle.rival+=rival;
 }
 const used=battle.hand.splice(i,1)[0];
 if(used.singleUse)battle.exhausted.push(used);
 else if(!isReikaSpecial)battle.discard.push(used);
 battle.playsThisTurn++;battle.selectedCardIndex=-1;
 const playsLeft=Math.max(0,(battle.maxPlaysThisTurn||1)-battle.playsThisTurn);
 battle.log=c.name+'（消費'+cost+'）！ '+logParts.join(' ')+(playsLeft>0&&battle.hand.length?' あと'+playsLeft+'枚カードを使えるよ。':'');
 if(battle.playsThisTurn>=battle.maxPlaysThisTurn||!battle.hand.length){
  battle.waiting=true;
  if(battle.turn>=battle.turnCount-1){
   finalizeFestivalBattle();
  }
 }else{sfx('card');}
 save();renderLive();if($('jewelCount'))$('jewelCount').textContent=state.jewels;if($('fanCount'))$('fanCount').textContent=state.fans;
}
function finalizeFestivalBattle(){
 battle.finished=true;
 battle.finalScore=battle.mode==='festival'?totalPower()+Math.floor(state.fans/10)+battle.player:battle.player;
 battle.won=battle.finalScore>=battle.rival;
 const fans=battle.won?25:10,jewels=battle.won?30:20;
 state.fans+=fans;state.jewels+=jewels;state.money=(state.money||0)+(battle.won?180:100);
 state.tickets=(state.tickets||0)+(battle.won?2:1);state.stats.bond=clamp(state.stats.bond+(battle.won?3:1));
 state.liveScore=battle.player;state.liveRivalScore=battle.rival;
 if(battle.mode==='festival'){state.festivalBattleCompleted=true;state.festivalScore=battle.finalScore;state.festivalRivalScore=battle.rival;state.festivalWon=battle.won;}
 battle.rewardFans=fans;battle.rewardJewels=jewels;
 addLog(battle.won?'🏆':'♫','ライブ結果：'+(battle.won?'勝利':'惜敗')+'。ファン +'+fans+'、ジュエル +'+jewels+'。');
 save();sfx(battle.won?'win':'event');
}
function tickBattleTurnBuffs(){
 if(battle.paramBoostTurns>0)battle.paramBoostTurns--;
 if(battle.scoreBoostTurns>0)battle.scoreBoostTurns--;
 if(battle.costReduceTurns>0)battle.costReduceTurns--;
 if(battle.mythTurns>0)battle.mythTurns--;
}
function discardRemainingHand(){
 while(battle.hand.length){
  const rem=battle.hand.pop();
  if(rem.special==='reika')continue;
  battle.discard.push(rem);
 }
}
function skipBattleTurn(){
 if(!battle||battle.finished||battle.waiting||battle.cardSelectionPending)return;
 const curStamina=Number(state.trainingStamina)||0;
 if(battle.hand.some(c=>curStamina>=effectiveCardCost(c)))return;
 if(battle.playsThisTurn===0){const t=battle.rivalTarget,r=Math.floor(t/battle.turnCount)+(battle.turn<t%battle.turnCount?1:0);battle.rival+=r;}
 recoverTrainingStamina(TURN_SKIP_STAMINA_RECOVERY);
 battle.log='体力が尽きたため、このターンをスキップ。体力が '+TURN_SKIP_STAMINA_RECOVERY+' 回復した。';
 discardRemainingHand();
 tickBattleTurnBuffs();
 if(battle.turn>=battle.turnCount-1){finalizeFestivalBattle();}
 else{battle.turn++;prepareBattleTurn();sfx('tap');}
 save();renderLive();
}
function finishCardTurn(){
 if(!battle||!battle.waiting)return;
 if(battle.finished){if(state.day>=7&&state.actions<=0&&!state.ending){renderLive();return;}return;}
 discardRemainingHand();
 tickBattleTurnBuffs();
 battle.turn++;battle.waiting=false;prepareBattleTurn();save();renderLive();
}
function pullGacha(){if(!state.tickets)state.tickets=0;if(state.tickets<1){toast('チケットがないよ。ジュエルで交換できるよ。');return;}state.tickets--;state.costumeCoins=Number(state.costumeCoins)||0;const pool=gachaPool();const c=drawGachaCostume(pool);let message='';if(state.closet.includes(c.id)){const reward=c.rarity==='SSR'?30:c.rarity==='SR'?18:8;state.costumeCoins+=reward;message='かぶり：'+c.emoji+' '+c.name+'。衣装コイン +'+reward+'に変換！';}else{state.closet.push(c.id);message='新衣装GET！ '+c.emoji+' '+c.name+'（'+c.rarity+'）';sfx(c.rarity==='SSR'?'rare':'win');}save();renderGacha();const res=$('gachaResult');if(res){res.style.display='block';res.textContent=message;}if($('jewelCount'))$('jewelCount').textContent=state.jewels;toast(message);}

function openProductionPreparation(){
 if(!state||!state.prologueSeen){toast('まず最初の物語を読んでね。');return;}
 preparation.idol=PLAYABLE_IDOLS.includes(state.idol)?state.idol:'mirai';
 preparation.item='vocal';
 preparation.costume=costumes.some(c=>c.id===state.equipped&&state.closet.includes(c.id)&&(!c.owner||c.owner===preparation.idol))?state.equipped:'uniform';
 preparation.ideaBookIds=[];
 preparation.scrapIds=[];
 renderPreparation();
 $('productionPrepOverlay').classList.add('show');
}
function renderPreparation(){
 const id=PLAYABLE_IDOLS.includes(preparation.idol)?preparation.idol:'mirai';preparation.idol=id;
 const picks=PLAYABLE_IDOLS.map(key=>[key,idols[key]]).map(([key,x])=>'<button class="prep-idol '+(key===id?'selected':'')+'" data-prep-idol="'+key+'"><span>'+x.emoji+'</span><strong>'+x.name+'</strong><small>'+x.role+'</small></button>').join('');
 const owned=costumes.filter(x=>x.id==='uniform'||state.closet.includes(x.id)).filter(x=>!x.owner||x.owner===id);
 const costumeOptions=owned.map(x=>'<option value="'+x.id+'" '+(preparation.costume===x.id?'selected':'')+'>'+x.name+'（'+x.rarity+'）</option>').join('');
 const ideaBooks=loadIdeaBooks();
 const scraps=loadScraps();
 preparation.ideaBookIds=(preparation.ideaBookIds||[]).filter(bid=>ideaBooks.some(b=>b.id===bid)).slice(0,IDEA_BOOK_SELECT_LIMIT);
 preparation.scrapIds=(preparation.scrapIds||[]).filter(sid=>scraps.some(s=>s.id===sid)).slice(0,SCRAP_SELECT_LIMIT);
 const ideaHtml=ideaBooks.length
  ?'<div class="prep-archive-grid">'+ideaBooks.map(b=>{
    const sel=preparation.ideaBookIds.includes(b.id);
    return '<button type="button" class="prep-archive-item'+(sel?' selected':'')+'" data-prep-idea-id="'+esc(b.id)+'"><strong>📓 '+esc(b.title)+(sel?' ✓':'')+'</strong><small>'+esc((b.bonuses||[]).map(formatIdeaBonus).join(' / '))+'</small></button>';
   }).join('')+'</div>'
  :'<div class="prep-archive-empty">まだアイデア帳を持っていないよ（育成終了で獲得）。</div>';
 const scrapHtml=scraps.length
  ?'<div class="prep-archive-grid">'+scraps.map(s=>{
    const sel=preparation.scrapIds.includes(s.id);
    const cd=s.inheritedCard?SKILL_CARD_MAP[s.inheritedCard.id]:null;
    return '<button type="button" class="prep-archive-item'+(sel?' selected':'')+'" data-prep-scrap-id="'+esc(s.id)+'"><strong>🗂 '+esc(s.title)+(sel?' ✓':'')+'</strong><small>'+(cd?'引き継ぎ：'+cd.icon+' '+esc(cd.name)+(s.inheritedCard.upgraded?'+':''):'引き継ぎカードなし')+' · 再利用可</small></button>';
   }).join('')+'</div>'
  :'<div class="prep-archive-empty">まだスクラップを持っていないよ（育成終了で保存）。</div>';
 $('productionPrepContent').innerHTML='<div class="eyebrow">FAIRY SUPPORT PREPARATION</div><h2>活動の準備</h2><p class="prep-lead">今回の7日間を一緒に歩むアイドルと、持ち込むアイテム・アイデア帳・スクラップを選ぼう。</p><h3>1. 一緒に活動するアイドル</h3><div class="prep-idols">'+picks+'</div><h3>2. 着用する衣装</h3><select id="prepCostume" class="prep-select">'+costumeOptions+'</select><h3>3. 持ち込むサポートアイテム</h3><div class="prep-items"><button class="prep-item '+(preparation.item==='vocal'?'selected':'')+'" data-prep-item="vocal">🎤 <b>ボーカルノート</b><small>開始時に歌唱力 +5</small></button><button class="prep-item '+(preparation.item==='dance'?'selected':'')+'" data-prep-item="dance">✦ <b>ステップガイド</b><small>開始時にダンス +5</small></button><button class="prep-item '+(preparation.item==='charm'?'selected':'')+'" data-prep-item="charm">✧ <b>表現のミラー</b><small>開始時に表現力 +5</small></button></div><h3>4. アイデア帳（最大2個 · 選択 '+preparation.ideaBookIds.length+'/2）</h3>'+ideaHtml+'<h3>5. スクラップ（最大2個 · 選択 '+preparation.scrapIds.length+'/2）</h3>'+scrapHtml+'<div class="prep-actions"><button class="secondary" data-close-prep>戻る</button><button class="primary" data-confirm-production>この内容で活動開始！</button></div>';
 $('prepCostume')?.addEventListener('change',e=>preparation.costume=e.target.value);
 $('productionPrepContent').querySelectorAll('[data-prep-idol]').forEach(b=>b.addEventListener('click',()=>{preparation.idol=b.dataset.prepIdol;preparation.costume='uniform';renderPreparation();}));
 $('productionPrepContent').querySelectorAll('[data-prep-item]').forEach(b=>b.addEventListener('click',()=>{preparation.item=b.dataset.prepItem;renderPreparation();}));
 $('productionPrepContent').querySelectorAll('[data-prep-idea-id]').forEach(b=>b.addEventListener('click',()=>{
  const bid=b.dataset.prepIdeaId;
  const idx=preparation.ideaBookIds.indexOf(bid);
  if(idx>=0)preparation.ideaBookIds.splice(idx,1);
  else if(preparation.ideaBookIds.length<IDEA_BOOK_SELECT_LIMIT)preparation.ideaBookIds.push(bid);
  else toast('アイデア帳は最大2個まで選べるよ。');
  renderPreparation();
 }));
 $('productionPrepContent').querySelectorAll('[data-prep-scrap-id]').forEach(b=>b.addEventListener('click',()=>{
  const sid=b.dataset.prepScrapId;
  const idx=preparation.scrapIds.indexOf(sid);
  if(idx>=0)preparation.scrapIds.splice(idx,1);
  else if(preparation.scrapIds.length<SCRAP_SELECT_LIMIT)preparation.scrapIds.push(sid);
  else toast('スクラップは最大2個まで選べるよ。');
  renderPreparation();
 }));
 $('productionPrepContent')?.querySelector('[data-close-prep]')?.addEventListener('click',()=>$('productionPrepOverlay').classList.remove('show'));
 $('productionPrepContent')?.querySelector('[data-confirm-production]')?.addEventListener('click',startProduction);
}
function openProductionMenu(){if(!state?.productionActive)return;let modal=$('productionMenuModal');if(!modal){modal=document.createElement('div');modal.id='productionMenuModal';modal.className='overlay';modal.innerHTML='<div class="modal production-menu-modal"><div class="eyebrow">ACTIVITY MENU</div><h2>育成メニュー</h2><p class="modal-lead">育成を終了するとホームに戻るよ。途中でリタイアしても、開始時に消費したスタミナは戻らないよ。</p><div class="choice-stack"><button class="danger" data-retire-production>育成をリタイアしてホームへ戻る</button><button class="secondary" data-close-production-menu>育成を続ける</button></div></div>';document.body.appendChild(modal);modal.querySelector('[data-close-production-menu]').addEventListener('click',()=>modal.classList.remove('show'));modal.querySelector('[data-retire-production]').addEventListener('click',retireProduction);}modal.classList.add('show');}
function retireProduction(){if(!state?.productionActive)return;const modal=$('productionMenuModal');if(modal)modal.classList.remove('show');state.productionActive=false;state.ending=false;state.retired=true;state.retiredAt=Date.now();save();battle=null;pendingEvent=null;syncProductionNavigation();renderHome();showScreen('home');toast('育成をリタイアしたよ。スタミナは消費済みのままだよ。');}
function startProduction(){
 const old=state, idol=preparation.idol, name=old.name||old.fairyName||'ルミ';
 recoverStamina();if((Number(old.stamina)||0)<1){toast('スタミナが足りないよ。30分ごとに1回復するよ。');renderHome();return;}
 const next=freshState(name,idol);
 next.stamina=Math.max(0,(Number(old.stamina)||0)-1);next.staminaUpdatedAt=old.staminaUpdatedAt||Date.now();
 next.trainingStamina=trainingStaminaMax(next);next.productionActive=true;next.prologueSeen=true;next.runCount=(old.runCount||0)+(old.productionActive?0:1);
 next.jewels=old.jewels??100;next.money=old.money??500;next.tickets=old.tickets??1;next.costumeCoins=Number(old.costumeCoins)||0;
 next.closet=[...new Set(old.closet||['uniform'])];next.lessonLevels={...(old.lessonLevels||{vocal:1,dance:1,charm:1})};
 next.lifetimeFans=old.lifetimeFans||old.fans||0;next.equipped=preparation.costume;
 if(!next.closet.includes(preparation.costume))next.closet.push(preparation.costume);
 next.stats[preparation.item]=clamp(next.stats[preparation.item]+5);
 next.logs=[{icon:'✦',text:'活動開始！ '+idols[idol].name+'と7日間の挑戦へ。'}];
 next.day=1;next.weekLessonSchedule=null;next.prepPoints=0;next.ownedSkillCards=Array.isArray(old.ownedSkillCards)?old.ownedSkillCards:[];next.cardDeck=[];next.inheritedCards=[];next.activeIdeaBookIds=[];next.activeIdeaBookSummary=[];next.activeScrapIds=[];next.archiveGranted=false;next.lastIdeaBookId=null;next.lastScrapId=null;next.pendingCardPick=null;next.cardPickDoneDays=[];next.prepItems=[];next.restUsedDays=[];prepareLessonDay(next);next.eventDays=[];next.ending=false;next.won=false;next.liveAttempted=false;next.liveScore=0;next.festivalBattleStarted=false;
 const usedIdeas=applySelectedIdeaBooks(next,preparation.ideaBookIds);
 const usedScraps=applySelectedScraps(next,preparation.scrapIds);
 if(usedIdeas.length)next.logs.push({icon:'📓',text:'アイデア帳 '+usedIdeas.length+'個を反映：'+next.activeIdeaBookSummary.join(' / ')});
 if(usedScraps.length)next.logs.push({icon:'🗂',text:'スクラップ '+usedScraps.length+'個を使用（引き継ぎカード '+next.inheritedCards.length+'枚・再利用可）'});
 state=next;localStorage.setItem(ACTIVE_IDOL_KEY,idol);save();battle=null;pendingEvent=null;
 $('productionPrepOverlay').classList.remove('show');
 syncProductionNavigation();
 renderPlan();renderLive();showScreen('plan');toast('7日間の活動が始まったよ！');
}


let devTab='flow';
function updateDeveloperButton(){['developerModeToggle','developerModeToggleSetup'].forEach(id=>{const button=$(id);if(button){button.textContent=developerMode?'開発者モード ON':'開発者モード';button.setAttribute('aria-pressed',String(developerMode));}});}
function renderDeveloperScreens(screen='home'){if(!state)return;syncProductionNavigation();renderHome();renderPlan();renderUpgrade();renderStory();renderLive();renderGacha();renderCloset();showScreen(screen);}
function devCardEntryState(id){const found=(state.cardDeck||[]).find(e=>e.id===id);return !found?'none':found.upgraded?'plus':'base';}
function renderDeveloperPanel(){
 let panel=$('developerModePanel');
 if(!panel){panel=document.createElement('div');panel.id='developerModePanel';panel.className='overlay';document.body.appendChild(panel);}
 const active=state?.productionActive?'育成中':'育成前';
 const maxSta=trainingStaminaMax();
 const curBattle=battle&&!battle.finished;
 const tabs=[['flow','進行'],['status','ステ・衣装'],['deck','デッキ'],['battle','バトル']].map(([k,lbl])=>'<button type="button" class="dev-tab'+(devTab===k?' active':'')+'" data-dev-tab="'+k+'">'+lbl+'</button>').join('');
 let body='';
 if(devTab==='flow'){
  const dayBtns=[1,2,3,4,5,6,7].map(d=>'<button type="button" class="'+(state.day===d?'primary':'secondary')+' dev-btn" data-dev-action="jump-day-'+d+'">D'+d+'</button>').join('');
  body='<div class="dev-group"><div class="dev-group-label">日付ジャンプ（1タップ）</div><div class="dev-row-7">'+dayBtns+'</div></div>'
   +'<div class="dev-group"><div class="dev-group-label">クイック起動</div><div class="dev-row-2">'
   +'<button type="button" class="primary dev-btn" data-dev-action="instant-audition">★ 最終オーディション即開始</button>'
   +'<button type="button" class="secondary dev-btn" data-dev-action="open-card-pick">🃏 カード3択テスト</button>'
   +'<button type="button" class="secondary dev-btn" data-dev-action="begin-production">育成開始状態にする</button>'
   +'<button type="button" class="secondary dev-btn" data-dev-action="random-event">⚡ ランダムイベント</button>'
   +'<button type="button" class="secondary dev-btn" data-dev-action="final-audition">DAY7準備/開始前へ</button>'
   +'<button type="button" class="secondary dev-btn" data-dev-action="replay-prologue">プロローグ再生</button>'
   +'</div></div>'
   +'<div class="dev-group"><div class="dev-group-label">画面移動</div><div class="dev-row-4">'
   +'<button type="button" class="secondary dev-btn" data-dev-action="go-home">ホーム</button>'
   +'<button type="button" class="secondary dev-btn" data-dev-action="go-plan">育成</button>'
   +'<button type="button" class="secondary dev-btn" data-dev-action="go-live">ライブ</button>'
   +'<button type="button" class="secondary dev-btn" data-dev-action="go-upgrade">強化</button>'
   +'<button type="button" class="secondary dev-btn" data-dev-action="go-story">物語</button>'
   +'<button type="button" class="secondary dev-btn" data-dev-action="go-gacha">ガチャ</button>'
   +'<button type="button" class="secondary dev-btn" data-dev-action="go-closet">衣装</button>'
   +'<button type="button" class="secondary dev-btn" data-dev-action="reset-actions">行動リセット</button>'
   +'</div></div>'
   +'<div class="dev-group"><div class="dev-group-label">アイデア帳・スクラップ検証（テスト領域）</div><div class="dev-row-2">'
   +'<button type="button" class="secondary dev-btn" data-dev-action="dev-gen-idea">📓 アイデア帳を生成</button>'
   +'<button type="button" class="secondary dev-btn" data-dev-action="dev-gen-scrap">🗂 スクラップを生成</button>'
   +'<button type="button" class="secondary dev-btn" data-dev-action="dev-open-archive">一覧・画像保存を開く</button>'
   +'<button type="button" class="danger dev-btn" data-dev-action="dev-clear-archive">アーカイブ全消去</button>'
   +'</div></div>';
 }else if(devTab==='status'){
  const idolBtns=PLAYABLE_IDOLS.map(id=>'<button type="button" class="'+(state.idol===id?'primary':'secondary')+' dev-btn" data-dev-action="idol-'+id+'">'+idols[id].emoji+' '+idols[id].name.split(' ')[1]+'</button>').join('');
  const costumeOpts=costumes.map(c=>'<option value="'+c.id+'"'+(state.equipped===c.id?' selected':'')+'>['+c.rarity+'] '+esc(c.name)+(c.owner?'（'+idols[c.owner]?.name.split(' ')[1]+'固有）':'')+'</option>').join('');
  const statRows=[['vocal','ボーカル'],['dance','ダンス'],['charm','表現'],['bond','絆']].map(([k,lbl])=>'<div class="dev-stat-row"><span>'+lbl+'</span><button type="button" class="secondary dev-mini" data-dev-action="stat-'+k+'-m10">-10</button><input type="number" min="0" max="100" value="'+(Number(state.stats[k])||0)+'" data-dev-stat-input="'+k+'"><button type="button" class="secondary dev-mini" data-dev-action="stat-'+k+'-p10">+10</button><button type="button" class="secondary dev-mini" data-dev-action="stat-'+k+'-max">100</button></div>').join('');
  body='<div class="dev-group"><div class="dev-group-label">アイドル・着用衣装</div><div class="dev-row-3">'+idolBtns+'</div><select class="dev-select" data-dev-costume>'+costumeOpts+'</select></div>'
   +'<div class="dev-group"><div class="dev-group-label">パラメータ直接調整</div><div class="dev-stat-list">'+statRows+'</div><div class="dev-row-2" style="margin-top:6px"><button type="button" class="secondary dev-btn" data-dev-action="max-stats">全能力 100</button><button type="button" class="secondary dev-btn" data-dev-action="reset-stats">全能力 20</button></div></div>'
   +'<div class="dev-group"><div class="dev-group-label">体力・準備pt</div><div class="dev-row-4"><button type="button" class="secondary dev-btn" data-dev-action="sta-1">体力1</button><button type="button" class="secondary dev-btn" data-dev-action="sta-10">体力10</button><button type="button" class="secondary dev-btn" data-dev-action="sta-25">体力25</button><button type="button" class="primary dev-btn" data-dev-action="restore-stamina">全回復</button></div><div class="dev-row-3" style="margin-top:6px"><button type="button" class="secondary dev-btn" data-dev-action="prep-p5">準備+5pt</button><button type="button" class="secondary dev-btn" data-dev-action="prep-p20">準備+20pt</button><button type="button" class="secondary dev-btn" data-dev-action="prep-0">準備0pt</button></div></div>'
   +'<div class="dev-group"><div class="dev-group-label">資源・育成データ</div><div class="dev-row-3"><button type="button" class="secondary dev-btn" data-dev-action="add-jewels">💎+1000</button><button type="button" class="secondary dev-btn" data-dev-action="add-money">💰+10000</button><button type="button" class="secondary dev-btn" data-dev-action="add-tickets">🎟+10</button><button type="button" class="secondary dev-btn" data-dev-action="max-lessons">レッスンLv10</button><button type="button" class="secondary dev-btn" data-dev-action="unlock-costumes">全衣装解放</button><button type="button" class="secondary dev-btn" data-dev-action="fill-stamina-max">スタミナMAX</button></div></div>';
 }else if(devTab==='deck'){
  const skillToggles=SKILL_CARD_DEFS.map(c=>{
   const st=devCardEntryState(c.id);
   const badge=st==='plus'?'強化+':st==='base'?'未強化':'未所持';
   return '<button type="button" class="dev-card-toggle state-'+st+' rarity-'+c.rarity+'" data-dev-action="toggle-card-'+c.id+'"><span>'+c.icon+' <b>'+esc(c.name)+'</b></span><small>'+RARITY_LABELS[c.rarity]+' · '+badge+'</small></button>';
  }).join('');
  const perfToggles=prepSkillDefinitions.map(c=>{
   const has=(state.ownedSkillCards||[]).includes(c.id);
   return '<button type="button" class="dev-btn '+(has?'primary':'secondary')+'" data-dev-action="toggle-perf-'+c.id+'">'+c.icon+' '+c.type.toUpperCase()+'18 '+(has?'✓':'')+'</button>';
  }).join('');
  body='<div class="dev-group"><div class="dev-group-label">ワンクリック編成プリセット</div><div class="dev-row-2">'
   +'<button type="button" class="primary dev-btn" data-dev-action="grant-all-cards">全9種（強化+）</button>'
   +'<button type="button" class="secondary dev-btn" data-dev-action="grant-all-base">全9種（未強化）</button>'
   +'<button type="button" class="secondary dev-btn" data-dev-action="preset-sleep">早寝→早起き検証</button>'
   +'<button type="button" class="secondary dev-btn" data-dev-action="preset-myth">神話コンボ検証</button>'
   +'</div><button type="button" class="danger dev-btn wide" style="margin-top:6px" data-dev-action="clear-deck">スキルデッキ全消去</button></div>'
   +'<div class="dev-group"><div class="dev-group-label">個別カード切替（タップで 未所持 → 未強化 → 強化+ → 削除）</div><div class="dev-card-grid">'+skillToggles+'</div></div>'
   +'<div class="dev-group"><div class="dev-group-label">パフォーマンスカード（Vo18/Da18/Vi18）</div><div class="dev-row-3">'+perfToggles+'</div></div>';
 }else{
  if(!curBattle){
   body='<div class="dev-group"><div class="dev-group-label">バトル未開始</div><p class="subcopy" style="margin:0 0 8px">先にオーディションを開始すると、ターン・属性・バフ・手札追加・スコアをリアルタイムに操作できるよ。</p><button type="button" class="primary dev-btn wide" data-dev-action="instant-audition">★ このデッキで最終オーディション即開始</button></div>';
  }else{
   const addHandBtns=SKILL_CARD_DEFS.map(c=>'<button type="button" class="secondary dev-btn" data-dev-action="hand-add-'+c.id+'">'+c.icon+' '+c.name+'+</button>').join('');
   body='<div class="dev-group"><div class="dev-group-label">現在バトル：T'+(battle.turn+1)+'/'+battle.turnCount+' · '+LIVE_TURN_LABELS[battle.turnType]+' · 体力 '+state.trainingStamina+'/'+maxSta+'</div><div class="dev-row-3">'
    +'<button type="button" class="'+(battle.turnType==='vocal'?'primary':'secondary')+' dev-btn" data-dev-action="turn-type-vocal">🎤 ボーカル</button>'
    +'<button type="button" class="'+(battle.turnType==='dance'?'primary':'secondary')+' dev-btn" data-dev-action="turn-type-dance">💃 ダンス</button>'
    +'<button type="button" class="'+(battle.turnType==='charm'?'primary':'secondary')+' dev-btn" data-dev-action="turn-type-charm">✨ ビジュアル</button>'
    +'</div><div class="dev-row-4" style="margin-top:6px">'
    +'<button type="button" class="secondary dev-btn" data-dev-action="turn-set-0">T1</button>'
    +'<button type="button" class="secondary dev-btn" data-dev-action="turn-set-5">T6</button>'
    +'<button type="button" class="secondary dev-btn" data-dev-action="turn-set-10">T11</button>'
    +'<button type="button" class="secondary dev-btn" data-dev-action="turn-set-11">最終T12</button>'
    +'</div></div>'
    +'<div class="dev-group"><div class="dev-group-label">手札にカードを即追加（強化+）</div><div class="dev-row-3">'+addHandBtns+'</div></div>'
    +'<div class="dev-group"><div class="dev-group-label">バフ付与・スコア操作</div><div class="dev-row-3">'
    +'<button type="button" class="secondary dev-btn" data-dev-action="buff-param30">パラ+30</button>'
    +'<button type="button" class="secondary dev-btn" data-dev-action="buff-param50">パラ量+50%3T</button>'
    +'<button type="button" class="secondary dev-btn" data-dev-action="buff-score25">スコア+25%5T</button>'
    +'<button type="button" class="secondary dev-btn" data-dev-action="buff-myth">神話3T</button>'
    +'<button type="button" class="secondary dev-btn" data-dev-action="buff-reduce">軽減-30%3T</button>'
    +'<button type="button" class="secondary dev-btn" data-dev-action="buff-hair">ヘア+5</button>'
    +'<button type="button" class="secondary dev-btn" data-dev-action="buff-play1">使用数+1</button>'
    +'<button type="button" class="secondary dev-btn" data-dev-action="buff-clear">全バフ解除</button>'
    +'<button type="button" class="secondary dev-btn" data-dev-action="restore-stamina">体力全回復</button>'
    +'</div><div class="dev-row-4" style="margin-top:6px">'
    +'<button type="button" class="secondary dev-btn" data-dev-action="score-p100">自+100</button>'
    +'<button type="button" class="secondary dev-btn" data-dev-action="score-p500">自+500</button>'
    +'<button type="button" class="secondary dev-btn" data-dev-action="rival-p100">敵+100</button>'
    +'<button type="button" class="secondary dev-btn" data-dev-action="rival-p500">敵+500</button>'
    +'</div><div class="dev-row-2" style="margin-top:6px">'
    +'<button type="button" class="primary dev-btn" data-dev-action="instant-audition">同設定でリトライ</button>'
    +'<button type="button" class="secondary dev-btn" data-dev-action="close-to-live">閉じる（ライブへ）</button>'
    +'</div></div>';
  }
 }
 panel.innerHTML='<div class="modal dev-modal"><div class="dev-header"><div><span class="eyebrow">DEVELOPER MODE</span><h2>開発者パネル</h2></div><button type="button" class="secondary dev-close-x" data-dev-action="close" aria-label="閉じる">×</button></div><div class="dev-summary-strip"><span>'+idols[state.idol].emoji+' '+idols[state.idol].name.split(' ')[1]+'</span><span>'+active+' D'+state.day+'</span><span>♥'+state.trainingStamina+'/'+maxSta+'</span><span>準備'+(state.prepPoints||0)+'pt</span><span>デッキ'+(state.cardDeck?.length||0)+'</span></div><div class="dev-tabs">'+tabs+'</div><div class="dev-body">'+body+'</div><div class="dev-footer"><button type="button" class="danger dev-btn" data-dev-action="reset-test">テスト初期化</button><button type="button" class="secondary dev-btn" data-dev-action="exit">通常データへ</button><button type="button" class="primary dev-btn" data-dev-action="close">閉じる</button></div></div>';
 panel.querySelectorAll('[data-dev-tab]').forEach(btn=>btn.addEventListener('click',()=>{devTab=btn.dataset.devTab;renderDeveloperPanel();}));
 panel.querySelector('[data-dev-costume]')?.addEventListener('change',e=>{const cid=e.target.value;if(!costumes.some(c=>c.id===cid))return;if(!state.closet.includes(cid))state.closet.push(cid);state.equipped=cid;save();renderDeveloperScreens(document.querySelector('.screen.active')?.id?.replace('screen-','')||'home');renderDeveloperPanel();toast('衣装を「'+costumes.find(c=>c.id===cid).name+'」に変更！');});
 panel.querySelectorAll('[data-dev-stat-input]').forEach(inp=>inp.addEventListener('change',e=>{const k=inp.dataset.devStatInput;state.stats[k]=clamp(Number(e.target.value)||0);save();renderDeveloperScreens(document.querySelector('.screen.active')?.id?.replace('screen-','')||'home');}));
 panel.classList.add('show');
}
function toggleDeveloperMode(){
 if(developerMode){
  if(!state){state=freshState();state.prologueSeen=true;state.productionActive=true;prepareLessonDay(state);save();}
  $('setupOverlay').classList.remove('show');renderDeveloperScreens(state.productionActive?(document.querySelector('.screen.active')?.id?.replace('screen-','')||'plan'):'home');renderDeveloperPanel();return;
 }
 let testState=state?JSON.parse(JSON.stringify(state)):freshState();
 if(!state){testState.prologueSeen=true;testState.productionActive=true;prepareLessonDay(testState);$('setupOverlay').classList.remove('show');}
 developerMode=true;sessionStorage.setItem('etoile-academy-dev-mode','on');state=testState;
 try{localStorage.setItem(DEV_SAVE_KEY,JSON.stringify(state));}catch(e){}
 updateDeveloperButton();renderDeveloperScreens(state.productionActive?'plan':'home');renderDeveloperPanel();toast('開発者モードに切り替えたよ。通常データは保護されているよ。');
}
function exitDeveloperMode(){
 const panel=$('developerModePanel');if(panel)panel.classList.remove('show');
 $('eventOverlay')?.classList.remove('show');$('productionPrepOverlay')?.classList.remove('show');
 developerMode=false;sessionStorage.removeItem('etoile-academy-dev-mode');state=loadState();battle=null;pendingEvent=null;updateDeveloperButton();
 if(state&&state.stats){renderHome();renderPlan();renderUpgrade();renderStory();renderLive();renderGacha();renderCloset();showScreen(state.productionActive?'plan':'home');}
 else{document.querySelectorAll('.screen').forEach(el=>el.classList.remove('active'));prepareIntro();}
 toast('通常のセーブデータに戻ったよ。');
}
function handleDeveloperAction(action){
 if(!developerMode||!state)return;
 const close=()=>{const p=$('developerModePanel');if(p)p.classList.remove('show');};
 const curScreen=()=>document.querySelector('.screen.active')?.id?.replace('screen-','')||'home';
 if(action==='close'){close();return;}
 if(action==='close-to-live'){close();renderDeveloperScreens('live');return;}
 if(action==='exit'){exitDeveloperMode();return;}
 if(action==='add-jewels')state.jewels=(Number(state.jewels)||0)+1000;
 else if(action==='add-money')state.money=(Number(state.money)||0)+10000;
 else if(action==='add-tickets')state.tickets=(Number(state.tickets)||0)+10;
 else if(action==='fill-stamina-max'){state.stamina=STAMINA_MAX;state.staminaUpdatedAt=Date.now();}
 else if(action==='restore-stamina'){state.trainingStamina=trainingStaminaMax();}
 else if(action==='sta-1'){state.trainingStamina=1;}
 else if(action==='sta-10'){state.trainingStamina=10;}
 else if(action==='sta-25'){state.trainingStamina=25;}
 else if(action==='prep-p5'){state.prepPoints=(state.prepPoints||0)+5;}
 else if(action==='prep-p20'){state.prepPoints=(state.prepPoints||0)+20;}
 else if(action==='prep-0'){state.prepPoints=0;}
 else if(action==='max-stats'){['vocal','dance','charm','bond'].forEach(k=>state.stats[k]=100);}
 else if(action==='reset-stats'){['vocal','dance','charm','bond'].forEach(k=>state.stats[k]=20);}
 else if(action==='max-lessons'){state.lessonLevels={vocal:10,dance:10,charm:10};}
 else if(action==='unlock-costumes'){state.closet=[...new Set([...state.closet,...costumes.map(c=>c.id)])];}
 else if(action==='grant-all-cards'){state.cardDeck=SKILL_CARD_DEFS.map(c=>({id:c.id,upgraded:true}));toast('新スキルカード9種を強化+で追加！');}
 else if(action==='grant-all-base'){state.cardDeck=SKILL_CARD_DEFS.map(c=>({id:c.id,upgraded:false}));toast('新スキルカード9種を未強化で追加！');}
 else if(action==='preset-sleep'){state.cardDeck=[{id:'early-sleep',upgraded:true},{id:'early-rise',upgraded:true}];toast('早寝+・早起き+セット！');}
 else if(action==='preset-myth'){state.cardDeck=['idol-myth','makeup','appointment','early-sleep','early-rise','hydration'].map(id=>({id,upgraded:true}));toast('神話コンボセット（強化+）！');}
 else if(action==='clear-deck'){state.cardDeck=[];state.ownedSkillCards=[];toast('スキルデッキを全消去したよ！');}
 else if(action.startsWith('toggle-card-')){
  const id=action.slice(12);state.cardDeck=Array.isArray(state.cardDeck)?state.cardDeck:[];
  const idx=state.cardDeck.findIndex(e=>e.id===id);
  if(idx<0)state.cardDeck.push({id,upgraded:false});
  else if(!state.cardDeck[idx].upgraded)state.cardDeck[idx].upgraded=true;
  else state.cardDeck.splice(idx,1);
 }
 else if(action.startsWith('toggle-perf-')){
  const id=action.slice(12);state.ownedSkillCards=Array.isArray(state.ownedSkillCards)?state.ownedSkillCards:[];
  const idx=state.ownedSkillCards.indexOf(id);
  if(idx<0)state.ownedSkillCards.push(id);else state.ownedSkillCards.splice(idx,1);
 }
 else if(action.startsWith('idol-')){
  const id=action.slice(5);if(PLAYABLE_IDOLS.includes(id)){state.idol=id;const starter=initialCostumeByIdol[id];if(starter&&!state.closet.includes(starter))state.closet.push(starter);state.equipped=starter||state.equipped;toast('アイドルを'+idols[id].name+'に切替！');}
 }
 else if(action.startsWith('stat-')){
  const m=action.match(/^stat-(vocal|dance|charm|bond)-(m10|p10|max)$/);
  if(m){const [,k,op]=m;state.stats[k]=op==='max'?100:clamp((Number(state.stats[k])||0)+(op==='p10'?10:-10));}
 }
 else if(action.startsWith('jump-day-')){
  const d=Number(action.slice(9));state.productionActive=true;state.prologueSeen=true;state.ending=false;state.day=Math.max(1,Math.min(7,d));state.festivalBattleStarted=false;state.festivalBattleCompleted=false;battle=null;prepareLessonDay(state);close();save();renderDeveloperScreens('plan');return;
 }
 else if(action==='instant-audition'){
  state.productionActive=true;state.prologueSeen=true;state.ending=false;state.day=7;state.actions=0;state.liveAttempted=false;state.festivalBattleStarted=false;state.festivalBattleCompleted=false;battle=null;close();startLive(true);return;
 }
 else if(action==='open-card-pick'){close();state.productionActive=true;state.day=Math.min(6,Math.max(1,state.day||1));offerDailyCardPick('テスト配布',true);return;}
 else if(action==='begin-production'){state.productionActive=true;state.prologueSeen=true;state.ending=false;state.day=Math.max(1,Math.min(7,state.day||1));prepareLessonDay(state);state.liveAttempted=false;battle=null;}
 else if(action==='day-one'){state.day=1;state.festivalBattleStarted=false;state.festivalBattleCompleted=false;battle=null;prepareLessonDay(state);}
 else if(action==='day-seven'){state.day=7;state.festivalBattleStarted=false;state.festivalBattleCompleted=false;battle=null;prepareLessonDay(state);}
 else if(action==='reset-actions'){prepareLessonDay(state);state.liveAttempted=false;battle=null;}
 else if(action==='random-event'){const ev=eventPool[Math.floor(Math.random()*eventPool.length)];pendingEvent=ev;close();save();showEvent(ev);return;}
 else if(action==='replay-prologue'){close();save();showPrologue('story');return;}
 else if(action==='final-audition'){state.productionActive=true;state.prologueSeen=true;state.ending=false;state.day=7;state.actions=0;state.liveAttempted=false;state.festivalBattleStarted=false;state.festivalBattleCompleted=false;battle=null;close();save();renderDeveloperScreens('live');return;}
 else if(action.startsWith('turn-type-')&&battle&&!battle.finished){battle.turnType=action.slice(10);battle.waiting=false;}
 else if(action.startsWith('turn-set-')&&battle&&!battle.finished){const t=Math.max(0,Math.min(battle.turnCount-1,Number(action.slice(9))||0));battle.turn=t;battle.waiting=false;prepareBattleTurn();}
 else if(action.startsWith('hand-add-')&&battle&&!battle.finished){const def=SKILL_CARD_MAP[action.slice(9)];if(def){battle.hand.push({uid:'dev-'+Date.now()+'-'+Math.random().toString(36).slice(2,5),defId:def.id,name:def.name+'+',baseName:def.name,rarity:def.rarity,kind:def.kind,type:battleTurnFallbackType(def.kind),icon:def.icon,base:def.id==='early-rise'?50:0,cost:def.upgradedCost,upgraded:true,singleUse:!!def.singleUse,desc:def.upgradedDesc});toast(def.name+'+を手札に追加！');}}
 else if(action==='buff-param30'&&battle){battle.permParamBonus=(battle.permParamBonus||0)+30;}
 else if(action==='buff-param50'&&battle){battle.paramBoostTurns=3;}
 else if(action==='buff-score25'&&battle){battle.scoreBoostTurns=5;}
 else if(action==='buff-myth'&&battle){battle.mythTurns=3;}
 else if(action==='buff-reduce'&&battle){battle.costReduceTurns=3;}
 else if(action==='buff-hair'&&battle){battle.hairstyleActive=true;}
 else if(action==='buff-play1'&&battle){battle.maxPlaysThisTurn=(battle.maxPlaysThisTurn||1)+1;}
 else if(action==='buff-clear'&&battle){battle.permParamBonus=0;battle.tempParamBonus=0;battle.nextTurnParamBonus=0;battle.permScorePct=0;battle.paramBoostTurns=0;battle.scoreBoostTurns=0;battle.costReduceTurns=0;battle.mythTurns=0;battle.hairstyleActive=false;}
 else if(action==='score-p100'&&battle){battle.player+=100;}
 else if(action==='score-p500'&&battle){battle.player+=500;}
 else if(action==='rival-p100'&&battle){battle.rival+=100;}
 else if(action==='rival-p500'&&battle){battle.rival+=500;}
 else if(action.startsWith('go-')){const screen=action.slice(3);close();renderDeveloperScreens(screen);return;}
 else if(action==='dev-gen-idea'){const b=createIdeaBookFromRun(state,true);toast('アイデア帳「'+b.title+'」を生成！');}
 else if(action==='dev-gen-scrap'){const tmp=state.cardDeck?.length?state:{...state,cardDeck:[SKILL_CARD_DEFS[Math.floor(Math.random()*SKILL_CARD_DEFS.length)]].map(c=>({id:c.id,upgraded:Math.random()<0.4}))};const sc=createScrapFromRun({...tmp,won:true},Math.max(980,Number(state.festivalScore)||1150),FESTIVAL_RIVAL_TARGET);toast('スクラップ「'+sc.title+'」を生成！');}
 else if(action==='dev-open-archive'){close();openArchiveModal('scrap');return;}
 else if(action==='dev-clear-archive'){askConfirm('テスト用のアイデア帳とスクラップを全消去する？',()=>{saveIdeaBooks([]);saveScraps([]);renderDeveloperScreens(curScreen());renderDeveloperPanel();toast('テスト用アーカイブを全消去したよ。');});return;}
 else if(action==='reset-test'){askConfirm('テスト用データだけを初期化する？通常データは変更されないよ。',()=>{state=freshState(state.fairyName||state.name||'ルミ',state.idol||'mirai');state.prologueSeen=true;state.productionActive=true;prepareLessonDay(state);battle=null;pendingEvent=null;save();renderDeveloperScreens(curScreen());renderDeveloperPanel();toast('テスト用データを初期化したよ。');});return;}
 save();renderDeveloperScreens(curScreen());renderDeveloperPanel();
}

let dynamicDelegateBound=false;
function bindDynamic(){
 if(dynamicDelegateBound)return;
 dynamicDelegateBound=true;
 document.addEventListener('click',event=>{
  const b=event.target instanceof Element?event.target.closest('button,[data-screen]'):null;
  if(!b)return;
  if(b.matches('.idol-pick')&&$('setupOverlay')?.contains(b)){
   document.querySelectorAll('#setupOverlay .idol-pick').forEach(item=>item.classList.toggle('selected',item===b));
   renderCostumeChoices();return;
  }
  if(b.id==='beginGame'&&$('setupOverlay')?.contains(b)){
   event.preventDefault();startStorySafely();return;
  }
  if(b.matches('[data-screen]')){
   if(b.hidden||b.disabled||(state?.productionActive&&!developerMode&&!['plan','live'].includes(b.dataset.screen))||b.hasAttribute('data-production-nav')&&!(state&&state.productionActive)){syncProductionNavigation();return;}
   event.preventDefault();showScreen(b.dataset.screen);return;
  }
   if(b.hasAttribute('data-day-live')||b.hasAttribute('data-next-day')){const m=$('dayEndModal');if(m)m.remove();if(b.hasAttribute('data-day-live')){showScreen('live');renderLive();}else nextDay();return;}if(b.hasAttribute('data-close-day-end')){$('dayEndModal')?.remove();return;}if(b.hasAttribute('data-skip-turn')){skipBattleTurn();return;}
   if(b.id==='developerModeToggle'||b.id==='developerModeToggleSetup'){toggleDeveloperMode();return;}if(b.dataset.devAction){handleDeveloperAction(b.dataset.devAction);return;}
   if(b.hasAttribute('data-open-production-menu')){openProductionMenu();return;}if(b.hasAttribute('data-retire-production')){retireProduction();return;}if(b.hasAttribute('data-return-home')){if(state?.productionActive){toast('育成メニューからリタイアしてね。');return;}state.ending=false;battle=null;pendingEvent=null;save();syncProductionNavigation();showScreen('home');return;}if(b.dataset.go){showScreen(b.dataset.go);return;}if(b.dataset.prepIdol||b.dataset.prepItem){}if(b.hasAttribute('data-start-production')){openProductionPreparation();return;}if(b.dataset.homeIdol){localStorage.setItem(developerMode?DEV_HOME_IDOL_KEY:HOME_IDOL_KEY,b.dataset.homeIdol);state.homeLineIndex=0;renderHome();return;}if(b.hasAttribute('data-close-prep')){$('productionPrepOverlay').classList.remove('show');return;}if(b.hasAttribute('data-confirm-production')){startProduction();return;}if(b.hasAttribute('data-home-line')){state.homeLineIndex=(state.homeLineIndex||0)+1;renderHome();return;}
  if(b.dataset.pickCard){chooseDailyCard(b.dataset.pickCard);return;}if(b.hasAttribute('data-skip-card-pick')){skipDailyCardPick();return;}if(b.hasAttribute('data-open-card-pick')){openDailyCardPickModal();return;}if(b.dataset.prepUpgradeCard!==undefined){buyPrepUpgradeCard(Number(b.dataset.prepUpgradeCard));return;}
  if(b.dataset.openArchive){openArchiveModal(b.dataset.openArchive);return;}
  if(b.dataset.openScrapDetail){openScrapDetailModal(b.dataset.openScrapDetail);return;}
  if(b.dataset.saveScrapImg){downloadScrapImage(b.dataset.saveScrapImg);return;}
  if(b.dataset.deleteIdea){const id=b.dataset.deleteIdea;askConfirm('このアイデア帳を削除する？',()=>{saveIdeaBooks(loadIdeaBooks().filter(x=>x.id!==id));renderArchiveModal();renderHome();toast('アイデア帳を削除したよ。');});return;}
  if(b.dataset.deleteScrap){const id=b.dataset.deleteScrap;askConfirm('このスクラップを削除する？',()=>{saveScraps(loadScraps().filter(x=>x.id!==id));if(archiveScrapPreviewId===id)archiveScrapPreviewId=null;renderArchiveModal();renderHome();toast('スクラップを削除したよ。');});return;}
  if(b.hasAttribute('data-rest-day')){restToday();return;}if(b.dataset.businessChoice){chooseBusiness(b.dataset.businessChoice);return;}if(b.hasAttribute('data-prep-recover')){buyPrepRecovery();return;}if(b.dataset.prepStat){buyPrepStat(b.dataset.prepStat);return;}if(b.dataset.prepSkill){buyPrepSkill(b.dataset.prepSkill);return;}if(b.dataset.lessonApproach){if(!state.productionActive){toast('活動開始後にレッスンできるよ。');return;}useAction(b.dataset.lessonApproach);return;}if(b.dataset.action){if(!state.productionActive){toast('活動開始後にレッスンできるよ。');return;}useAction('steady');return;}if(b.dataset.supportCard!==undefined){if(state.lessonPhase!=='support')return;const card=state.supportHand?.[Number(b.dataset.supportCard)];if(card){applySupportCard(card);toast(card.name+'でサポートしたよ！');}return;}if(b.dataset.openUpgrade){const panel=$('screen-upgrade').querySelector('[data-upgrade-panel="'+b.dataset.openUpgrade+'"]');if(panel)panel.hidden=!panel.hidden;return;}if(b.dataset.upgradeLesson){const k=b.dataset.upgradeLesson;state.lessonLevels=state.lessonLevels||{vocal:1,dance:1,charm:1};const lv=state.lessonLevels[k]||1;const cost=100*lv;if(lv>=10||state.money<cost){toast('お金が足りないか、最大レベルだよ。');return;}state.money-=cost;state.lessonLevels[k]=lv+1;save();renderUpgrade();renderPlan();toast(statName(k)+'レッスン Lv.'+(lv+1)+'！');return;}
  if(b.dataset.claimMission){claimMission(b.dataset.claimMission);return;}if(b.hasAttribute('data-claim-login')){claimLogin();return;}if(b.hasAttribute('data-read-prologue')){showPrologue('story');return;}
  if(b.dataset.readStory!==undefined){state.storyIndex=Number(b.dataset.readStory);save();renderStory();return;}
   if(b.dataset.storyChoice!==undefined){chooseStory(Number(b.dataset.storyChoice));return;}
  if(b.hasAttribute('data-next-story')){if(state.storyIndex<4){state.storyIndex++;save();renderStory();$('storyDot')?.classList.add('show');}return;}
  if(b.hasAttribute('data-start-live')){if(!state.productionActive){toast('活動開始後に挑戦できるよ。');return;}startLive();return;}if(b.hasAttribute('data-start-festival')){if(!state.productionActive)return;startLive(true);return;}if(b.hasAttribute('data-festival-ending')){if(!state.productionActive)return;state.ending=true;state.productionActive=false;save();showFestivalEnding();return;}
  if(b.dataset.playCard!==undefined){playCard(Number(b.dataset.playCard));return;}
  if(b.hasAttribute('data-next-turn')){finishCardTurn();return;}
  if(b.dataset.closetSort){closetSort=b.dataset.closetSort;renderCloset();return;}
  if(b.hasAttribute('data-gacha-rates')){const panel=$('gachaRatesPanel');if(panel){panel.hidden=!panel.hidden;b.setAttribute('aria-expanded',String(!panel.hidden));b.textContent=panel.hidden?'提供割合':'提供割合を閉じる';}return;}if(b.hasAttribute('data-gacha')){pullGacha();return;}
  if(b.hasAttribute('data-buy-ticket')){if(state.jewels<35)return;state.jewels-=35;state.tickets=(state.tickets||0)+1;save();renderGacha();if($('jewelCount'))$('jewelCount').textContent=state.jewels;toast('チケットを1枚交換したよ！');return;}
  if(b.hasAttribute('data-restart')){resetToSetup();return;}
 },false);
}
function askConfirm(message,onConfirm){
 let modal=$('confirmActionModal');
 if(modal)modal.remove();
 modal=document.createElement('div');
 modal.id='confirmActionModal';
 modal.className='overlay show';
 modal.innerHTML='<div class="modal event-modal"><div class="eyebrow">CONFIRM</div><p class="modal-lead">'+esc(message)+'</p><div class="choice-stack"><button type="button" class="danger" data-confirm-yes>はい</button><button type="button" class="secondary" data-confirm-no>キャンセル</button></div></div>';
 document.body.appendChild(modal);
 modal.querySelector('[data-confirm-no]').addEventListener('click',()=>modal.remove());
 modal.querySelector('[data-confirm-yes]').addEventListener('click',()=>{modal.remove();onConfirm();});
}
function chooseStory(i){if(!state.productionActive){toast('活動中にストーリーを進められるよ。');return;}if(state.day===2&&state.dayActivityDone)return;const s=nextStoryText();if(state.storySeen.includes(state.storyIndex))return;const c=s.choices[i];if(!c)return;const key=c[1];if(key==='bold'){state.stats.vocal=clamp(state.stats.vocal+3);state.stats.charm=clamp(state.stats.charm+2);addLog('🔥','物語で強気な選択。歌唱力 +3、表現力 +2。');}else if(key==='kind'){state.stats.bond=clamp(state.stats.bond+4);state.stats.charm=clamp(state.stats.charm+2);addLog('♡','物語で思いやりを選んだ。絆 +4、表現力 +2。');}else if(key==='team'){state.stats.bond=clamp(state.stats.bond+3);state.jewels+=5;addLog('✦','仲間と作戦を立てた。絆 +3、ジュエル +5。');}else if(['vocal','dance','charm'].includes(key)){state.stats[key]=clamp(state.stats[key]+5);addLog('✦','オーディションの作戦を決めた。'+statName(key)+' +5。');}state.storySeen.push(state.storyIndex);missionProgress('story');if(state.day===2)missionProgress('activity');if(state.day===2&&!state.dayActivityDone){recoverTrainingStamina(STORY_STAMINA_RECOVERY);state.prepPoints=(state.prepPoints||0)+2;state.dayActivityDone=true;offerDailyCardPick('ストーリー活動');}save();renderStory();renderPlan();renderHome();toast('選択を記録したよ。'+(state.day===2?' スキルカードを選ぼう！':''));sfx('card');}
function resetToSetup(){if(developerMode){askConfirm('テスト用データだけを初期状態に戻す？通常のセーブデータには影響しないよ。',()=>{state=freshState(state?.fairyName||state?.name||'ルミ',state?.idol||'mirai');state.prologueSeen=true;state.productionActive=true;prepareLessonDay(state);save();battle=null;pendingEvent=null;renderDeveloperScreens('plan');toast('テスト用データを初期化したよ。');});return;}if(state&&state.ending){const old=state;const next=freshState(old.name,old.idol);next.stamina=Math.max(0,Math.min(STAMINA_MAX,Number(old.stamina)||0));next.staminaUpdatedAt=old.staminaUpdatedAt||Date.now();next.productionActive=false;next.money=old.money||0;next.tickets=Math.max(1,old.tickets||0);next.jewels=old.jewels||0;next.closet=[...new Set(old.closet||['uniform'])];next.equipped=next.closet.includes(old.equipped)?old.equipped:'uniform';next.costumeCoins=Number(old.costumeCoins)||0;next.lessonLevels={...(old.lessonLevels||{vocal:1,dance:1,charm:1})};next.runCount=(old.runCount||0)+1;next.lifetimeFans=(old.lifetimeFans||0)+(old.fans||0);next.logs=[{icon:'↻',text:'周回 '+next.runCount+' 開始！育成・衣装・所持品を引き継いだ。'}];state=next;battle=null;pendingEvent=null;save();syncProductionNavigation();document.querySelectorAll('.screen').forEach(el=>el.classList.remove('active'));$('setupOverlay').classList.remove('show');renderHome();renderPlan();renderStory();renderLive();renderCloset();showScreen('home');toast('育成を引き継いで周回 '+state.runCount+' 開始！');return;}askConfirm('セーブデータを消して最初から始める？',()=>{localStorage.removeItem(SAVE_KEY);localStorage.removeItem(ACTIVE_IDOL_KEY);localStorage.removeItem(FAIRY_META_KEY);['mirai','reika','komugi'].forEach(id=>localStorage.removeItem(idolSaveKey(id)));localStorage.removeItem(SAVE_KEY+'-fairy-name');localStorage.removeItem(SAVE_KEY+'-first-idol');state=null;battle=null;pendingEvent=null;syncProductionNavigation();document.querySelectorAll('.screen').forEach(el=>el.classList.remove('active'));prepareIntro();});}
function renderCostumeChoices(){
 const validIds=['mirai','reika','komugi'];
 const selectedId=document.querySelector('.idol-pick.selected')?.dataset.idol;
 const id=validIds.includes(selectedId)?selectedId:'mirai';
 const signature=initialCostumeByIdol?.[id]||initialCostumeByIdol?.mirai||'starter-mirai';
 const costume=costumes?.find?.(item=>item?.id===signature)||costumes?.find?.(item=>item?.id==='starter-mirai')||{id:'starter-mirai',name:'淡恋チェリー',emoji:'🍒'};
 const firstIdol=(()=>{try{return localStorage.getItem(SAVE_KEY+'-first-idol')}catch(e){return null}})();
 const area=$('costumeChoices');if(!area)return;
 const saved=(()=>{try{const raw=localStorage.getItem(idolSaveKey(id));return raw?JSON.parse(raw):null}catch(e){return null}})();
 const owned=Array.isArray(saved?.closet)?saved.closet:[];
 const canReceive=!firstIdol||firstIdol===id;
 const descriptions={
  mirai:'オーディション開始時、ボーカルスキルカードの獲得点+5（永続）。ボーカルターン開始時、手札のボーカルスキルカードの獲得点+5（永続・2回まで）。',
  reika:'ビジュアルターンに「完璧主義」を1枚生成。基礎15pt、30%でさらに+5pt。使用数+1。',
  komugi:'毎ターン、ダンススキルカードの獲得点+2。累計+20まで。最終ターンはさらに+2。'
 };
 const status=owned.includes(signature)?'所持済み':(canReceive?'初回相棒選択で無料獲得':'初回選択アイドル限定');
 area.innerHTML='<div class="field-label">相棒アイドルの固有SSR</div><div class="starter-ssr-preview"><div class="starter-ssr-heading"><span>'+esc(costume.emoji||'✦')+'</span><div><strong>'+esc(costume.name||'固有SSR')+'</strong><small>SSR · '+status+'</small></div></div><p>'+descriptions[id]+'</p></div>';
}
function startStorySafely(){
 const setup=$('setupOverlay'),errorBox=$('setupError');
 try{
  const validIds=['mirai','reika','komugi'];
  const selectedId=document.querySelector('.idol-pick.selected')?.dataset.idol;
  const selectedIdol=validIds.includes(selectedId)?selectedIdolSafe(selectedId):'mirai';
  const name=($('playerName')?.value||'').trim().slice(0,12)||'ルミ';
  const signature=initialCostumeByIdol?.[selectedIdol]||initialCostumeByIdol?.mirai||'starter-mirai';
  let firstIdol=null,selectedSave=null;
  try{firstIdol=localStorage.getItem(SAVE_KEY+'-first-idol');}catch(e){}
  try{const raw=localStorage.getItem(idolSaveKey(selectedIdol));if(raw){const parsed=JSON.parse(raw);if(parsed&&typeof parsed==='object'&&parsed.stats&&typeof parsed.stats==='object')selectedSave=parsed;}}catch(e){}
  try{localStorage.setItem(SAVE_KEY+'-fairy-name',name);if(!firstIdol){firstIdol=selectedIdol;localStorage.setItem(SAVE_KEY+'-first-idol',firstIdol);}}catch(e){}
  if(selectedSave){state={...freshState(name,selectedIdol),...selectedSave};state.idol=selectedIdol;state.name=name;state.fairyName=name;}
  else{state=freshState(name,selectedIdol);state.tickets=1;state.logs=[];}
  state.idol=selectedIdol;state.name=name;state.fairyName=name;
  state.closet=Array.isArray(state.closet)?state.closet.filter(item=>costumes.some(c=>c.id===item)):['uniform'];
  if(!state.closet.includes('uniform'))state.closet.unshift('uniform');
  if(firstIdol===selectedIdol&&!state.closet.includes(signature))state.closet.push(signature);
  const equipped=costumes.find(c=>c.id===state.equipped);
  state.equipped=firstIdol===selectedIdol?signature:(state.closet.includes(state.equipped)&&(!equipped?.owner||equipped.owner===selectedIdol)?state.equipped:'uniform');
  state.prologueSeen=false;
  save();updateSoundButton();
  showPrologue();sfx('win');
  if($('storyScreen')&&!$('storyScreen').classList.contains('show')){$('storyScreen').classList.add('show');$('storyScreen').setAttribute('aria-hidden','false');}
  setup?.classList.remove('show');
 }catch(err){
  console.error('Étoile Academy start fallback:',err);
  try{
   const fallbackId='mirai',name=($('playerName')?.value||'').trim().slice(0,12)||'ルミ';
   state=freshState(name,fallbackId);state.tickets=1;state.logs=[];state.closet=['uniform',initialCostumeByIdol?.mirai||'starter-mirai'];state.equipped=initialCostumeByIdol?.mirai||'starter-mirai';state.prologueSeen=false;
   try{save()}catch(e){}
   showPrologue();
   if($('storyScreen')){$('storyScreen').classList.add('show');$('storyScreen').setAttribute('aria-hidden','false');}
   setup?.classList.remove('show');
  }catch(fallbackError){
   console.error('Étoile Academy fallback failed:',fallbackError);
   if(errorBox)errorBox.textContent='開始処理を復旧できませんでした。ページを再読み込みしてください。';
   setup?.classList.add('show');
  }
 }
}
function selectedIdolSafe(id){return ['mirai','reika','komugi'].includes(id)?id:'mirai';}
function bindSetupControls(){
 const root=$('setupOverlay');if(!root||root.dataset.setupControlsBound==='1')return;
 root.dataset.setupControlsBound='1';
 root.addEventListener('click',event=>{
  const idolButton=event.target.closest?.('.idol-pick');
  if(idolButton&&root.contains(idolButton)){
   root.querySelectorAll('.idol-pick').forEach(button=>button.classList.toggle('selected',button===idolButton));
   renderCostumeChoices();return;
  }
  const begin=event.target.closest?.('#beginGame');
  if(begin&&root.contains(begin)){event.preventDefault();startStorySafely();}
 });
}
const resetButton = $('resetGame');
if (resetButton) {
 resetButton.addEventListener('click',resetToSetup);
}
$('soundToggle')?.addEventListener('click',()=>{if(!state){state={sfx:localStorage.getItem(SOUND_KEY)!=='off'};}state.sfx=!state.sfx;localStorage.setItem(SOUND_KEY,state.sfx?'on':'off');updateSoundButton();if(state.sfx)sfx('tap');save();});
$('eventChoices')?.addEventListener('click',e=>{const b=e.target.closest('[data-event-choice]');if(b)chooseEvent(Number(b.dataset.eventChoice));});

window.EtoileGame = {
 isDeveloperMode:()=>!!developerMode,
 isProductionActive:()=>!!state?.productionActive,
 getFairyName:()=>state?.fairyName||state?.name||'妖精',
 getMoney:()=>Number(state?.money)||0,
 getLessonUpgradeData(){
  if(!state)return null;
  return {money:Number(state.money)||0,lessonLevels:{vocal:1,dance:1,charm:1,...(state.lessonLevels||{})},productionActive:!!state.productionActive};
 },
 upgradeLesson(key){
  if(!state||state.productionActive)return {ok:false,reason:'active'};
  if(!['vocal','dance','charm'].includes(key))return {ok:false,reason:'invalid'};
  state.lessonLevels=state.lessonLevels||{vocal:1,dance:1,charm:1};
  const level=state.lessonLevels[key]||1,cost=100*level;
  if(level>=10)return {ok:false,reason:'max'};
  if((Number(state.money)||0)<cost)return {ok:false,reason:'funds'};
  state.money-=cost;state.lessonLevels[key]=level+1;save();
  if($('screen-upgrade')?.classList.contains('active'))renderUpgrade();
  toast(statName(key)+'レッスン Lv.'+(level+1)+'！');
  return {ok:true,level:level+1,money:state.money};
 },
 addMoney(amount){
  const value=Math.floor(Number(amount));
  if(!state||!Number.isFinite(value)||value<=0)return false;
  state.money=(Number(state.money)||0)+value;
  save();
  if($('screen-upgrade')?.classList.contains('active'))renderUpgrade();
  if($('screen-home')?.classList.contains('active'))renderHome();
  return true;
 }
};
function boot(){
 try{
  bindDynamic();
  const eventOverlay=$('eventOverlay');if(eventOverlay){eventOverlay.classList.remove('show');eventOverlay.hidden=true;}
  const prepOverlay=$('productionPrepOverlay');if(prepOverlay)prepOverlay.classList.remove('show');
  state=loadState();
  if(state&&state.stats){
   if(typeof state.prologueSeen==='undefined')state.prologueSeen=true;
   if(!state.eventDays)state.eventDays=[];
   if(typeof state.productionActive!=='boolean')state.productionActive=false;
   save();
   updateDeveloperButton();updateSoundButton();syncProductionNavigation();
   if(state.ending){showFestivalEnding();}
   else{renderHome();renderPlan();renderStory();renderLive();renderCloset();showScreen('home');}
   $('setupOverlay')?.classList.remove('show');
   return;
  }
  updateDeveloperButton();updateSoundButton();syncProductionNavigation();
  prepareIntro();
 }catch(error){
  console.error('[Etoile Academy] boot failed:',error);
  if(state&&state.stats){
   try{$('setupOverlay')?.classList.remove('show');renderHome();showScreen('home');}
   catch(renderError){console.error('[Etoile Academy] fallback render failed:',renderError);}
  }else{$('setupOverlay')?.classList.add('show');}
 }
}
if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',boot,{once:true});}else{boot();}
})();