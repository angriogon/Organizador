'use strict';

/* localStorage puede fallar (cuota llena, modo privado): nunca debe tumbar la app. */
function readLocal(key){try{return JSON.parse(localStorage.getItem(key)||'null');}catch(_){return null;}}
let storageWarned=false;
function writeLocal(key,value){
  const text=JSON.stringify(value);
  try{localStorage.setItem(key,text);return true;}catch(_){}
  try{localStorage.removeItem(LOCAL_BACKUPS_KEY);localStorage.setItem(key,text);return true;}
  catch(error){if(!storageWarned&&typeof els!=='undefined'){storageWarned=true;logClientError('storage',error);toast('No queda espacio en este navegador: exporta una copia desde Ajustes.',{duration:6000});}return false;}
}

const ICON = name => `<svg aria-hidden="true"><use href="#i-${name}"/></svg>`;

function loadLearning(){return normalizeLearning(readLocal(LEARNING_KEY));}
function saveLearning(){writeLocal(LEARNING_KEY,state.learning);}
function loadSecurity(){return {...DEFAULT_SECURITY,...(readLocal(SECURITY_KEY)||{})};}
function saveSecurity(){writeLocal(SECURITY_KEY,state.security);}
/* Copias automáticas en este dispositivo: una por día y otra antes de cambios delicados. */
function loadLocalBackups(){const list=readLocal(LOCAL_BACKUPS_KEY);return Array.isArray(list)?list.filter(b=>b&&Array.isArray(b.tasks)):[];}
function storeLocalBackup(reason,tasks=state.tasks,settings=state.settings){
  const cutoff=new Date(Date.now()-TRASH_RETENTION_DAYS*86400000).toISOString(),daily=reason==='Diaria';
  const kept=loadLocalBackups().filter(b=>b.at>cutoff&&!(daily&&b.reason==='Diaria'));
  try{localStorage.setItem(LOCAL_BACKUPS_KEY,JSON.stringify([{at:new Date().toISOString(),reason,tasks,settings},...kept].slice(0,4)));}
  catch(error){logClientError('local-backup',error);}
}
function maybePersistDailyBackup(){
  if(!state.tasks.length)return;
  const last=loadLocalBackups().find(b=>b.reason==='Diaria');
  if(!last||toISO(new Date(last.at))!==todayISO())storeLocalBackup('Diaria');
}
/* 6.x → 7: guarda una copia íntegra antes de tocar nada y fija la fecha de la migración. */
function migrateSchema(){
  const stampKey='opi_migrated_v7_at';
  if(!localStorage.getItem(stampKey)){
    const old=readLocal(STORAGE_KEY);
    writeLocal(stampKey,new Date().toISOString());
    if(Array.isArray(old)&&old.length&&old.some(needsAreaMigration))storeLocalBackup('Antes de la versión 7',old,readLocal(SETTINGS_KEY)||{});
    ['opi_auto_backup_v50'].forEach(key=>localStorage.removeItem(key));
    Object.keys(localStorage).filter(key=>key.startsWith('opi_prefirebase_backup_')).forEach(key=>localStorage.removeItem(key));
  }
  setMigrationStamp(readLocal(stampKey));
}
migrateSchema();
const INITIAL_SYNC_META = loadSyncMeta();

const state = {
  route: 'home',
  taskFilter: 'open',
  tasks: loadTasks(),
  settings: loadSettings(),
  ui: loadUI(),
  learning: loadLearning(),
  security: loadSecurity(),
  externalEvents: loadExternalEvents(),
  calendarCursor: startOfMonth(new Date()),
  calendarSelectedDate: todayISO(),
  googleAccessToken: null,
  quickMode: null,
  lowEnergyMode: false,
  nowTaskId: null,
  nowQueue: [],
  sequenceCandidateIds: [],
  pendingSnoozeReason: 'time',
  undo: null,
  undoStack: [],
  conflicts: [],
  simulation: null,
  planningSelection: new Set(),
  speech: null,
  installPrompt: null,
  pendingSpaceSuggestions: [],
  suppressClickUntil: 0,
  blockClickThroughUntil: 0,
  fabLongPressed: false,
  sync: {
    firebase: null, app: null, auth: null, db: null, user: null, status: 'off', detail: '',
    deviceId: INITIAL_SYNC_META.deviceId, initialized: false, connecting: false, legacySyncAt: '', conflictKey: '',
    base: { userId: '', tasks: {}, meta: '' }, inFlight: new Map(),
    syncTimer: null, retryTimer: null, retryCount: 0, unsubTasks: null, unsubMeta: null
  },
  overlay: { active: null, phase: 'closed', opener: null, scrollY: 0 },
  actionLocks: new Map(),
  toastQueue: [],
  toastActive: null,
  searchTimer: null,
  derivedCache: new Map(),
  renderEpoch: 0
};

const ids = [
  'currentDate','pageTitle','capacityRing','homeView','tasksView','calendarView','planningView','planningInsight','planningWeekBoard','planningWeekLabel','planningPrevWeekBtn','planningNextWeekBtn','planningThisWeekBtn','weekendPlanBtn','riskList','smartLists','outcomeList','premiumInsight','yearHeatmap','planningBalanceBtn','planningCleanBtn','newOutcomeBtn','homeCard','greeting','adaptiveLine','loadEmoji','loadPercent','loadStatus','capacityContext','dayProfileBtn','dayProfileLabel','loadBar','focusHeadingText','focusProgress','topThreeList','startNextBtn','lowEnergyBtn','tightDayBtn','smartRecommendation','miniAgendaText','miniAgendaOpen','gapChips','gestureHint','smartResults','smartResultsTitle','contextGroupSummary','smartTaskList','sequenceStartBtn','categoryTaskList','categoryEmpty','flowBoard','flowAreaChips','taskFilterGroup','waitingView','waitingAreaChips','waitingList','waitingNavCount','flowStrip','followUpBlock','calendarLegend','areaEditor','appShell','calendarMonthTitle','calendarGrid','calendarWeekStrip','weekCapacityStrip','dayAgendaTitle','dayAgendaLoad','dayAgendaList','contextIsland','fab','fabMenu','taskSheet','taskForm','taskSheetKicker','taskSheetTitle','taskEditId','taskTitle','taskArea','taskDuration','taskScheduledDate','taskScheduledTime','taskDeadline','taskRecurrence','taskPriority','taskEnergy','taskTodayPriority','taskNonNegotiable','taskProject','taskOutcome','taskDependsOn','taskContext','taskAdvancedToggle','taskAdvancedFields','taskDateCycle','taskPriorityCycle','taskVoiceBtn','quickVoiceBtn','taskHistoryBtn','taskCapacityPreview','quickSheet','quickForm','quickTaskInput','reminderSheet','reminderForm','reminderTitle','reminderDate','reminderTime','reminderArea','actionSheet','actionSheetContent','settingsSheet','settingsForm','settingsName','settingsCapacity','settingsHaptics','settingsWorkStart','settingsWorkEnd','settingsSensitiveGuard','notificationsBtn','notificationsStatus','localBackupsBtn','settingsTheme','settingsDefaultProfile','settingsPrivacyMode','settingsIntelligentMode','settingsBuffer','settingsMaxHigh','settingsWorkFreeWeekend','settingsAppearance','openTrashBtn','exportCsvBtn','autoBackupBtn','syncIssueBadge','keyboardLockBtn','syncStateDot','syncAccountStatus','syncDeviceStatus','syncAuthPanel','syncEmail','syncPassword','syncSignInBtn','syncCreateBtn','syncResetBtn','syncSignedPanel','syncNowBtn','syncSignOutBtn','googleSyncStatus','icsFileInput','installAppBtn','installAppStatus','localLockBtn','localLockStatus','biometricSetupBtn','biometricStatus','localBiometricBtn','exportBackupBtn','importBackupBtn','backupFileInput','resetAppBtn','nowMode','nowTaskTitle','nowTaskMeta','nowCompleteBtn','nowPauseBtn','nowSnoozeBtn','nowNextBtn','nowMoreBtn','privacyCurtain','localLockScreen','localLockPin','localUnlockBtn','localLockError','undoBar','undoText','undoBtn','toast'
];
const els = Object.fromEntries(ids.map(id => [id, document.getElementById(id)]));

function loadSettings(){return normalizeSettings(readLocal(SETTINGS_KEY));}
function loadUI(){
  const raw=readLocal(UI_KEY)||{};
  return {...deepClone(DEFAULT_UI),...raw,focus:{date:raw.focus?.date||'',ids:Array.isArray(raw.focus?.ids)?raw.focus.ids:[]},reminderNotified:raw.reminderNotified||{},weekendPlanning:{...DEFAULT_UI.weekendPlanning,...(raw.weekendPlanning||{})}};
}
function loadExternalEvents(){return normalizeEvents(readLocal(EXTERNAL_EVENTS_KEY));}
function loadTasks(){
  const current=readLocal(STORAGE_KEY);
  if(Array.isArray(current))return current.filter(Boolean).map(t=>normalizeTask(t));
  const legacy=readLocal(LEGACY_STORAGE_KEY);
  if(!Array.isArray(legacy))return [];
  return legacy.filter(Boolean).map(t=>normalizeTask({...t,scheduledDate:t.dueDate||'',deadline:t.dueDate||'',duration:({1:15,2:30,3:60})[Number(t.effort)]||30}));
}
function saveAll({ skipSync = false } = {}) {
  state.renderEpoch+=1;state.derivedCache.clear();
  writeLocal(STORAGE_KEY,state.tasks);
  writeLocal(SETTINGS_KEY,state.settings);
  writeLocal(EXTERNAL_EVENTS_KEY,state.externalEvents);
  saveUI();saveLearning();saveSecurity();
  writeLocal(DATA_SCHEMA_KEY,DATA_SCHEMA_VERSION);
  maybePersistDailyBackup();
  if(!skipSync)scheduleCloudPush();
}
function clearLocalData(){
  for(const store of [localStorage,sessionStorage])Object.keys(store).filter(key=>key.startsWith('opi_')).forEach(key=>store.removeItem(key));
}
function saveUI(){writeLocal(UI_KEY,state.ui);}
function findTask(id){return state.tasks.find(t=>t.id===id);}
function clearActiveNow(id){if(state.ui.activeNowTaskId===id)state.ui.activeNowTaskId='';}

function isOverdueDeadline(task) { return Boolean(task.deadline && task.deadline < todayISO()); }
function activeTasks() { return state.tasks.filter(t => !t.completedAt && !t.archivedAt && !t.deletedAt); }
/* Lo que está en espera depende de otra persona: no consume capacidad ni se propone como siguiente acción. */
function actionableTasks() { return activeTasks().filter(t => t.status !== 'waiting'); }
function tasksOn(date) { return actionableTasks().filter(t => t.scheduledDate === date); }
function completedToday() { return state.tasks.filter(t => t.completedAt && toISO(new Date(t.completedAt)) === todayISO()); }
function isWeekendNow(){ const day=new Date().getDay(); return day===0||day===6; }
function nextWeekMonday(){ const day=new Date().getDay(),delta=day===0?1:8-day; return addDays(todayISO(),delta); }
function nextWeekDates(){ const monday=nextWeekMonday(); return Array.from({length:7},(_,i)=>addDays(monday,i)); }
function skipsWeekends(){return state.settings.workFreeWeekend;}
function nextWorkingDay(from=todayISO()){return skipsWeekends()?addWorkdays(from,1):addDays(from,1);}
function dayShiftLabel(date){return date===addDays(todayISO(),1)?'Mañana':weekdayName(date);}

function getBusyMinutes(date) {
  const intervals=[]; let fallback=0;
  state.externalEvents.filter(e=>e.date===date&&Number(e.duration||0)>0).forEach(e=>{
    const start=externalStartMinutes(e),duration=Number(e.duration||0);
    if(start===null) fallback+=duration; else intervals.push([Math.max(0,start),Math.min(1440,start+duration)]);
  });
  intervals.sort((a,b)=>a[0]-b[0]); const merged=[];
  for(const interval of intervals){const last=merged.at(-1);if(!last||interval[0]>last[1])merged.push([...interval]);else last[1]=Math.max(last[1],interval[1]);}
  return fallback+merged.reduce((sum,[a,b])=>sum+Math.max(0,b-a),0);
}
function profileMultiplier(date){
  const profile=(state.ui.dayProfileDate===date?state.ui.dayProfile:state.settings.defaultProfile)||'normal';
  return {normal:1,intense:1.15,light:.78,rest:.52}[profile]||1;
}
/* =========================================================
   Adaptive Day Engine · Core
   One deterministic interpretation of a day for Home, Ahora and Planning.
   ========================================================= */
function adeMedian(values){
  const xs=values.map(Number).filter(Number.isFinite).sort((a,b)=>a-b);if(!xs.length)return null;
  const m=Math.floor(xs.length/2);return xs.length%2?xs[m]:(xs[m-1]+xs[m])/2;
}
function adeConfidence(sampleCount){return sampleCount>=10?'high':sampleCount>=4?'medium':'low';}
function getDaySignals(date=todayISO()){
  const saved=(state.ui.daySignals||{})[date]||{};
  return {lowEnergy:Boolean(saved.lowEnergy||state.ui.lowEnergyDate===date),tight:Boolean(saved.tight||state.ui.tightDayDate===date),closed:Boolean(saved.closed||state.ui.dayClosedDate===date),absence:Boolean(saved.absence)};
}
function setDaySignal(date,key,value=true){
  state.ui.daySignals=state.ui.daySignals||{};const row={...(state.ui.daySignals[date]||{})};row[key]=Boolean(value);row.updatedAt=new Date().toISOString();state.ui.daySignals[date]=row;
  const keys=Object.keys(state.ui.daySignals).sort();while(keys.length>45){delete state.ui.daySignals[keys.shift()];}
  saveUI();
}
function isAnomalousDay(date=todayISO()){const s=getDaySignals(date);return s.lowEnergy||s.tight||s.absence;}
function getHistoricalCapacityFactor(){
  const rows=(state.learning.weeklySnapshots||[]).filter(x=>x.kind==='day-outcome'&&!x.anomalous&&Number(x.plannedMinutes)>0&&Number(x.completedMinutes)>=0).slice(-21);
  if(rows.length<4)return 1;const ratios=rows.map(x=>Math.max(.45,Math.min(1.15,Number(x.completedMinutes)/Number(x.plannedMinutes))));
  return Math.max(.78,Math.min(1.05,adeMedian(ratios)??1));
}
function recordAdaptationEvent(type,meta={}){state.learning.adaptationEvents=[...(state.learning.adaptationEvents||[]),{type,date:todayISO(),at:new Date().toISOString(),...meta}].slice(-120);saveLearning();}
function recordDayOutcomeSnapshot(date=todayISO()){
  const pending=tasksOn(date),done=state.tasks.filter(t=>t.completedAt&&toISO(new Date(t.completedAt))===date&&!t.deletedAt);
  const completedMinutes=done.reduce((s,t)=>s+Number(t.actualDuration||predictedDuration(t)||0),0),plannedMinutes=completedMinutes+pending.reduce((s,t)=>s+predictedDuration(t),0);
  const row={kind:'day-outcome',date,plannedMinutes,completedMinutes,anomalous:isAnomalousDay(date),signals:getDaySignals(date)};
  const list=(state.learning.weeklySnapshots||[]).filter(x=>!(x.kind==='day-outcome'&&x.date===date));list.push(row);state.learning.weeklySnapshots=list.slice(-42);saveLearning();
}
function getDayCapacity(date) {
  let base=Math.max(60, Number(state.settings.dailyCapacity||450)-getBusyMinutes(date));
  base*=profileMultiplier(date);
  if(state.settings.intelligentMode)base*=getHistoricalCapacityFactor();
  if(getDaySignals(date).lowEnergy)base*=.82;
  if(state.ui.tightDayDate===date||getDaySignals(date).tight)base*=.65;
  const buffer=Math.max(0,Math.min(35,Number(state.settings.bufferPercent||0)))/100;
  if(state.settings.intelligentMode)base*=1-buffer;
  return Math.max(45,Math.round(base));
}
/* Con menos de 3 muestras del área se usa el histórico general (incluido el de 6.x). */
function durationSamplesFor(area){
  const all=(state.learning.durationSamples||[]).filter(s=>Number(s.actual)>0&&!s.anomalous),own=all.filter(s=>s.area===area);
  return (own.length>=3?own:all).slice(-24);
}
function getDurationRatio(area){
  const samples=durationSamplesFor(area).filter(s=>Number(s.estimated)>0);
  if(samples.length<3)return 1;
  return Math.max(.75,Math.min(1.75,adeMedian(samples.map(s=>Math.max(.5,Math.min(2.2,s.actual/s.estimated))))??1));
}
function getDurationPrediction(task){
  const declared=task?.duration;
  const samples=durationSamplesFor(task?.area);
  if(declared!==null&&declared!==''&&declared!==undefined&&Number.isFinite(Number(declared))){
    const relevant=samples.filter(x=>Number(x.estimated)>0);
    return {minutes:Math.max(5,Math.round(Number(declared)*getDurationRatio(task.area))),confidence:adeConfidence(relevant.length),samples:relevant.length,source:relevant.length>=3?'learned-ratio':'declared'};
  }
  const actuals=samples.map(x=>Number(x.actual)).filter(x=>x>0&&x<=720);
  const robust=adeMedian(actuals);
  return {minutes:Math.max(5,Math.round(robust??30)),confidence:adeConfidence(actuals.length),samples:actuals.length,source:actuals.length>=3?'category-history':'fallback'};
}
function predictedDuration(task){return getDurationPrediction(task).minutes;}
function effectiveTaskLoadMinutes(task){
  const energy={low:.82,normal:1,high:1.24}[task.energy]||1;
  const priority={low:.92,medium:1,high:1.12}[task.priority]||1;
  const protectedToday=(task.nonNegotiableDate===todayISO()||task.todayPriorityUntil===todayISO())?1.04:1;
  return Math.round(predictedDuration(task)*energy*priority*protectedToday);
}
function getDynamicCapacity(date){
  const nominal=getDayCapacity(date);if(date!==todayISO())return {nominal,remaining:nominal,elapsedRatio:0};
  const now=new Date(),minute=now.getHours()*60+now.getMinutes(),start=parseTimeMinutes(state.settings.workStart),end=parseTimeMinutes(state.settings.workEnd);
  const elapsed=Math.max(0,Math.min(1,(minute-start)/(end-start)));
  const completed=state.tasks.filter(t=>!t.deletedAt&&t.completedAt&&toISO(new Date(t.completedAt))===date).reduce((s,t)=>s+Number(t.actualDuration||predictedDuration(t)||0),0);
  const timeRemaining=Math.max(0,end-minute);
  const remaining=Math.max(30,Math.min(nominal-completed,timeRemaining));
  return {nominal,remaining:Math.max(0,Math.round(remaining)),elapsedRatio:elapsed};
}
function getDayLoad(date, extraMinutes=0, excludeTaskId=null) {
  const dayTasks=tasksOn(date).filter(t=>t.id!==excludeTaskId);
  const executed=state.tasks.filter(t=>t.id!==excludeTaskId&&!t.deletedAt&&t.completedAt&&toISO(new Date(t.completedAt))===date);
  const executedMinutes=executed.reduce((sum,t)=>sum+Number(t.actualDuration||predictedDuration(t)||0),0);
  const planned=dayTasks.reduce((sum,t)=>sum+Number(t.duration||0),0)+executedMinutes+extraMinutes;
  const mental=dayTasks.reduce((sum,t)=>sum+effectiveTaskLoadMinutes(t),0)+executedMinutes+extraMinutes;
  const capacity=getDayCapacity(date);
  return { planned, mental, capacity, percent: Math.round((mental/Math.max(1,capacity))*100), busy:getBusyMinutes(date), executedMinutes };
}
function loadStatus(percent) {
  if (percent <= 35) return {label:'Día ligero',short:'Ligero',emoji:'😌',level:'light'};
  if (percent <= 70) return {label:'Equilibrado',short:'Equilibrado',emoji:'🙂',level:'balanced'};
  if (percent <= 100) return {label:'Cargado',short:'Cargado',emoji:'😅',level:'busy'};
  return {label:'Sobrecargado',short:'Sobrecargado',emoji:'🫠',level:'over'};
}
function isTaskBlocked(task){
  if(!task?.dependsOnId)return false;const dep=state.tasks.find(t=>t.id===task.dependsOnId);
  return Boolean(dep && !dep.completedAt && !dep.deletedAt && !dep.archivedAt);
}
function getTemporalPriority(task,atDate=todayISO()){
  let score={high:42,medium:22,low:7}[task.priority]||0;const today=atDate,hour=new Date().getHours();
  const parts={declared:score,deadline:0,schedule:0,age:0,postponement:0,dependency:0,context:0};
  if(isTaskBlocked(task)){parts.dependency=-250;score-=250;}
  if(task.todayPriorityUntil===today)score+=55;if(task.nonNegotiableDate===today)score+=70;if(task.inbox)score-=18;if(task.kind==='reminder')score+=8;
  if(task.deadline){const days=Math.round((parseISODate(task.deadline)-parseISODate(today))/86400000);if(days<0)parts.deadline=120+Math.min(30,Math.abs(days)*5);else if(days===0)parts.deadline=75;else if(days===1)parts.deadline=42;else if(days<=7)parts.deadline=Math.max(8,30-days*3);score+=parts.deadline;}
  if(task.scheduledDate){const days=Math.round((parseISODate(task.scheduledDate)-parseISODate(today))/86400000);if(days<0)parts.schedule=48;else if(days===0)parts.schedule=58;else if(days===1)parts.schedule=19;score+=parts.schedule;}
  if(task.scheduledDate===today&&task.scheduledTime){const now=hour*60+new Date().getMinutes(),diff=parseTimeMinutes(task.scheduledTime)-now;if(diff>=-30&&diff<=120)score+=24;}
  parts.postponement=Math.min(40,Number(task.snoozeCount||0)*8);score+=parts.postponement;
  const created=(task.createdAt||'').slice(0,10);if(created){const age=Math.max(0,Math.round((parseISODate(today)-parseISODate(created))/86400000));parts.age=Math.min(18,Math.floor(age/7)*2);score+=parts.age;}
  if(predictedDuration(task)<=30)score+=6;if(task.recurrence!=='none')score+=2;
  const success=(state.learning.completionHours||{})[task.area||'work'];if(Array.isArray(success)&&success.length>=3){const avg=success.slice(-12).reduce((a,b)=>a+b,0)/Math.min(12,success.length);if(Math.abs(hour-avg)<=2){parts.context+=8;score+=8;}}
  if(state.lowEnergyMode||getDaySignals(today).lowEnergy){if(task.energy==='low')score+=24;else if(task.energy==='high')score-=22;}
  if(task.lastDecisionReason==='energy'&&hour>=19)score-=10;const preferred=contextFromTask(task);if(preferred==='focus'&&hour>=8&&hour<=12)score+=5;
  return {score,parts};
}
function taskScore(task){return getTemporalPriority(task).score;}
function getTaskRiskBreakdown(task,date=todayISO()){
  if(!task||task.completedAt||task.deletedAt||task.archivedAt)return {deadlineRisk:0,capacityRisk:0,postponementRisk:0,dependencyRisk:0,score:0,level:'none'};
  let deadlineRisk=0,capacityRisk=0;const dur=predictedDuration(task);
  if(task.deadline){const days=Math.round((parseISODate(task.deadline)-parseISODate(date))/86400000);deadlineRisk=days<0?100:days===0?75:days===1?48:days<=3?28:0;const horizon=Math.max(1,Math.min(7,days+1));const capacity=Array.from({length:horizon},(_,i)=>Math.max(0,getDayCapacity(addDays(date,i))-getDayLoad(addDays(date,i)).mental)).reduce((a,b)=>a+b,0);if(capacity<dur)capacityRisk=38;}
  const postponementRisk=Math.min(35,Number(task.snoozeCount||0)*7),dependencyRisk=isTaskBlocked(task)?38:0,energyRisk=task.energy==='high'?6:0;
  const score=deadlineRisk+capacityRisk+postponementRisk+dependencyRisk+energyRisk,level=score>=80?'high':score>=45?'medium':'low';
  return {deadlineRisk,capacityRisk,postponementRisk,dependencyRisk,energyRisk,score,level};
}
function getDayState(date=todayISO()){
  const tasks=tasksOn(date).filter(t=>!t.deletedAt&&!t.archivedAt),remaining=tasks.filter(t=>!t.completedAt),completed=state.tasks.filter(t=>!t.deletedAt&&t.completedAt&&toISO(new Date(t.completedAt))===date),blocked=remaining.filter(isTaskBlocked),overdue=remaining.filter(isOverdueDeadline);
  const load=getDayLoad(date),dynamic=getDynamicCapacity(date),remainingLoad=remaining.reduce((s,t)=>s+effectiveTaskLoadMinutes(t),0),remainingPercent=Math.round(remainingLoad/Math.max(1,dynamic.remaining)*100);
  const risks=remaining.map(t=>getTaskRiskBreakdown(t,date));const overallRisk=risks.length?Math.max(...risks.map(r=>r.score)):0;
  const candidates=remaining.filter(t=>!t.inbox&&!isTaskBlocked(t)).slice().sort((a,b)=>getTemporalPriority(b,date).score-getTemporalPriority(a,date).score||String(a.id).localeCompare(String(b.id)));
  const status=remaining.length===0?'finished':remainingPercent>115?'disrupted':remainingPercent>100?'overloaded':remainingPercent>82?'tight':remainingPercent<40?'underloaded':'balanced';
  const sampleCount=(state.learning.durationSamples||[]).length;
  return {date,status,capacity:dynamic,plannedMinutes:load.planned,predictedMinutes:load.mental,remainingMinutes:remainingLoad,completedMinutes:completed.reduce((s,t)=>s+Number(t.actualDuration||predictedDuration(t)),0),capacityRatio:remainingPercent,mentalLoad:load.mental,remainingTasks:remaining,completedTasks:completed,blockedTasks:blocked,overdueTasks:overdue,nextTask:candidates[0]||null,topThree:candidates.slice(0,3),risk:{score:overallRisk,level:overallRisk>=80?'high':overallRisk>=45?'medium':'low'},confidence:adeConfidence(sampleCount)};
}
function getTopCandidates() { return actionableTasks().filter(t=>!t.inbox).slice().sort((a,b)=>taskScore(b)-taskScore(a)||(a.deadline||'9999').localeCompare(b.deadline||'9999')); }
function ensureDailyFocus() {
  const today = todayISO();
  if (state.ui.focus.date !== today) state.ui.focus = { date: today, ids: getTopCandidates().slice(0,3).map(t=>t.id) };
  state.ui.focus.ids = state.ui.focus.ids.filter(id => state.tasks.some(t=>t.id===id && !t.archivedAt && !t.deletedAt && t.status!=='waiting'));
  const currentSet = new Set(state.ui.focus.ids);
  for (const task of getTopCandidates()) {
    if (state.ui.focus.ids.length >= 3) break;
    if (!currentSet.has(task.id)) { state.ui.focus.ids.push(task.id); currentSet.add(task.id); }
  }
  saveUI();
}
function getFocusTasks() { ensureDailyFocus(); return state.ui.focus.ids.map(id=>state.tasks.find(t=>t.id===id)).filter(Boolean); }
function considerTaskForFocus(task) {
  if(!task||task.archivedAt||task.deletedAt||task.completedAt||task.inbox||task.status==='waiting'||isTaskBlocked(task))return;
  ensureDailyFocus();
  if(state.ui.focus.ids.includes(task.id))return;
  const focus=getFocusTasks();
  if(focus.length<3){state.ui.focus.ids.push(task.id);saveUI();return;}
  const replaceable=focus.filter(t=>!t.completedAt).sort((a,b)=>taskScore(a)-taskScore(b));
  const lowest=replaceable[0];
  if(lowest&&taskScore(task)>taskScore(lowest)+10){state.ui.focus.ids=state.ui.focus.ids.map(id=>id===lowest.id?task.id:id);saveUI();}
}
function focusDoneCount() { return getFocusTasks().filter(t=>t.completedAt).length; }
function getImportantTasks() { return activeTasks().filter(t=>isOverdueDeadline(t)||t.deadline===todayISO()).sort((a,b)=>taskScore(b)-taskScore(a)); }

function findNextGap(task,startDate=addDays(todayISO(),1)) {
  for(let i=0;i<28;i++){
    const date=addDays(startDate,i);if(skipsWeekends()&&isWeekendDate(date))continue;
    const load=getDayLoad(date,effectiveTaskLoadMinutes(task),task.id),next=getDayLoad(addDays(date,1));
    if(load.percent<=82 && next.percent<=108)return date;
  }
  return addDays(startDate,28);
}
function movableScore(task,date=todayISO()) {
  let score=0;
  if(task.nonNegotiableDate===date)return 9999;
  if(task.todayPriorityUntil===date)score+=95;
  if (task.priority==='high') score+=60; else if(task.priority==='medium') score+=25;
  if (task.deadline===date || (task.deadline && task.deadline<date)) score+=100;
  if (task.deadline===addDays(date,1)) score+=45;
  score+=task.snoozeCount*7;
  return score;
}
function getMoveSuggestions(date=todayISO(),targetPercent=85) {
  const current=getDayLoad(date); if(current.percent<=100) return [];
  const candidates=tasksOn(date).filter(t=>t.nonNegotiableDate!==date && !(t.deadline && t.deadline<=date)).slice().sort((a,b)=>movableScore(a,date)-movableScore(b,date));
  const selected=[]; let remaining=current.mental;
  for(const task of candidates){
    if(Math.round((remaining/current.capacity)*100)<=targetPercent) break;
    selected.push({task,targetDate:findNextGap(task,addDays(date,1))}); remaining-=effectiveTaskLoadMinutes(task);
  }
  return selected;
}

function externalStartMinutes(event) {
  const raw = typeof event.start === 'object' ? event.start?.dateTime : event.start;
  if (!raw || (typeof event.start === 'object' && event.start?.date)) return null;
  const d = new Date(raw); if (Number.isNaN(d.getTime())) return null;
  return d.getHours()*60+d.getMinutes();
}
function getBusyIntervals(date) {
  const intervals=[];
  state.externalEvents.filter(e=>e.date===date && Number(e.duration||0)>0).forEach(e=>{
    const start=externalStartMinutes(e); if(start!==null) intervals.push([Math.max(0,start-10),start+Number(e.duration||0)+10]);
  });
  tasksOn(date).filter(t=>t.scheduledTime).forEach(t=>{ const start=parseTimeMinutes(t.scheduledTime); if(start!==null) intervals.push([Math.max(0,start-5),start+predictedDuration(t)+5]); });
  return intervals.sort((a,b)=>a[0]-b[0]);
}
function getFreeGaps(date) {
  const workStart=parseTimeMinutes(state.settings.workStart), workEnd=parseTimeMinutes(state.settings.workEnd);
  let start=workStart;
  if(date===todayISO()) { const now=new Date(); start=Math.max(start,Math.ceil((now.getHours()*60+now.getMinutes())/5)*5); }
  if(start>=workEnd) return [];
  const intervals=getBusyIntervals(date).map(([a,b])=>[Math.max(a,start),Math.min(b,workEnd)]).filter(([a,b])=>b>a);
  const merged=[];
  for(const interval of intervals){ const last=merged.at(-1); if(!last||interval[0]>last[1]) merged.push([...interval]); else last[1]=Math.max(last[1],interval[1]); }
  const gaps=[]; let cursor=start;
  for(const [a,b] of merged){ if(a-cursor>=15) gaps.push({start:cursor,end:a,duration:a-cursor}); cursor=Math.max(cursor,b); }
  if(workEnd-cursor>=15) gaps.push({start:cursor,end:workEnd,duration:workEnd-cursor});
  return gaps;
}
function getUsableGaps(date) {
  const load=getDayLoad(date), remaining=Math.max(0,load.capacity-load.mental);
  if(remaining<15) return [];
  return getFreeGaps(date).map(g=>({...g,duration:Math.min(g.duration,remaining)})).filter(g=>g.duration>=15);
}
function getAgendaItems(date) {
  const tasks=state.tasks.filter(t=>!t.archivedAt && !t.deletedAt && t.scheduledDate===date && t.scheduledTime).map(t=>({id:t.id,type:'task',title:t.title,color:areaOf(t).color,time:t.scheduledTime,minutes:parseTimeMinutes(t.scheduledTime),completed:Boolean(t.completedAt),kind:t.kind}));
  const events=state.externalEvents.filter(e=>e.date===date).map(e=>{ const m=externalStartMinutes(e); return {id:e.id,type:'external',title:e.title,color:'external',time:m===null?'Todo el día':minutesToTime(m),minutes:m===null?9999:m,completed:false}; });
  return [...tasks,...events].sort((a,b)=>a.minutes-b.minutes||a.title.localeCompare(b.title));
}
function getMiniAgendaText() {
  const items=getAgendaItems(todayISO());
  const now=new Date().getHours()*60+new Date().getMinutes();
  const upcoming=items.filter(i=>i.minutes===9999 || i.minutes>=now-10).slice(0,2);
  if(!upcoming.length) return state.externalEvents.length || items.length ? 'Agenda despejada' : 'Sin eventos conectados';
  return upcoming.map(i=>`${i.time} ${i.title}`).join(' · ');
}
function getCurrentContext(){
  const active=state.ui.activeNowTaskId&&state.tasks.find(t=>t.id===state.ui.activeNowTaskId&&!t.completedAt);
  return active?contextFromTask(active):'';
}
function adeTaskDecisionScore(task,{available=60,currentContext=''}={}){
  let score=getTemporalPriority(task).score,dur=predictedDuration(task),reasons=[];
  if(task.deadline&&task.deadline<=todayISO()){score+=24;reasons.push(task.deadline<todayISO()?'está vencida':'vence hoy');}
  if(task.nonNegotiableDate===todayISO()){score+=28;reasons.push('no se debe mover hoy');}
  if(task.todayPriorityUntil===todayISO()){score+=20;reasons.push('está marcada como importante hoy');}
  if(currentContext&&contextFromTask(task)===currentContext){score+=12;reasons.push('mantiene el contexto actual');}
  if(dur<=available){score+=18;reasons.push('cabe en el hueco disponible');}
  else { const overflow=dur-available; score-=Math.min(32,overflow*.35); if(dur>=60&&overflow<=30){score+=16;reasons.push('protege una tarea de trabajo profundo');} }
  if(dur>=60&&getUsableGaps(todayISO()).some(g=>g.duration>=dur)){score+=15;reasons.push('hay un bloque continuo suficiente');}
  if(isTaskBlocked(task)){score-=300;reasons=['está bloqueada'];}
  return {task,score,duration:dur,reasons:[...new Set(reasons)].slice(0,3)};
}
function getADEDecision(){
  const day=getDayState(todayISO()),gaps=getUsableGaps(todayISO()),gap=gaps[0],available=gap?.duration||Math.max(15,day.capacity.remaining-day.remainingMinutes),currentContext=getCurrentContext();
  const pool=day.remainingTasks.filter(t=>!t.inbox&&!isTaskBlocked(t));
  const ranked=pool.map(t=>adeTaskDecisionScore(t,{available,currentContext})).sort((a,b)=>b.score-a.score||String(a.task.id).localeCompare(String(b.task.id)));
  const next=ranked[0]||null,moves=day.capacityRatio>100?getMoveSuggestions(todayISO(),85):[];
  let intervention=null;
  if(day.capacityRatio>100&&moves.length){const moved=moves.reduce((sum,x)=>sum+effectiveTaskLoadMinutes(x.task),0),after=Math.max(0,Math.round(((day.remainingMinutes-moved)/Math.max(1,day.capacity.remaining))*100));intervention={type:'space',severity:'danger',moves,after,reasons:[`el plan ocupa ${day.capacityRatio}% de la capacidad restante`,`basta con mover ${moves.length} ${moves.length===1?'tarea':'tareas'}`]};}
  else if(next) intervention={type:'next',severity:'calm',task:next.task,reasons:next.reasons};
  return {day,gaps,available,next,intervention,ranked};
}
function getNextBestAction() { return getADEDecision().next?.task||null; }
function getRecoverySummary(){
  const overdue=actionableTasks().filter(t=>t.scheduledDate&&t.scheduledDate<todayISO());
  const important=overdue.filter(t=>t.priority==='high'||t.deadline&&t.deadline<=addDays(todayISO(),2)).sort((a,b)=>taskScore(b)-taskScore(a)).slice(0,3);
  const importantIds=new Set(important.map(t=>t.id));
  const stale=overdue.filter(t=>!importantIds.has(t.id)&&(t.snoozeCount>=4||dayDistance(t.createdAt?.slice(0,10))<=-30));
  const movable=overdue.filter(t=>!importantIds.has(t.id)&&!stale.includes(t));
  return {important,movable,stale};
}
function getStaleTasks(){return actionableTasks().filter(t=>{const age=Math.max(0,-dayDistance((t.createdAt||'').slice(0,10)));return (age>=14&&t.snoozeCount>=3)||age>=35;}).sort((a,b)=>b.snoozeCount-a.snoozeCount);}
function getRecommendation() {
  const decision=getADEDecision(),today=decision.day;
  if(decision.intervention?.type==='space'){const i=decision.intervention;return {type:'space',className:'danger',text:`El plan ya no cabe · mover ${i.moves.length} → ${i.after}%`,action:'Ajustar',reason:i.reasons.join(' · ')};}
  if(state.ui.recoveryPendingDays>=3){const r=getRecoverySummary();if(r.important.length||r.movable.length||r.stale.length)return {type:'recovery',className:'warning',text:`Volver sin agobios · ${r.important.length} importantes`,action:'Ordenar',reason:'Prioriza lo importante antes de recuperar el resto.'};}
  const important=getImportantTasks(),overdue=important.filter(isOverdueDeadline);if(overdue.length)return {type:'overdue',className:'warning',text:`⏰ ${overdue.length} ${overdue.length===1?'tarea vencida':'tareas vencidas'}`,action:'Revisar',reason:'Las fechas vencidas tienen prioridad sobre sugerencias menores.'};
  const inbox=activeTasks().filter(t=>t.inbox);if(inbox.length>=3)return {type:'inbox',className:'',text:`${inbox.length} cosas por colocar`,action:'Ordenar',reason:'Reducir la entrada evita que queden tareas sin contexto.'};
  if(state.ui.activeNowTaskId&&state.tasks.some(t=>t.id===state.ui.activeNowTaskId&&!t.completedAt&&!t.archivedAt))return {type:'continue',className:'',text:`Continuar · ${state.tasks.find(t=>t.id===state.ui.activeNowTaskId)?.title||'tarea'}`,action:'Abrir',reason:'Continuar evita un cambio de contexto innecesario.'};
  const stale=getStaleTasks();if(stale.length)return {type:'stale',className:'',text:'Hay tareas antiguas por revisar',action:`Revisar ${Math.min(stale.length,4)}`,reason:'Conviene decidir si siguen teniendo sentido, no hacerlas por antigüedad.'};
  const tomorrow=getDayLoad(nextWorkingDay());if(tomorrow.percent>110)return {type:'tomorrow',className:'warning',text:`${dayShiftLabel(nextWorkingDay())} viene al ${tomorrow.percent}%`,action:'Revisar',reason:'Una corrección pequeña hoy evita sobrecarga mañana.'};
  return null;
}


/* --------------------------------------------------------------------------
   v5.0 · capa premium local-first
   Inteligencia heurística local, Planning Studio, riesgo, papelera, voz y
   aprendizaje personal. Nada de esto bloquea las acciones básicas ni requiere IA.
---------------------------------------------------------------------------- */
function appendTaskHistory(task,type,before=null){
  if(!task)return;
  const entry={type,at:new Date().toISOString(),deviceId:state.sync?.deviceId||''};
  if(before){
    entry.before={
      title:before.title||'',
      scheduledDate:before.scheduledDate||'',
      priority:before.priority||'medium',
      area:before.area||''
    };
  }
  task.history=[...(task.history||[]),entry].slice(-20);
}
function findFlexibleRecurrenceDate(task,base){
  const start=addDays(base,1);let best=start,bestLoad=Infinity;
  for(let i=0;i<7;i++){const date=addDays(start,i);if(skipsWeekends()&&isWeekendDate(date))continue;const l=getDayLoad(date,effectiveTaskLoadMinutes(task),task.id);if(l.percent<bestLoad){bestLoad=l.percent;best=date;}if(l.percent<=72)break;}
  return best;
}
function getTaskRisk(task){
  const r=getTaskRiskBreakdown(task);
  if(r.level==='none')return {level:'none',score:0,label:'Sin riesgo',parts:r};
  return {level:r.level,score:r.score,label:r.level==='high'?'En riesgo':r.level==='medium'?'Va justo':'Con margen',parts:r};
}
function getPersonalBufferInsight(){
  const samples=(state.learning.durationSamples||[]).slice(-30);if(samples.length<4)return null;
  const est=samples.reduce((a,b)=>a+Number(b.estimated||0),0),actual=samples.reduce((a,b)=>a+Number(b.actual||0),0);if(!est)return null;
  const diff=Math.round((actual/est-1)*100);return diff>8?`Tus tareas suelen necesitar ~${diff}% más tiempo del previsto.`:diff<-10?`Sueles terminar ~${Math.abs(diff)}% antes de lo previsto.`:'Tus estimaciones están bastante afinadas.';
}
function getContextSwitchScore(date=todayISO()){
  const list=tasksOn(date).filter(t=>!t.completedAt).sort((a,b)=>(a.scheduledTime||'99:99').localeCompare(b.scheduledTime||'99:99'));let changes=0,prev='';for(const t of list){const c=contextFromTask(t);if(prev&&c!==prev)changes++;prev=c;}return changes;
}
function getBurnoutSignal(){
  const loads=Array.from({length:5},(_,i)=>getDayLoad(addDays(todayISO(),i)).percent);const hard=loads.filter(x=>x>95).length;return hard>=4?{level:'high',text:'Demasiados días exigentes seguidos. Conviene quitar, no recolocar.'}:hard>=3?{level:'medium',text:'La semana va muy justa. Deja más margen.'}:null;
}
function hintTokens(title){return plainText(title).split(/\W+/).filter(x=>x.length>=4&&!/\d/.test(x));}
function learnAreaHint(task){
  if(!task.area)return;
  const hints=state.learning.categoryHints;
  for(const token of hintTokens(task.title).slice(0,5))hints[token]={...(hints[token]||{}),[task.area]:Number(hints[token]?.[task.area]||0)+1};
  const keys=Object.keys(hints);while(keys.length>400)delete hints[keys.shift()];
  saveLearning();
}
function suggestAreaForTitle(title){
  const scores={};
  for(const token of hintTokens(title))for(const [area,n] of Object.entries(state.learning.categoryHints[token]||{}))scores[area]=(scores[area]||0)+Number(n);
  const best=Object.entries(scores).filter(([id])=>findArea(state.settings.areas,id).id).sort((a,b)=>b[1]-a[1])[0];
  return best&&best[1]>=2?best[0]:'';
}
function applyAreaSuggestion(){
  if(els.taskEditId.value||els.taskArea.dataset.touched)return;
  const suggested=suggestAreaForTitle(els.taskTitle.value);if(suggested)els.taskArea.value=suggested;
}
function getPlanningWeekStartFrom(base){const d=parseISODate(base),offset=(d.getDay()+6)%7;return addDays(base,-offset);}
function getPlanningWeekStart(){return getPlanningWeekStartFrom(state.ui.planningWeekStart||todayISO());}

function getWeekDates(start=getPlanningWeekStart()){return Array.from({length:7},(_,i)=>addDays(start,i));}
function getPlanningDayTasks(date){
  if(date<todayISO())return state.tasks.filter(t=>!t.archivedAt&&!t.deletedAt&&((t.completedAt&&toISO(new Date(t.completedAt))===date)||(!t.completedAt&&t.scheduledDate===date)));
  return state.tasks.filter(t=>!t.archivedAt&&!t.deletedAt&&!t.completedAt&&t.scheduledDate===date);
}
function getPlanningDayLoad(date){
  if(date>=todayISO())return getDayLoad(date);
  const tasks=getPlanningDayTasks(date),planned=tasks.reduce((sum,t)=>sum+(t.completedAt?(t.actualDuration??predictedDuration(t)):predictedDuration(t)),0);
  const capacity=getDayCapacity(date);
  return {planned,mental:planned,capacity,percent:Math.round((planned/Math.max(1,capacity))*100)};
}
function shiftPlanningWeek(delta){state.ui.planningWeekStart=addDays(getPlanningWeekStart(),delta*7);saveUI();renderPlanning();}
function resetPlanningWeek(){state.ui.planningWeekStart='';saveUI();renderPlanning();}
function getWeekBalancePlan(){
  const dates=getWeekDates(),moves=[];const virtual=new Map(dates.map(d=>[d,getDayLoad(d).mental]));const caps=new Map(dates.map(d=>[d,getDayCapacity(d)]));
  for(const date of dates){let pct=Math.round((virtual.get(date)/caps.get(date))*100);if(pct<=90)continue;const candidates=tasksOn(date).filter(t=>!t.nonNegotiableDate&&!t.completedAt&&!isTaskBlocked(t)&&!(t.deadline&&t.deadline<=date)).sort((a,b)=>movableScore(a,date)-movableScore(b,date));for(const task of candidates){if(pct<=85)break;let target=null,best=999;for(const d of dates){if(d<=date)continue;if(task.deadline&&d>task.deadline)continue;if(skipsWeekends()&&isWeekendDate(d))continue;const n=virtual.get(d)+effectiveTaskLoadMinutes(task),p=Math.round(n/caps.get(d)*100);if(p<best&&p<=88){best=p;target=d;}}if(target){virtual.set(date,Math.max(0,virtual.get(date)-effectiveTaskLoadMinutes(task)));virtual.set(target,virtual.get(target)+effectiveTaskLoadMinutes(task));moves.push({id:task.id,from:date,to:target});pct=Math.round(virtual.get(date)/caps.get(date)*100);}}
  }
  return moves;
}
function applyWeekBalance(){const moves=getWeekBalancePlan();if(!moves.length){toast('La semana ya está razonablemente equilibrada.');return;}mutateWithUndo('Semana reequilibrada',()=>{for(const m of moves){const t=state.tasks.find(x=>x.id===m.id);if(t){appendTaskHistory(t,'rebalanced');t.scheduledDate=m.to;t.adaptationType='systemReplanned';t.lastDecisionReason='capacity';}}});renderPlanning();toast(`${moves.length} ${moves.length===1?'tarea movida':'tareas movidas'} con margen.`);}
function getSmartLists(){
  const all=activeTasks();return [
    {key:'short',label:'Cortas',count:all.filter(t=>predictedDuration(t)<=15).length,filter:t=>predictedDuration(t)<=15},
    {key:'deep',label:'Concentración',count:all.filter(t=>contextFromTask(t)==='focus').length,filter:t=>contextFromTask(t)==='focus'},
    {key:'risk',label:'En riesgo',count:all.filter(t=>getTaskRisk(t).level==='high').length,filter:t=>getTaskRisk(t).level==='high'},
    {key:'snoozed',label:'Aplazadas',count:all.filter(t=>t.snoozeCount>=3).length,filter:t=>t.snoozeCount>=3},
    {key:'blocked',label:'Bloqueadas',count:all.filter(isTaskBlocked).length,filter:isTaskBlocked},
    {key:'inbox',label:'Inbox',count:all.filter(t=>t.inbox).length,filter:t=>t.inbox}
  ];
}
function renderPlanning(){
  if(state.route!=='planning'||!els.planningView)return;const dates=getWeekDates(),plan=getWeekBalancePlan(),burnout=getBurnoutSignal(),weekStart=dates[0],weekEnd=dates[6],isCurrent=weekStart===getPlanningWeekStartFrom(todayISO());
  if(els.planningWeekLabel)els.planningWeekLabel.textContent=`${formatDate(weekStart,true)} — ${formatDate(weekEnd,true)}`;
  if(els.planningThisWeekBtn)els.planningThisWeekBtn.hidden=isCurrent;
  els.planningInsight.textContent=burnout?.text||(plan.length?`${plan.length} ${plan.length===1?'movimiento puede':'movimientos pueden'} equilibrar tu semana.`:(getPersonalBufferInsight()||'Tu semana tiene margen razonable.'));
  els.planningWeekBoard.innerHTML=dates.map(date=>{const l=getPlanningDayLoad(date),tasks=getPlanningDayTasks(date);return `<article class="plan-day ${l.percent>100?'over':''} ${date<todayISO()?'past':''}" data-plan-date="${date}"><header><span>${new Intl.DateTimeFormat('es-ES',{weekday:'short'}).format(parseISODate(date)).replace('.','')}</span><strong>${parseISODate(date).getDate()}</strong><em>${l.percent}%</em></header><div class="plan-load"><i style="width:${Math.min(100,l.percent)}%"></i></div><div class="plan-items">${tasks.slice(0,4).map(t=>`<button data-open-task="${t.id}" title="${escapeHTML(t.title)}"><span>${t.completedAt?'✓ ':''}${escapeHTML(t.title)}</span><small>${formatMinutes(t.actualDuration??predictedDuration(t))}</small></button>`).join('')}${tasks.length>4?`<small>+${tasks.length-4}</small>`:''}</div></article>`;}).join('');
  const risk=activeTasks().map(t=>({t,r:getTaskRisk(t)})).filter(x=>x.r.level==='high'||x.r.level==='medium').sort((a,b)=>b.r.score-a.r.score).slice(0,5);els.riskList.innerHTML=risk.length?risk.map(({t,r})=>`<button class="premium-row" data-open-task="${t.id}"><span><strong>${escapeHTML(t.title)}</strong><small>${r.label}${t.deadline?` · ${formatDate(t.deadline)}`:''}</small></span><em>${r.level==='high'?'!':'·'}</em></button>`).join(''):'<div class="premium-empty">Nada en riesgo ahora mismo.</div>';
  els.smartLists.innerHTML=getSmartLists().map(x=>`<button data-smart-list="${x.key}"><strong>${x.count}</strong><span>${x.label}</span></button>`).join('');
  const projects=new Map();for(const t of activeTasks().filter(t=>t.project||t.outcome)){const key=t.project||t.outcome,row=projects.get(key)||{name:key,total:0,done:0,minutes:0};row.total++;row.minutes+=predictedDuration(t);projects.set(key,row);}els.outcomeList.innerHTML=projects.size?[...projects.values()].slice(0,6).map(p=>`<div class="premium-row static"><span><strong>${escapeHTML(p.name)}</strong><small>${p.total} tareas · ${formatMinutes(p.minutes)}</small></span><em>${p.total}</em></div>`).join(''):'<div class="premium-empty">Añade un proyecto a una tarea cuando necesites agrupar un resultado.</div>';
  const switches=getContextSwitchScore();const insight=getPersonalBufferInsight()||`${switches} cambios de contexto previstos hoy.`;els.premiumInsight.innerHTML=`<strong>${escapeHTML(insight)}</strong><span>${burnout?.text?'Prioriza descanso y no añadas más carga.':'La app usa esto para ordenar, no para juzgar.'}</span>`;
  const heat=Array.from({length:28},(_,i)=>{const d=addDays(todayISO(),i-27),p=getDayLoad(d).percent;return `<i title="${d} · ${p}%" style="--heat:${Math.min(1,p/120)}"></i>`;}).join('');els.yearHeatmap.innerHTML=heat;
}
function openSmartList(key){const def=getSmartLists().find(x=>x.key===key);if(!def)return;const tasks=activeTasks().filter(def.filter).sort((a,b)=>taskScore(b)-taskScore(a));showActionSheet(`${sheetHeader('Smart list',def.label)}<div class="task-list">${tasks.map(renderTaskItem).join('')||'<div class="premium-empty">Nada aquí.</div>'}</div>`);}
function openTrash(){const items=state.tasks.filter(t=>t.deletedAt).sort((a,b)=>String(b.deletedAt).localeCompare(String(a.deletedAt)));showActionSheet(`${sheetHeader('Papelera',items.length?'Puedes recuperar lo que necesites':'Está vacía')}<div class="action-list">${items.slice(0,30).map(t=>actionOption({icon:'restore',title:t.title,sub:formatDate((t.deletedAt||'').slice(0,10),true),attrs:`data-trash-restore="${t.id}"` })).join('')||'<div class="premium-empty">No hay tareas eliminadas.</div>'}</div>${items.length?'<div class="sheet-actions"><button class="ghost-btn" data-close-action>Cerrar</button><button class="danger-btn" data-trash-empty>Vaciar papelera</button></div>':''}`);}
function restoreTrashTask(id){const t=state.tasks.find(x=>x.id===id);if(!t)return;mutateWithUndo('Tarea restaurada',()=>{t.deletedAt=null;t.restoredAt=new Date().toISOString();appendTaskHistory(t,'restored');});openTrash();}
function emptyTrash(){const before=deepClone(state.tasks);state.tasks=state.tasks.filter(t=>!t.deletedAt);saveAll();render();pushUndo('Papelera vaciada',before);closeActionSheet();}
function downloadText(filename,text,type='text/plain;charset=utf-8'){const blob=new Blob([text],{type}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;document.body.appendChild(a);a.click();const url=a.href;a.remove();setTimeout(()=>URL.revokeObjectURL(url),1200);}
/* Excel en español separa por «;» y necesita BOM para las tildes. Un valor que empiece por
   = + - @ se ejecutaría como fórmula al abrirlo, así que se neutraliza con un apóstrofo. */
function csvCell(value){const text=String(value??'').replace(/\r?\n/g,' ');return `"${(/^[=+\-@\t]/.test(text)?`'${text}`:text).replace(/"/g,'""')}"`;}
function exportCSV(){
  const head=['Tarea','Área','Estado','Esperando a','Detalle','Reclamar','Planificada','Hora','Límite','Prioridad','Minutos previstos','Minutos reales','Proyecto','Creada','Completada'];
  const rows=state.tasks.filter(t=>!t.deletedAt).map(t=>[t.title,areaOf(t).name,t.archivedAt?'Archivada':STATUS_LABELS[t.status],WAITING_LABELS[t.waitingType]||'',t.waitingFor,t.followUpDate,t.scheduledDate,t.scheduledTime,t.deadline,PRIORITY_LABELS[t.priority],t.duration,t.actualDuration,t.project,t.createdAt.slice(0,10),t.completedAt?.slice(0,10)]);
  downloadText(`organizador-${todayISO()}.csv`,'\ufeff'+[head,...rows].map(r=>r.map(csvCell).join(';')).join('\r\n'),'text/csv;charset=utf-8');toast('CSV exportado.');
}
function makeAutoBackup(){exportBackup();state.ui.lastAutoBackupAt=new Date().toISOString();saveUI();}
function getProcrastinationStep(task){const age=Math.max(0,-dayDistance((task.createdAt||'').slice(0,10)));if(task.snoozeCount>=4||age>=20)return task.duration>=60?'Reducirla a una primera acción de 10 min.':task.lastDecisionReason==='blocked'?'Aclara qué falta para desbloquearla.':'Ponle un hueco real o deja de tratarla como obligación.';return '';}
function proposeTinyFirstStep(task){if(!task)return;const steps=['Reunir la información necesaria','Hacer la primera gestión','Confirmar y cerrar'];mutateWithUndo('Tarea dividida',()=>{task.subtasks=steps.map(title=>({id:uid(),title,completedAt:null}));appendTaskHistory(task,'auto-split');});}
function recordPauseReason(task,reason){state.learning.pauseReasons=state.learning.pauseReasons||{};state.learning.pauseReasons[task.id]=[...(state.learning.pauseReasons[task.id]||[]),{reason,at:new Date().toISOString()}].slice(-10);saveLearning();}
function openNewOutcome(){showActionSheet(`${sheetHeader('Nuevo resultado','Agrupa sin crear complejidad')}<label class="field"><span>Nombre</span><input id="newOutcomeName" placeholder="Ej. Renovación de equipos"></label><div class="sheet-actions"><button class="ghost-btn" data-close-action>Cancelar</button><button class="primary-btn" data-create-outcome>Crear</button></div>`);}
function createOutcomeFromSheet(){const name=document.getElementById('newOutcomeName')?.value.trim();if(!name)return;closeActionSheet();setTimeout(()=>{openTaskSheet();els.taskProject.value=name;setTaskAdvanced(true);},40);}
function startSpeechCapture(target){
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){toast('El dictado web no está disponible en este navegador. Usa el micrófono del teclado.');target?.focus();return;}
  try{const rec=new SR();rec.lang='es-ES';rec.interimResults=false;rec.maxAlternatives=1;state.speech=rec;target?.closest('.quick-task-line,.quick-input-wrap')?.classList.add('listening');rec.onresult=e=>{const text=e.results?.[0]?.[0]?.transcript||'';if(text){target.value=(target.value?target.value+' ':'')+text;target.dispatchEvent(new Event('input',{bubbles:true}));}};rec.onend=()=>{target?.closest('.quick-task-line,.quick-input-wrap')?.classList.remove('listening');state.speech=null;};rec.onerror=()=>{target?.closest('.quick-task-line,.quick-input-wrap')?.classList.remove('listening');state.speech=null;};rec.start();}catch(_){toast('No se pudo iniciar el dictado.');}
}
function processShareTarget(){const u=new URL(location.href),text=[u.searchParams.get('title'),u.searchParams.get('text'),u.searchParams.get('url')].filter(Boolean).join(' ').trim();if(!text)return;history.replaceState({},'',location.pathname+location.hash);setTimeout(()=>{openQuickSheet();els.quickTaskInput.value=text;},400);}
function applyAppearance(){const mode=state.settings.appearance||'system',dark=mode==='dark'||(mode==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.dataset.appearance=dark?'dark':'light';const theme=document.querySelector('meta[name="theme-color"]');if(theme)theme.setAttribute('content',dark?'#101316':'#f7f8fa');}
function cycleCompactDate(){const t=todayISO(),m=addDays(t,1),cur=els.taskScheduledDate.value;els.taskScheduledDate.value=cur===t?m:cur===m?'':t;syncCompactTaskMeta();updateCapacityPreview();}
function cycleCompactPriority(){const order=['medium','high','low'],i=order.indexOf(els.taskPriority.value);setChoice('priority',order[(i+1)%order.length]);}
function cleanupOldTrash(){const cutoff=Date.now()-TRASH_RETENTION_DAYS*86400000,kept=state.tasks.filter(t=>!t.deletedAt||new Date(t.deletedAt).getTime()>cutoff);if(kept.length!==state.tasks.length){state.tasks=kept;saveAll();}}
function createWeeklySnapshot(){const key=todayISO(),list=state.learning.weeklySnapshots||[];if(list.at(-1)?.date===key)return;list.push({date:key,planned:Array.from({length:7},(_,i)=>getDayLoad(addDays(todayISO(),i)).percent),active:activeTasks().length});state.learning.weeklySnapshots=list.slice(-26);saveLearning();}
function openTaskHistory(id){const t=state.tasks.find(x=>x.id===id);if(!t)return;const rows=(t.history||[]).slice().reverse();showActionSheet(`${sheetHeader('Historial',t.title)}<div class="history-list">${rows.map(h=>`<div><strong>${escapeHTML(({created:'Creada',edited:'Editada',completed:'Completada',deleted:'Papelera',restored:'Restaurada',paused:'Pausada','auto-split':'Dividida','rebalanced':'Reequilibrada','weekend-planned':'Planificada','step-completed':'Paso completado',waiting:'En espera','follow-up':'Reclamada',answered:'Respuesta recibida','status-todo':'Pendiente','status-doing':'En curso'})[h.type]||h.type)}</strong><span>${new Intl.DateTimeFormat('es-ES',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(new Date(h.at))}</span></div>`).join('')||'<div class="premium-empty">Sin historial todavía.</div>'}</div>`);}
function handleProcrastination(id,type){const t=state.tasks.find(x=>x.id===id);if(!t)return;if(type==='split'){proposeTinyFirstStep(t);closeActionSheet();}else if(type==='clarify'){mutateWithUndo('Tarea aclarada',()=>{if(!/^Siguiente:/.test(t.title))t.title=`Siguiente: ${t.title}`;t.duration=t.duration==null?15:Math.min(15,t.duration);appendTaskHistory(t,'edited');});closeActionSheet();}else{recordPauseReason(t,'energy');applySnooze(id,findNextGap(t));}}
function render() {
  document.documentElement.dataset.theme=state.settings.theme||'neutral';
  renderHeader(); renderRoute(); renderPremiumModes(); renderHome(); renderHomeFlow(); renderFlow(); renderWaiting(); renderCalendar(); renderPlanning(); renderContextIsland(); updateInstallStatus(); updateSyncUI(); applyAppearance();
}
function renderHeader() {
  const now=new Date();
  els.currentDate.textContent=new Intl.DateTimeFormat('es-ES',{weekday:'long',day:'numeric',month:'long'}).format(now);
}
function renderRoute() {
  document.body.classList.toggle('home-route', state.route==='home');
  document.body.dataset.route = state.route;
  if(state.route!=='home') document.body.classList.remove('home-results-open');
  document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));
  document.querySelectorAll('.nav-item[data-route]').forEach(b=>b.classList.toggle('active',b.dataset.route===state.route));
  const views={home:[els.homeView,'Inicio'],calendar:[els.calendarView,'Calendario'],planning:[els.planningView,'Planificar'],flow:[els.tasksView,'Flujo de trabajo'],waiting:[els.waitingView,'En espera']};
  const [view,title]=views[state.route];view.classList.add('active');els.pageTitle.textContent=title;
}
function goTo(route){state.route=route;state.lowEnergyMode=false;closeSmartResults();resetRevealed();render();window.scrollTo(0,0);}
function renderPremiumModes(){
  els.weekendPlanBtn.hidden=!(isWindowsPWA()&&isWeekendNow());
  els.weekendPlanBtn.classList.toggle('active',Boolean(state.ui.weekendPlanning.active));
}
/* Última hora de la jornada configurada: momento de proponer el cierre del día. */
function isClosingTime(){const now=new Date();return now.getHours()*60+now.getMinutes()>=parseTimeMinutes(state.settings.workEnd)-60;}
function renderHome() {
  const today=todayISO(),hour=new Date().getHours(),dayState=getDayState(today),load=getDayLoad(today),status=loadStatus(dayState.capacityRatio),focus=getFocusTasks();
  els.homeCard.dataset.loadLevel=status.level;els.loadEmoji.textContent=status.emoji;els.loadStatus.textContent=status.short;els.capacityContext.textContent=`${formatMinutes(load.mental)} / ${formatMinutes(load.capacity)}`;
  const profile=(state.ui.dayProfileDate===today?state.ui.dayProfile:state.settings.defaultProfile)||'normal';
  els.dayProfileLabel.textContent={normal:'Normal',intense:'Intenso',light:'Ligero',rest:'Descanso'}[profile]||'Normal';
  els.tightDayBtn.classList.toggle('active',state.ui.tightDayDate===today);
  if(hour<12){els.adaptiveLine.textContent='Solo lo que importa.';els.focusHeadingText.textContent='Lo imprescindible';}
  else if(!isClosingTime()){els.adaptiveLine.textContent=`${focusDoneCount()} de ${Math.max(1,focus.length)} importantes hechas.`;els.focusHeadingText.textContent='Lo que queda';}
  else {const next=nextWorkingDay(),tomorrow=getDayLoad(next);els.adaptiveLine.textContent=`${dayShiftLabel(next)}: ${tasksOn(next).length} tareas · ${tomorrow.percent}%`;els.focusHeadingText.textContent='Antes de cerrar';}
  els.greeting.textContent=`${hour<12?'Buenos días':hour<20?'Buenas tardes':'Buenas noches'}${state.settings.name?`, ${state.settings.name}`:''} 👋`;
  animateLoadPercent(load.percent);els.capacityRing.style.setProperty('--ring-angle',`${Math.min(360,load.percent*3.6)}deg`);els.loadBar.style.width=`${Math.min(100,load.percent)}%`;
  const pendingFocus=focus.filter(t=>!t.completedAt);
  els.topThreeList.innerHTML=pendingFocus.length?pendingFocus.map((task,index)=>renderFocusItem(task,index)).join(''):(focus.length?'<div class="focus-empty focus-done-all">Tus 3 importantes están hechas ✓</div>':'<div class="focus-empty">Nada imprescindible ahora mismo.</div>');
  els.focusProgress.innerHTML=[0,1,2].map(i=>`<span class="progress-dot ${focus[i]?.completedAt?'done':''}"></span>`).join('');
  const next=getNextBestAction();els.startNextBtn.disabled=!next;els.startNextBtn.querySelector('span').textContent=state.ui.activeNowTaskId?'Continuar':'Empezar';
  state.lowEnergyMode=getDaySignals(today).lowEnergy;els.lowEnergyBtn.classList.toggle('active',state.lowEnergyMode);
  const recommendation=getRecommendation();els.smartRecommendation.hidden=!recommendation;if(recommendation){els.smartRecommendation.className=`smart-recommendation ${recommendation.className||''}`;els.smartRecommendation.dataset.recommendation=recommendation.type;els.smartRecommendation.title=recommendation.reason||'';els.smartRecommendation.setAttribute('aria-label',`${recommendation.text}. ${recommendation.reason||''}`);els.smartRecommendation.innerHTML=`<span>${escapeHTML(recommendation.text)}${recommendation.reason?`<small class="recommendation-reason">${escapeHTML(recommendation.reason)}</small>`:''}</span><strong>${escapeHTML(recommendation.action)} →</strong>`;}
  els.miniAgendaText.textContent=getMiniAgendaText();renderGapChips();els.gestureHint.hidden=state.ui.gestureUses>=3 || !focus.some(t=>!t.completedAt);
  applyHomeCompactness();
}
function applyHomeCompactness(){
  if(!isMobile())return;const short=window.innerHeight<760;document.body.classList.toggle('very-short-home',short&&state.route==='home');
}
function renderFocusItem(task,index) {
  const done=Boolean(task.completedAt),sub=getSubtaskProgress(task);
  return `<article class="focus-row swipe-row ${done?'is-done':''}" data-task-id="${task.id}" style="--delay:${index*55}ms">
    ${done?'':swipeUnder(task.id)}
    <div class="swipe-content" data-open-task="${task.id}">
      <span class="focus-number">${done?ICON('check'):index+1}</span>
      <div class="focus-title-wrap">${task.priority==='high'?'<i class="priority-mark" title="Prioridad alta"></i>':''}<span class="focus-title">${escapeHTML(task.title)}</span></div>
      <span class="focus-duration">${sub.total?`${sub.done}/${sub.total} · `:''}${formatMinutes(task.duration)}</span>
    </div>
  </article>`;
}
function renderGapChips() {
  const gaps=getUsableGaps(todayISO()).slice(0,3);
  if(!gaps.length){els.gapChips.innerHTML='<span class="gaps-label">Sin huecos claros</span>';return;}
  els.gapChips.innerHTML=gaps.map(g=>`<button class="gap-chip" data-gap-minutes="${Math.min(g.duration,180)}" title="${minutesToTime(g.start)}–${minutesToTime(g.end)}">${formatMinutes(g.duration)}</button>`).join('');
}
function animateLoadPercent(target) {
  if(reduceMotion()){els.loadPercent.textContent=`${target}%`;els.capacityRing.style.setProperty('--ring-angle', `${Math.min(100,target)*3.6}deg`);return;}
  els.capacityRing.style.setProperty('--ring-angle','0deg');
  const start=performance.now(),duration=360;
  els.loadEmoji.classList.remove('breathe-in'); void els.loadEmoji.offsetWidth; els.loadEmoji.classList.add('breathe-in');
  const step=now=>{const p=Math.min(1,(now-start)/duration);const eased=1-Math.pow(1-p,3);els.loadPercent.textContent=`${Math.round(target*eased)}%`;els.capacityRing.style.setProperty('--ring-angle', `${Math.min(100,target)*3.6*eased}deg`);if(p<1)requestAnimationFrame(step);};
  requestAnimationFrame(step);
}
function swipeUnder(id) {
  return `<div class="swipe-under complete"><button data-swipe-complete="${id}">${ICON('check')} Hecho</button></div><div class="swipe-under snooze"><button data-swipe-snooze="${id}">${ICON('snooze')} Aplazar</button></div>`;
}
function getSubtaskProgress(task) { const total=task.subtasks?.length||0; return {total,done:total?task.subtasks.filter(s=>s.completedAt).length:0}; }
function renderTaskItem(task) {
  const done=Boolean(task.completedAt), sub=getSubtaskProgress(task), badges=[];
  badges.push(areaTag(task));
  if(task.status==='doing')badges.push('<span class="exception-badge">En curso</span>');
  if(task.status==='waiting')badges.push(`<span class="exception-badge ${isFollowUpDue(task)?'due':''}">En espera · ${escapeHTML(followUpLabel(task))}</span>`);
  if(isOverdueDeadline(task)) badges.push(`<span class="exception-badge due">Vencida · ${formatDate(task.deadline)}</span>`);
  else if(task.deadline===todayISO()) badges.push('<span class="exception-badge due">Vence hoy</span>');
  if(task.snoozeCount>=4) badges.push(`<span class="exception-badge snoozed">${ICON('snooze')} ${task.snoozeCount}</span>`);
  if(sub.total) badges.push(`<span class="exception-badge">${sub.done}/${sub.total} pasos</span>`);
  if(task.kind==='reminder'&&task.scheduledTime) badges.push(`<span class="exception-badge">${ICON('bell')} ${task.scheduledTime}</span>`);
  if(isTaskBlocked(task)) badges.push(`<span class="exception-badge blocked">Bloqueada</span>`);
  if(task.project) badges.push(`<span class="exception-badge project">${escapeHTML(task.project)}</span>`);
  const risk=getTaskRisk(task);if(risk.level==='high'&&!done)badges.push(`<span class="exception-badge risk">En riesgo</span>`);
  return `<article class="task-item swipe-row ${done?'is-done':''} ${isTaskBlocked(task)?'is-blocked':''}" data-task-id="${task.id}">
    ${done?'':swipeUnder(task.id)}
    <div class="swipe-content" data-open-task="${task.id}">
      <button class="task-check" data-action="complete" data-id="${task.id}" aria-label="${done?'Completada':'Completar'}">${ICON('check')}</button>
      <div class="task-main"><div class="task-title-line">${task.priority==='high'?'<i class="priority-mark" title="Prioridad alta"></i>':''}<h3 class="task-title">${escapeHTML(task.title)}</h3></div><div class="exception-row">${badges.join('')}</div></div>
      <div class="task-title-line"><span class="task-duration">${task.duration==null?'Sin estimar':formatMinutes(predictedDuration(task))}</span>${sub.total?`<span class="step-progress ${sub.done?'started':''}">${sub.done}/${sub.total}</span>`:''}<button class="row-more" data-open-task="${task.id}" aria-label="Acciones">${ICON('more')}</button></div>
    </div>
  </article>`;
}
function renderSmartList(tasks) { els.smartTaskList.innerHTML=tasks.length?tasks.map(renderTaskItem).join(''):'<div class="focus-empty">No encuentro una tarea que encaje bien ahora mismo.</div>'; }

function renderCalendar() {
  if(state.route!=='calendar') return;
  const cursor=state.calendarCursor;
  els.calendarMonthTitle.textContent=new Intl.DateTimeFormat('es-ES',{month:'long',year:'numeric'}).format(cursor).replace(/^./,c=>c.toUpperCase());
  const first=new Date(cursor.getFullYear(),cursor.getMonth(),1),last=new Date(cursor.getFullYear(),cursor.getMonth()+1,0),offset=(first.getDay()+6)%7,total=Math.ceil((offset+last.getDate())/7)*7,start=new Date(first);start.setDate(first.getDate()-offset);
  const cells=[];
  for(let i=0;i<total;i++){
    const date=new Date(start);date.setDate(start.getDate()+i);const iso=toISO(date),inMonth=date.getMonth()===cursor.getMonth();
    const items=getCalendarItems(iso);
    cells.push(`<div class="calendar-day ${inMonth?'':'outside'} ${iso===todayISO()?'today':''} ${iso===state.calendarSelectedDate?'selected':''}" data-calendar-date="${iso}"><button class="day-number" data-calendar-date="${iso}">${date.getDate()}</button><div class="calendar-events">${items.slice(0,3).map(i=>`<button class="calendar-event area-${i.color} ${i.completed?'completed':''}" ${i.type==='task'?`data-open-task="${i.id}"`:''} title="${escapeHTML(i.title)}">${escapeHTML(i.title)}</button>`).join('')}${items.length>3?`<span class="more-events">+${items.length-3}</span>`:''}</div></div>`);
  }
  els.calendarGrid.innerHTML=cells.join('');
  els.calendarLegend.innerHTML=state.settings.areas.map(a=>`<span><i class="dot area-${a.color}"></i>${escapeHTML(a.name)}</span>`).join('')+'<span><i class="dot area-external"></i>Agenda</span>';
  renderCalendarWeekStrip();renderWeekCapacity();renderDayAgenda();
}
function followUpItems(date){return activeTasks().filter(t=>t.status==='waiting'&&t.followUpDate===date&&t.scheduledDate!==date).map(t=>({type:'task',id:t.id,title:`Reclamar: ${t.title}`,color:areaOf(t).color,time:'',completed:false}));}
function getCalendarItems(date) {
  return [
    ...state.tasks.filter(t=>!t.archivedAt&&!t.deletedAt&&t.scheduledDate===date).map(t=>({type:'task',id:t.id,title:t.title,color:areaOf(t).color,time:t.scheduledTime||'',completed:Boolean(t.completedAt)})),
    ...followUpItems(date),
    ...state.externalEvents.filter(e=>e.date===date).map(e=>({type:'external',id:e.id,title:e.title,color:'external',time:externalStartMinutes(e)===null?'':minutesToTime(externalStartMinutes(e)),completed:false}))
  ].sort((a,b)=>(a.time||'99:99').localeCompare(b.time||'99:99'));
}
function renderCalendarWeekStrip() {
  const selected=parseISODate(state.calendarSelectedDate);const monday=new Date(selected);monday.setDate(selected.getDate()-((selected.getDay()+6)%7));
  const days=[];
  for(let i=0;i<7;i++){const d=new Date(monday);d.setDate(monday.getDate()+i);const iso=toISO(d),has=getCalendarItems(iso).length>0;days.push(`<button class="week-day ${iso===todayISO()?'today':''} ${iso===state.calendarSelectedDate?'selected':''} ${has?'has-items':''}" data-calendar-date="${iso}"><span>${new Intl.DateTimeFormat('es-ES',{weekday:'short'}).format(d).replace('.','')}</span><strong>${d.getDate()}</strong></button>`);}
  els.calendarWeekStrip.innerHTML=days.join('');
}
function renderWeekCapacity(){
  if(!els.weekCapacityStrip)return;const base=state.calendarSelectedDate||todayISO();const d=parseISODate(base);const day=(d.getDay()+6)%7;const monday=addDays(base,-day);
  els.weekCapacityStrip.innerHTML=Array.from({length:7},(_,i)=>{const date=addDays(monday,i),l=getDayLoad(date),letter=['L','M','X','J','V','S','D'][i];return `<button class="${l.percent>100?'over':''} ${date===state.calendarSelectedDate?'selected':''}" data-calendar-date="${date}"><b>${letter}</b><span>${l.percent}%</span><i style="--p:${Math.min(100,l.percent)}%"></i></button>`;}).join('');
}
function renderDayAgenda() {
  const date=state.calendarSelectedDate, items=getAgendaItems(date), untimed=state.tasks.filter(t=>!t.archivedAt&&!t.deletedAt&&t.scheduledDate===date&&!t.scheduledTime).map(t=>({id:t.id,type:'task',title:t.title,color:areaOf(t).color,time:'—',minutes:9998,completed:Boolean(t.completedAt)})).concat(followUpItems(date).map(i=>({...i,time:'—',minutes:9998})));
  const all=[...items,...untimed].sort((a,b)=>a.minutes-b.minutes);
  const delta=Math.round((parseISODate(date)-parseISODate(todayISO()))/86400000);const sameWeek=Math.abs(delta)<=6;els.dayAgendaTitle.textContent=delta===0?'Hoy':delta===1?'Mañana':delta===2?'Pasado mañana':sameWeek?new Intl.DateTimeFormat('es-ES',{weekday:'long',day:'numeric'}).format(parseISODate(date)):formatDate(date,true);
  const load=getDayLoad(date);els.dayAgendaLoad.textContent=`${load.percent}% · ${formatMinutes(load.planned)}`;
  els.dayAgendaList.innerHTML=all.length?all.map(i=>`<div class="agenda-item ${i.completed?'completed':''}" ${i.type==='task'?`data-open-task="${i.id}"`:''}><span class="agenda-time">${i.time}</span><i class="agenda-color area-${i.color}"></i><span class="agenda-title">${escapeHTML(i.title)}</span></div>`).join(''):'<div class="agenda-empty">Nada agendado para este día.</div>';
}
function renderContextIsland() {
  let icon='plus',label='Añadir tarea',action='add';
  if(state.route==='home'){
    const load=getDayLoad(todayISO()),hour=new Date().getHours();
    if(load.percent>100){icon='spark';label='Hazme hueco';action='space';}
    else if(isClosingTime()){icon='check';label='Cerrar el día';action='close-day';}
    else {const usable=getUsableGaps(todayISO());const gap=usable.find(g=>g.duration>=15&&g.duration<=90)||usable[0];if(gap){icon='clock';label=`Tengo ${formatMinutes(Math.min(gap.duration,90))}`;action='gap';els.contextIsland.dataset.minutes=String(Math.min(gap.duration,90));}}
  }
  if(state.route==='flow'&&selectedAreaId())label=`Añadir a ${findArea(state.settings.areas,selectedAreaId()).name}`;
  if(state.route==='calendar'){icon='plus';label='Añadir tarea';action='add';}
  if(state.route==='planning'){icon='spark';label='Reequilibrar semana';action='balance-week';}
  els.contextIsland.dataset.islandAction=action;els.contextIsland.innerHTML=`${ICON(icon)}<span>${escapeHTML(label)}</span>`;
}


function isActionLocked(key){
  const until=state.actionLocks.get(key)||0;
  if(until>performance.now())return true;
  state.actionLocks.set(key,performance.now()+ACTION_LOCK_MS);
  return false;
}
function releaseActionLock(key){state.actionLocks.delete(key);}
function topOpenOverlay(){return [...document.querySelectorAll('.modal-layer.is-open, .now-mode.is-open')].at(-1)||null;}
function getFocusable(root){return [...(root?.querySelectorAll?.('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')||[])].filter(el=>!el.hidden&&el.offsetParent!==null);}
function lockDocumentScroll(){
  if(document.documentElement.classList.contains('modal-open'))return;
  state.overlay.scrollY=window.scrollY||0;
  document.body.style.top=`-${state.overlay.scrollY}px`;
}
function unlockDocumentScroll(){
  const y=state.overlay.scrollY||0;
  document.body.style.top='';
  requestAnimationFrame(()=>window.scrollTo(0,y));
}
function saveTaskDraft(){
  if(!els.taskSheet?.classList.contains('is-open')||els.taskEditId?.value)return;
  const title=(els.taskTitle?.value||'').trim();if(!title){localStorage.removeItem(DRAFT_KEY);return;}
  try{localStorage.setItem(DRAFT_KEY,JSON.stringify({at:Date.now(),title,area:els.taskArea.value,duration:els.taskDuration.value,scheduledDate:els.taskScheduledDate.value,scheduledTime:els.taskScheduledTime.value}));}catch(_){ }
}
function restoreTaskDraft(){
  try{const d=JSON.parse(localStorage.getItem(DRAFT_KEY)||'null');if(!d||Date.now()-Number(d.at||0)>3600000)return;els.taskTitle.value=d.title||'';if(d.area!==undefined)els.taskArea.value=findArea(state.settings.areas,d.area).id;els.taskDuration.value=d.duration??'';els.taskScheduledDate.value=d.scheduledDate||els.taskScheduledDate.value;els.taskScheduledTime.value=d.scheduledTime||'';syncCompactTaskMeta();updateCapacityPreview();}catch(_){ }
}
function formatDateTime(stamp){return new Intl.DateTimeFormat('es-ES',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(new Date(stamp));}
function clearTaskDraft(){try{localStorage.removeItem(DRAFT_KEY);}catch(_){ }}
function logClientError(kind,error){
  try{const list=JSON.parse(localStorage.getItem(ERROR_LOG_KEY)||'[]');list.push({at:new Date().toISOString(),kind,message:String(error?.message||error||'Error'),stack:String(error?.stack||'').slice(0,1200),version:CACHE_VERSION});localStorage.setItem(ERROR_LOG_KEY,JSON.stringify(list.slice(-20)));}catch(_){ }
}
async function copyTextRobust(text){
  try{if(navigator.clipboard?.writeText&&window.isSecureContext){await navigator.clipboard.writeText(text);return true;}}catch(_){ }
  try{const ta=document.createElement('textarea');ta.value=text;ta.setAttribute('readonly','');ta.style.cssText='position:fixed;left:-9999px;top:0;opacity:0';document.body.appendChild(ta);ta.select();ta.setSelectionRange(0,ta.value.length);const ok=document.execCommand('copy');ta.remove();if(ok)return true;}catch(_){ }
  return false;
}
async function copyDiagnostics(){
  const meta=loadSyncMeta();let errors=[];try{errors=JSON.parse(localStorage.getItem(ERROR_LOG_KEY)||'[]');}catch(_){ }
  const text=JSON.stringify({appVersion:CACHE_VERSION,schema:DATA_SCHEMA_VERSION,online:navigator.onLine,standalone:isStandaloneApp(),platform:isIOS()?'iOS':isWindowsPWA()?'Windows PWA':'Web',route:state.route,taskCount:state.tasks.length,syncStatus:state.sync.status,lastSyncAt:meta.lastSyncAt||'',pendingChanges:countPendingChanges(),serviceWorker:Boolean(navigator.serviceWorker?.controller),errors},null,2);
  const ok=await copyTextRobust(text);
  if(ok)toast('Diagnóstico copiado.');else{try{await navigator.share?.({title:'Diagnóstico Organizador',text});toast('Diagnóstico preparado para compartir.');}catch(_){toast('No se pudo copiar. Mantén pulsado y copia desde el diagnóstico.',{duration:3600});}}
}
function installGlobalErrorBoundary(){
  window.addEventListener('error',e=>logClientError('error',e.error||e.message));
  window.addEventListener('unhandledrejection',e=>logClientError('promise',e.reason));
}
installGlobalErrorBoundary();

function syncModalLock() {
  const anyOpen = Boolean(topOpenOverlay());
  document.documentElement.classList.toggle('modal-open', anyOpen);
  document.body.classList.toggle('modal-open', anyOpen);
  if(!anyOpen)unlockDocumentScroll();
}
function openSheet(el) {
  if (!el || state.overlay.phase==='opening') return;
  cancelActiveGesture();releaseSuppressedClicks();
  state.overlay.opener=document.activeElement instanceof HTMLElement?document.activeElement:null;
  state.overlay.phase='opening';
  lockDocumentScroll();
  document.querySelectorAll('.modal-layer.is-open, .now-mode.is-open').forEach(other=>{if(other!==el){other.classList.remove('is-open','is-closing');other.hidden=true;other.setAttribute('aria-hidden','true');other.inert=true;}});
  el.hidden=false;el.inert=false;el.setAttribute('aria-hidden','false');void el.offsetWidth;el.classList.add('is-open');
  state.overlay.active=el;state.modalIgnoreBackdropUntil=performance.now()+420;syncModalLock();
  requestAnimationFrame(()=>{state.overlay.phase='open';const focusable=getFocusable(el);(focusable.find(x=>x.hasAttribute('autofocus'))||focusable[0])?.focus?.({preventScroll:true});});
}
function closeSheet(el,{restoreFocus=true}={}) {
  if (!el || !el.classList.contains('is-open') || state.overlay.phase==='closing') return;
  /* Keep the invisible layer alive for the tail of the physical tap. On iOS, making
     it inert/pointer-transparent immediately lets the synthetic click hit the icon
     underneath the X. */
  state.overlay.phase='closing';state.blockClickThroughUntil=performance.now()+700;el.classList.add('is-closing');
  const finalize=()=>{el.classList.remove('is-open','is-closing');el.hidden=true;el.inert=true;el.setAttribute('aria-hidden','true');releaseSuppressedClicks();cancelActiveGesture();state.overlay.active=null;state.overlay.phase='closed';syncModalLock();if(restoreFocus&&state.overlay.opener?.isConnected)state.overlay.opener.focus?.({preventScroll:true});state.overlay.opener=null;};
  setTimeout(finalize,reduceMotion()?120:260);
}
function closeActionSheet(){closeSheet(els.actionSheet);state.blockClickThroughUntil=Math.max(state.blockClickThroughUntil||0,performance.now()+700);}

function syncCompactTaskMeta(){
  if(!els.taskDateCycle||!els.taskPriorityCycle)return;
  const date=els.taskScheduledDate.value,today=todayISO(),tomorrow=addDays(today,1);
  const dateLabel=date===today?'Hoy':date===tomorrow?'Mañana':date?formatDate(date):'Sin fecha';
  els.taskDateCycle.querySelector('strong').textContent=dateLabel;
  els.taskPriorityCycle.querySelector('strong').textContent=PRIORITY_LABELS[els.taskPriority.value]||'Media';
}
function setTaskAdvanced(open){
  state.ui.advancedTaskOpen=Boolean(open); els.taskForm?.classList.toggle('advanced-open',Boolean(open)); if(els.taskAdvancedFields)els.taskAdvancedFields.hidden=!open;
  if(els.taskAdvancedToggle){els.taskAdvancedToggle.classList.toggle('open',open);els.taskAdvancedToggle.querySelector('span').textContent=open?'Menos opciones':'Más opciones';}
}
function populateDependencyOptions(currentId=''){
  if(!els.taskDependsOn)return;const current=els.taskDependsOn.value;
  els.taskDependsOn.innerHTML='<option value="">Ninguna</option>'+activeTasks().filter(t=>t.id!==currentId).slice(0,40).map(t=>`<option value="${escapeHTML(t.id)}">${escapeHTML(t.title.slice(0,52))}</option>`).join('');
  if([...els.taskDependsOn.options].some(o=>o.value===current))els.taskDependsOn.value=current;
}
function resetTaskForm() {
  const planningDate=(isWindowsPWA()&&isWeekendNow()&&state.ui.weekendPlanning?.active)?weekPlanningSelectedDate():todayISO();
  els.taskForm.reset();els.taskEditId.value='';els.taskScheduledDate.value=planningDate;fillAreaSelect(els.taskArea,selectedAreaId());els.taskArea.dataset.touched='';els.taskForm.querySelector('.sensitive-warning').hidden=true;els.taskDuration.value='';els.taskScheduledTime.value='';els.taskDeadline.value='';els.taskRecurrence.value='none';
  if(els.taskProject)els.taskProject.value='';if(els.taskOutcome)els.taskOutcome.value='';if(els.taskContext)els.taskContext.value='';if(els.taskDependsOn)els.taskDependsOn.value='';
  setChoice('priority','medium');setChoice('energy','normal');els.taskTodayPriority.checked=false;els.taskNonNegotiable.checked=false;populateDependencyOptions();setTaskAdvanced(false);syncCompactTaskMeta();updateCapacityPreview();
}
function openTaskSheet(prefill={}) {
  resetTaskForm();
  const task=prefill.editId?state.tasks.find(t=>t.id===prefill.editId):null;
  if(task){
    els.taskEditId.value=task.id;els.taskTitle.value=task.title;fillAreaSelect(els.taskArea,task.area);if(task.duration!=null)ensureSelectOption(els.taskDuration,task.duration);els.taskDuration.value=task.duration==null?'':String(task.duration);els.taskScheduledDate.value=task.scheduledDate;els.taskScheduledTime.value=task.scheduledTime;els.taskDeadline.value=task.deadline;els.taskRecurrence.value=task.recurrence;setChoice('priority',task.priority);setChoice('energy',task.energy);els.taskTodayPriority.checked=task.todayPriorityUntil===todayISO();els.taskNonNegotiable.checked=task.nonNegotiableDate===todayISO();
    if(els.taskProject)els.taskProject.value=task.project||'';if(els.taskOutcome)els.taskOutcome.value=task.outcome||'';if(els.taskContext)els.taskContext.value=task.context||'';populateDependencyOptions(task.id);if(els.taskDependsOn)els.taskDependsOn.value=task.dependsOnId||'';
    els.taskSheetKicker.textContent='Editar tarea';els.taskSheetTitle.textContent='Solo lo necesario';if(els.taskHistoryBtn)els.taskHistoryBtn.hidden=false;setTaskAdvanced(true);
  } else { if(prefill.date)els.taskScheduledDate.value=prefill.date;els.taskSheetKicker.textContent='Nueva tarea';els.taskSheetTitle.textContent='Captura rápida';if(els.taskHistoryBtn)els.taskHistoryBtn.hidden=true;setTaskAdvanced(false);restoreTaskDraft(); }
  applyAreaSuggestion();syncCompactTaskMeta();updateCapacityPreview();openSheet(els.taskSheet);setTimeout(()=>els.taskTitle.focus(),80);
}
function setChoice(group,value) {
  const hidden=group==='priority'?els.taskPriority:els.taskEnergy;hidden.value=value;
  document.querySelectorAll(`[data-choice-group="${group}"] button`).forEach(b=>b.classList.toggle('selected',b.dataset.value===value));
  syncCompactTaskMeta();
}
function ensureSelectOption(select,value) { if(![...select.options].some(o=>Number(o.value)===Number(value))){const o=document.createElement('option');o.value=String(value);o.textContent=formatMinutes(value);select.appendChild(o);} }
function updateCapacityPreview() {
  const date=els.taskScheduledDate.value;if(!date){els.taskCapacityPreview.textContent='Sin día: no afecta a la carga.';els.taskCapacityPreview.classList.remove('warning');return;}
  const duration=els.taskDuration.value===''?0:Number(els.taskDuration.value),exclude=els.taskEditId.value||null,load=getDayLoad(date,duration,exclude);
  els.taskCapacityPreview.textContent=duration===0?'Sin estimación visible: la carga usa una referencia interna provisional.':(load.percent>100?`⚠️ Ese día quedaría al ${load.percent}%.`:`Ese día quedaría al ${load.percent}%.`);
  els.taskCapacityPreview.classList.toggle('warning',load.percent>100);
}
function openQuickSheet(){els.quickTaskInput.value='';els.quickForm.querySelector('.sensitive-warning').hidden=true;openSheet(els.quickSheet);setTimeout(()=>els.quickTaskInput.focus(),80);}
function openReminderSheet(){els.reminderForm.reset();els.reminderDate.value=todayISO();fillAreaSelect(els.reminderArea,selectedAreaId());els.reminderForm.querySelector('.sensitive-warning').hidden=true;openSheet(els.reminderSheet);setTimeout(()=>els.reminderTitle.focus(),80);}

function sheetHeader(kicker,title){return `<div class="sheet-handle"></div><div class="sheet-header"><div><span class="section-kicker">${escapeHTML(kicker)}</span><h2 class="action-title">${escapeHTML(title)}</h2></div><button type="button" class="icon-btn subtle" data-close-action>${ICON('close')}</button></div>`;}
function actionOption({icon,title,sub='',end='',attrs='',className=''}){return `<button class="action-option ${className}" ${attrs}><span class="action-icon">${ICON(icon)}</span><span><strong>${escapeHTML(title)}</strong>${sub?`<small>${escapeHTML(sub)}</small>`:''}</span>${end?`<span class="action-end">${escapeHTML(end)}</span>`:'<span></span>'}</button>`;}
function showActionSheet(html,{variant=''}={}){els.actionSheet.classList.remove('profile-day-dialog');if(variant)els.actionSheet.classList.add(variant);els.actionSheetContent.innerHTML=html;openSheet(els.actionSheet);}

function openWhatsNew(){
  const items=[['layout','Tablero de flujo','Pendiente, En curso, En espera y Hecho. Arrastra las tarjetas o cambia el estado desde la tarea.'],['clock','En espera con seguimiento','Apunta de quién dependes y cuándo reclamar. Inicio te avisa el día que toca.'],['folder','Tus áreas','Renómbralas, añade o quita en Ajustes → Áreas de trabajo.'],['cloud','Sincronización sin pérdidas','Lo que crees sin conexión, o antes de que Firebase conecte, ya no se sobrescribe.'],['lock','Aviso de datos sensibles','Te avisa antes de guardar IP, teléfonos, correos o números de serie.']];
  showActionSheet(`${sheetHeader('Novedades','Organizador 7')}
    <div class="release-hero"><strong>Ahora es solo para tu trabajo.</strong><p>Personal y Estudios han desaparecido. Lo que tenías allí está en la papelera durante 30 días.</p></div>
    <div class="release-feature-grid">${items.map(([icon,title,text])=>`<article><span class="release-feature-icon">${ICON(icon)}</span><div><strong>${title}</strong><small>${text}</small></div></article>`).join('')}</div>
    <div class="sheet-actions"><button class="primary-btn" data-close-action>Listo</button></div>`);
}

function weekPlanningSelectedDate(){
  const dates=nextWeekDates(),saved=state.ui.weekendPlanning?.selectedDate;return dates.includes(saved)?saved:dates[0];
}
function openWeekendPlanning(){
  if(!isWindowsPWA()||!isWeekendNow()){toast('Disponible los sábados y domingos en la PWA de Windows.');return;}
  const dates=nextWeekDates(),selected=weekPlanningSelectedDate();
  state.ui.weekendPlanning={...(state.ui.weekendPlanning||{}),active:true,selectedDate:selected};saveUI();
  const total=dates.reduce((sum,d)=>sum+tasksOn(d).length,0);
  showActionSheet(`${sheetHeader('Fin de semana','Dejar planificada la semana próxima')}
    <div class="week-plan-summary"><strong>${total} tareas ya colocadas</strong><span>${formatDate(dates[0],true)} — ${formatDate(dates[6],true)}</span></div>
    <div class="week-plan-days">${dates.map(d=>{const l=getDayLoad(d),sel=d===selected;return `<button class="week-plan-day ${sel?'selected':''} ${l.percent>100?'over':''}" data-week-plan-day="${d}"><span>${new Intl.DateTimeFormat('es-ES',{weekday:'short'}).format(parseISODate(d)).replace('.','')}</span><strong>${parseISODate(d).getDate()}</strong><small>${l.percent}%</small></button>`;}).join('')}</div>
    <div class="week-plan-selected">Añadirás al <strong>${weekdayName(selected)} ${parseISODate(selected).getDate()}</strong>. Todo lo que crees aquí queda agendado y aparece en Calendario.</div>
    <div class="action-list week-plan-actions">
      ${actionOption({icon:'plus',title:'Añadir tarea',sub:'Crear directamente en el día seleccionado.',attrs:'data-week-plan-add'})}
      ${actionOption({icon:'spark',title:'Distribuir pendientes sin fecha',sub:'Repartir Inbox y tareas sin día según la carga.',attrs:'data-week-plan-distribute'})}
      ${actionOption({icon:'layout',title:'Abrir Planning Studio',sub:'Revisar toda la semana antes de cerrar.',attrs:'data-week-plan-open-studio'})}
    </div>
    <div class="sheet-actions"><button class="ghost-btn" data-week-plan-finish>Terminar planificación</button></div>`);
}
function distributeUnscheduledToNextWeek(){
  const dates=nextWeekDates(),pending=actionableTasks().filter(t=>!t.scheduledDate&&!t.nonNegotiableDate).slice(0,40);
  if(!pending.length){toast('No hay tareas sin fecha que distribuir.');return;}
  const snapshot=deepClone(state.tasks);
  for(const task of pending){
    let best=dates[0],bestPct=Infinity;
    for(const date of dates){
      if(skipsWeekends()&&isWeekendDate(date))continue;
      if(task.deadline&&date>task.deadline)continue;
      const pct=getDayLoad(date,effectiveTaskLoadMinutes(task),task.id).percent;if(pct<bestPct){bestPct=pct;best=date;}
    }
    task.scheduledDate=best;task.inbox=false;appendTaskHistory(task,'weekend-planned');
  }
  saveAll();render();pushUndo('Semana planificada',snapshot);openWeekendPlanning();toast(`${pending.length} tareas distribuidas.`);
}

function runFabAction(action){
  els.fabMenu.hidden=true;
  els.fab.setAttribute('aria-expanded','false');
  state.fabLongPressed=false;
  if(action==='task')openTaskSheet();
  else if(action==='quick')openQuickSheet();
  else if(action==='reminder')openReminderSheet();
}
function openTaskActions(id) {
  const task=state.tasks.find(t=>t.id===id);if(!task)return;
  showActionSheet(`${sheetHeader('Tarea',task.title)}<p class="action-meta">${escapeHTML(areaOf(task).name)} · ${formatMinutes(task.duration)}${task.snoozeCount?` · ${task.snoozeCount} aplazamientos`:''}</p>${statusChips(task)}${task.status==='waiting'?`<div class="action-summary">${escapeHTML(waitingSummary(task))}<br>${escapeHTML(followUpLabel(task))}</div>`:''}${task.subtasks.length?`<div class="step-list">${task.subtasks.map(s=>`<label><input type="checkbox" data-subtask-toggle="${s.id}" data-task-id="${task.id}" ${s.completedAt?'checked':''} ${task.completedAt?'disabled':''}/> <span>${escapeHTML(s.title)}</span></label>`).join('')}</div>`:''}<div class="action-list">
    ${task.status==='todo'||task.status==='doing'?actionOption({icon:'snooze',title:'Aplazar',sub:'Mover a otro día.',attrs:`data-action="snooze" data-id="${task.id}"`}):''}
    ${actionOption({icon:'edit',title:'Editar',sub:'Detalles, prioridad y protección.',attrs:`data-action="edit" data-id="${task.id}"`})}
    ${actionOption({icon:'move',title:'Cambiar área',sub:areaOf(task).name,attrs:`data-action="move" data-id="${task.id}"`})}
    ${actionOption({icon:'split',title:'Dividir',sub:'Crear entre 2 y 4 pasos.',attrs:`data-action="split" data-id="${task.id}"`})}
    ${actionOption({icon:'trash',title:'Eliminar',sub:'Puedes deshacer después.',attrs:`data-action="delete" data-id="${task.id}"`,className:'danger-option'})}
  </div>`);
}
function openSnooze(id) {
  const task=state.tasks.find(t=>t.id===id);if(!task)return;const gap=findNextGap(task),tomorrow=nextWorkingDay(),tomorrowLoad=getDayLoad(tomorrow,effectiveTaskLoadMinutes(task),task.id);
  state.pendingSnoozeReason=state.lowEnergyMode?'energy':'time';
  showActionSheet(`${sheetHeader('Aplazar',task.title)}<span class="choice-title">Motivo <small>opcional</small></span><div class="choice-row traits-row"><button class="selected" data-snooze-reason="time">Tiempo</button><button data-snooze-reason="energy">Energía</button><button data-snooze-reason="blocked">Bloqueo</button></div><div class="action-list">
    ${actionOption({icon:'snooze',title:`${dayShiftLabel(tomorrow)} · ${tomorrowLoad.percent}%`,sub:tomorrowLoad.percent>100?'No resuelve la sobrecarga':formatDate(tomorrow,true),attrs:`data-snooze-choice="tomorrow" data-id="${id}"`})}
    ${actionOption({icon:'spark',title:'Próximo hueco',sub:`${formatDate(gap,true)} · con margen`,attrs:`data-snooze-choice="gap" data-id="${id}"`})}
    ${actionOption({icon:'calendar',title:'Elegir fecha',sub:'Decidirlo manualmente.',attrs:`data-snooze-choice="date" data-id="${id}"`})}
  </div>`);
  setTimeout(()=>els.actionSheetContent.querySelectorAll('[data-snooze-reason]').forEach(b=>b.classList.toggle('selected',b.dataset.snoozeReason===state.pendingSnoozeReason)),0);
}
function showDatePickerForSnooze(id){const task=state.tasks.find(t=>t.id===id);if(!task)return;showActionSheet(`${sheetHeader('Elegir fecha','¿Cuándo encaja mejor?')}<label class="field"><span>Nueva fecha planificada</span><input id="customSnoozeDate" type="date" value="${task.scheduledDate||addDays(todayISO(),1)}" min="${todayISO()}" /></label><div class="sheet-actions"><button class="ghost-btn" data-close-action>Cancelar</button><button class="primary-btn" data-confirm-custom-snooze="${id}">Mover</button></div>`);}
function openMove(id){const task=findTask(id);if(!task)return;showActionSheet(`${sheetHeader('Cambiar área',task.title)}<div class="action-list">${state.settings.areas.map(a=>actionOption({icon:'folder',title:a.name,end:areaOf(task).id===a.id?'Actual':'',attrs:`data-move-area="${a.id}" data-id="${id}"`})).join('')}</div>`);}
function openSplit(id){const task=state.tasks.find(t=>t.id===id);if(!task)return;showActionSheet(`${sheetHeader('Dividir tarea',task.title)}<p class="action-meta">Entre 2 y 4 pasos. La duración total de la tarea no cambia.</p><div class="split-inputs"><input class="split-part" placeholder="Paso 1"><input class="split-part" placeholder="Paso 2"><input class="split-part" placeholder="Paso 3 (opcional)"><input class="split-part" placeholder="Paso 4 (opcional)"></div><div class="sheet-actions"><button class="ghost-btn" data-close-action>Cancelar</button><button class="primary-btn" data-confirm-split="${id}">Crear pasos</button></div>`);}
function openMakeSpace(date=todayISO()) {
  const suggestions=getMoveSuggestions(date),current=getDayLoad(date);if(!suggestions.length){
    if(current.percent>100) showActionSheet(`${sheetHeader('Hazme hueco','No movería nada automáticamente')}<div class="action-summary">El día está al <strong>${current.percent}%</strong>, pero lo que queda tiene fecha límite o demasiada prioridad para moverlo sin preguntarte. Mejor revisarlo manualmente.</div><div class="sheet-actions"><button class="ghost-btn" data-close-action>Ahora no</button><button class="primary-btn" data-review-date="${date}">Revisar día</button></div>`);
    else toast('No hace falta liberar espacio ahora mismo.');
    return;
  }
  const moved=suggestions.reduce((s,x)=>s+effectiveTaskLoadMinutes(x.task),0),after=Math.round(((current.mental-moved)/current.capacity)*100);state.pendingSpaceSuggestions=suggestions.map(s=>({id:s.task.id,date:s.targetDate}));
  showActionSheet(`${sheetHeader('Hazme hueco','Más aire, sin tocar fechas límite')}<div class="space-visual"><div class="space-load"><span>Hoy</span><strong>${current.percent}%</strong></div><span class="space-arrow">${ICON('arrow-right')}</span><div class="space-load"><span>Después</span><strong>${after}%</strong></div></div>${suggestions.map(({task,targetDate})=>`<div class="space-card"><div><strong>${escapeHTML(task.title)}</strong><span>${formatMinutes(task.duration)} · ${escapeHTML(areaOf(task).name)}</span></div><em>→ ${formatDate(targetDate)}</em></div>`).join('')}<div class="sheet-actions"><button class="ghost-btn" data-close-action>No mover</button><button class="primary-btn" data-confirm-space>Aceptar</button></div>`);
}
function openDayClose(){const done=completedToday().length,pending=tasksOn(todayISO()),next=nextWorkingDay(),nextLabel=dayShiftLabel(next).toLowerCase(),tomorrow=getDayLoad(next);showActionSheet(`${sheetHeader('Cierre del día','30 segundos y listo')}<div class="action-summary">✓ ${done} completadas · ${pending.length} pendientes · ${waitingTasks().length} en espera · ${nextLabel} ${tomorrow.percent}%</div><div class="action-list">${actionOption({icon:'arrow-right',title:nextLabel==='mañana'?'Pasar a mañana':`Pasar al ${nextLabel}`,attrs:'data-day-close="tomorrow"'})}${actionOption({icon:'spark',title:'Buscar hueco',sub:'Repartir con margen.',attrs:'data-day-close="gaps"'})}${actionOption({icon:'archive',title:'Archivar',attrs:'data-day-close="archive"'})}</div>`);}
function openTomorrowReview(){state.lowEnergyMode=false;const date=nextWorkingDay();state.calendarSelectedDate=date;state.calendarCursor=startOfMonth(parseISODate(date));state.route='calendar';closeActionSheet();render();}
function openOverdueReview(){document.body.classList.add('home-results-open');state.quickMode='overdue';const tasks=getImportantTasks();els.smartResultsTitle.textContent='Lo que conviene resolver primero';renderSmartList(tasks);els.smartResults.hidden=false;setTimeout(()=>els.smartResults.scrollIntoView({behavior:reduceMotion()?'auto':'smooth',block:'nearest'}),0);}

function hideUndo(){clearTimeout(state.undoTimer);state.undoTimer=null;state.undoStack=[];state.undo=null;els.undoBar.hidden=true;els.undoBar.classList.remove('show');}
function armUndoTimer(){clearTimeout(state.undoTimer);if(!state.undoStack?.length)return;const item=state.undoStack.at(-1);const remaining=Math.max(250,Number(item.expiresAt||0)-Date.now());state.undoTimer=setTimeout(hideUndo,remaining);}
function pauseUndoTimer(){if(!state.undoStack?.length)return;clearTimeout(state.undoTimer);state.undoTimer=null;const item=state.undoStack.at(-1);item.expiresAt=Math.max(item.expiresAt,Date.now()+1800);}
function resumeUndoTimer(){if(!state.undoStack?.length)return;const item=state.undoStack.at(-1);item.expiresAt=Date.now()+1800;armUndoTimer();}
/* Deshacer restaura solo las tareas que cambió esa acción. Restaurar la lista entera borraría
   lo que hubiera llegado de otro dispositivo en esos segundos. */
function pushUndo(label,snapshot){
  const before=new Map(snapshot.map(t=>[t.id,t])),now=new Map(state.tasks.map(t=>[t.id,t])),changes=[];
  for(const id of new Set([...before.keys(),...now.keys()])){const a=before.get(id)||null,b=now.get(id);if(!a||!b||taskHash(a)!==taskHash(b))changes.push([id,a]);}
  const item={changes,label,expiresAt:Date.now()+UNDO_TIMEOUT_MS};state.undoStack=state.undoStack.filter(x=>x.expiresAt>Date.now()).slice(-4);state.undoStack.push(item);state.undo=item;
  els.undoText.textContent=`${label}${state.undoStack.length>1?` · ${state.undoStack.length} acciones`:''}`;els.undoBar.hidden=false;requestAnimationFrame(()=>els.undoBar.classList.add('show'));armUndoTimer();
}
function mutateWithUndo(label,mutator,{haptic=true,lockKey=''}={}){const key=lockKey||`mutate:${label}`;if(isActionLocked(key))return;const snapshot=deepClone(state.tasks);try{mutator();touchChangedTasks(snapshot);saveAll();render();pushUndo(label,snapshot);if(haptic)buzz(9);maybeCelebrateFocus();}finally{setTimeout(()=>releaseActionLock(key),ACTION_LOCK_MS);}}
function animatedMutation(id,type,label,mutator){if(isActionLocked(`task:${id}`))return;const rows=[...document.querySelectorAll(`[data-task-id="${CSS.escape(id)}"]`)];rows.forEach(r=>r.classList.add(type));const delay=reduceMotion()?0:145;setTimeout(()=>{releaseActionLock(`task:${id}`);mutateWithUndo(label,mutator,{lockKey:`mutate-task:${id}`});},delay);}
function undoLast(){const item=state.undoStack?.pop();if(!item)return;const now=new Date().toISOString();for(const [id,before] of item.changes){const i=state.tasks.findIndex(t=>t.id===id);if(!before){if(i>=0)state.tasks.splice(i,1);}else{const task=normalizeTask({...before,modifiedAt:now});if(i>=0)state.tasks[i]=task;else state.tasks.push(task);}}state.undo=state.undoStack.at(-1)||null;if(!state.undoStack.length)hideUndo();else{els.undoText.textContent=`${state.undo.label} · ${state.undoStack.length} acciones`;armUndoTimer();}saveAll();render();toast('Acción deshecha.');}
function touchChangedTasks(before=[]){const old=new Map(before.map(t=>[t.id,JSON.stringify(t)])),now=new Date().toISOString();state.tasks.forEach(t=>{if(!old.has(t.id)||old.get(t.id)!==JSON.stringify(t))t.modifiedAt=now;});}
function buzz(ms=8){if(state.settings.haptics&&navigator.vibrate)navigator.vibrate(ms);}
function recordGestureUse(){state.ui.gestureUses=Math.min(3,Number(state.ui.gestureUses||0)+1);saveUI();}

function completeTask(id,{actualMinutes=null,skipDurationPrompt=false}={}){
  const task=state.tasks.find(t=>t.id===id);if(!task||task.completedAt)return;
  if(isActionLocked(`complete:${id}`))return;
  setTimeout(()=>releaseActionLock(`complete:${id}`),ACTION_LOCK_MS);
  const pending=(task.subtasks||[]).filter(s=>!s.completedAt);
  if(pending.length){
    const snapshot=deepClone(state.tasks),step=pending[0];step.completedAt=new Date().toISOString();appendTaskHistory(task,'step-completed');touchChangedTasks(snapshot);saveAll();render();pushUndo(`Paso ${task.subtasks.length-pending.length+1} de ${task.subtasks.length}`,snapshot);buzz(7);
    if(pending.length>1)return;
    // El último toque completa el último paso y continúa con el cierre de la tarea.
  }
  if(actualMinutes==null&&task.duration==null&&!skipDurationPrompt&&!task.startedAt&&!trackedMinutes(task)){releaseActionLock(`complete:${id}`);openActualDurationPrompt(id);return;}
  animatedMutation(id,'completing','Tarea completada',()=>{
    transitionTask(task,'done');
    const actual=Math.round(Number(actualMinutes)||trackedMinutes(task));
    if(actual>0){task.actualDuration=actual;recordDurationSample(task,actual);state.learning.actualSessions=[...(state.learning.actualSessions||[]),{taskId:task.id,area:task.area,minutes:actual,at:new Date().toISOString()}].slice(-120);}
    appendTaskHistory(task,'completed');recordCompletionRhythm(task);
    clearActiveNow(id);advanceRecurrence(task);
  });
}
function openActualDurationPrompt(id){
  const task=state.tasks.find(t=>t.id===id);if(!task)return;const last=Math.max(1,Math.round(Number(state.learning.lastActualDuration||0)));const presets=[5,10,15,30,45,60];if(last&&!presets.includes(last))presets.unshift(last);
  showActionSheet(`${sheetHeader('Tiempo real','¿Cuánto te llevó?')}<p class="action-summary">${escapeHTML(task.title)}</p><div class="duration-presets">${presets.slice(0,7).map(m=>`<button type="button" data-actual-duration="${m}" data-id="${id}">${formatMinutes(m)}</button>`).join('')}</div><label class="field"><span>Otro tiempo (minutos)</span><input id="actualDurationCustom" type="number" inputmode="numeric" min="1" max="720" placeholder="Ej. 25"></label><div class="sheet-actions"><button type="button" class="ghost-btn" data-complete-without-duration="${id}">Omitir</button><button type="button" class="primary-btn" data-actual-duration-custom="${id}">Guardar y completar</button></div>`);
}
function recordDurationSample(task,actual){if(!Number.isFinite(actual)||actual<=0||actual>720)return;state.learning.durationSamples=(state.learning.durationSamples||[]).slice(-79);state.learning.durationSamples.push({estimated:task.duration==null?null:Number(task.duration),actual,area:task.area,date:todayISO(),anomalous:isAnomalousDay(todayISO())});state.learning.lastActualDuration=actual;saveLearning();}
function recordCompletionRhythm(task){const key=task.area||'work',map=state.learning.completionHours;map[key]=[...(map[key]||[]).slice(-19),new Date().getHours()];saveLearning();}

function advanceRecurrence(task){
  if(task.recurrence==='none')return;
  const base=task.scheduledDate||todayISO(),next=task.recurrence==='flex-weekly'?findFlexibleRecurrenceDate(task,base<todayISO()?todayISO():base):nextOccurrence(task.recurrence,base);
  let deadline='';if(task.deadline&&task.scheduledDate){const delta=Math.round((parseISODate(task.deadline)-parseISODate(task.scheduledDate))/86400000);deadline=addDays(next,delta);}
  const now=new Date().toISOString();
  state.tasks.push(createTask({...task,id:uid(),status:'todo',createdAt:now,modifiedAt:now,scheduledDate:next,deadline,completedAt:null,archivedAt:null,deletedAt:null,snoozeCount:0,startedAt:'',pausedAt:'',actualDuration:null,todayPriorityUntil:'',nonNegotiableDate:'',adaptationType:'',lastDecisionReason:'',sessions:[],history:[],subtasks:task.subtasks.map(s=>({id:uid(),title:s.title,completedAt:null}))}));
}
function applySnooze(id,date){const task=state.tasks.find(t=>t.id===id);if(!task)return;const reason=state.pendingSnoozeReason||'time';closeActionSheet();animatedMutation(id,'snoozing',`→ ${weekdayName(date)} · ${formatDate(date)}`,()=>{task.scheduledDate=date;task.snoozeCount+=1;task.lastDecisionReason=reason;task.adaptationType='userPostponed';if(task.status==='doing')transitionTask(task,'todo');clearActiveNow(id);state.learning.decisions=(state.learning.decisions||[]).slice(-79);state.learning.decisions.push({taskId:id,area:task.area,reason,hour:new Date().getHours(),date:todayISO()});saveLearning();});}
function archiveTask(id){const task=state.tasks.find(t=>t.id===id);if(!task)return;closeActionSheet();animatedMutation(id,'archiving','Tarea archivada',()=>{task.archivedAt=new Date().toISOString();});}
function deleteTask(id){const task=state.tasks.find(t=>t.id===id);if(!task)return;closeActionSheet();animatedMutation(id,'deleting','Tarea a la papelera',()=>{task.deletedAt=new Date().toISOString();appendTaskHistory(task,'deleted');});}
function confirmSplit(id){const task=state.tasks.find(t=>t.id===id);if(!task)return;const parts=[...els.actionSheetContent.querySelectorAll('.split-part')].map(i=>i.value.trim()).filter(Boolean);if(parts.length<2){toast('Escribe al menos dos pasos.');return;}mutateWithUndo('Tarea dividida',()=>{task.subtasks=parts.slice(0,4).map(title=>({id:uid(),title,completedAt:null}));});closeActionSheet();}
function confirmMakeSpace(){const moves=[...state.pendingSpaceSuggestions];if(!moves.length)return;mutateWithUndo('Día reorganizado',()=>moves.forEach(m=>{const t=state.tasks.find(x=>x.id===m.id);if(t){t.scheduledDate=m.date;t.adaptationType='systemReplanned';}}));state.pendingSpaceSuggestions=[];closeActionSheet();}
function applyDayClose(action){recordDayOutcomeSnapshot(todayISO());setDaySignal(todayISO(),'closed',true);state.ui.dayClosedDate=todayISO();recordAdaptationEvent('day-closed',{action});const pending=tasksOn(todayISO());mutateWithUndo('Cierre del día aplicado',()=>pending.forEach(task=>{if(task.nonNegotiableDate===todayISO())return;if(action==='tomorrow'){const tomorrow=nextWorkingDay();task.scheduledDate=getDayLoad(tomorrow,effectiveTaskLoadMinutes(task),task.id).percent<=95?tomorrow:findNextGap(task,tomorrow);task.lastDecisionReason='capacity';task.adaptationType='systemReplanned';}if(action==='gaps'){task.scheduledDate=findNextGap(task);task.lastDecisionReason='capacity';task.adaptationType='systemReplanned';}if(action==='archive')task.archivedAt=new Date().toISOString();}));closeActionSheet();}
function maybeCelebrateFocus(){const focus=getFocusTasks();if(focus.length===3&&focus.every(t=>t.completedAt)&&state.ui.celebratedDate!==todayISO()){state.ui.celebratedDate=todayISO();saveUI();setTimeout(()=>{els.focusProgress.classList.add('celebrate');buzz(18);toast('Tus 3, hechos ✓');setTimeout(()=>els.focusProgress.classList.remove('celebrate'),650);},190);}}

function contextFromTask(task){
  if(task.context)return task.context;
  const text=plainText(task.title);
  if(/visita|recoger|entregar|desplaz|presencial/.test(text))return 'out';
  if(/informe|analiz|revisar|document|planific|preparar/.test(text)||task.energy==='high')return 'focus';
  return 'admin';
}
function contextLabelForTask(task){return {admin:'Gestiones',focus:'Concentración',out:'Presencial'}[contextFromTask(task)];}
function buildSequence(minutes){const candidates=actionableTasks().filter(t=>!t.inbox&&predictedDuration(t)<=minutes).sort((a,b)=>taskScore(b)-taskScore(a));if(!candidates.length)return[];const anchor=contextLabelForTask(candidates[0]);let left=minutes;const seq=[];for(const t of candidates){const d=predictedDuration(t);if(d<=left&&(contextLabelForTask(t)===anchor||seq.length===0)){seq.push(t);left-=d;}if(seq.length>=5)break;}if(seq.length<2){for(const t of candidates){if(seq.includes(t))continue;const d=predictedDuration(t);if(d<=left){seq.push(t);left-=d;}if(seq.length>=4)break;}}return seq;}
function showQuickTime(minutes){document.body.classList.add('home-results-open');state.quickMode=`time-${minutes}`;const tasks=actionableTasks().filter(t=>!t.inbox&&predictedDuration(t)<=minutes).sort((a,b)=>taskScore(b)-taskScore(a)).slice(0,8);els.smartResultsTitle.textContent=`Lo mejor para ${minutes>=60?formatMinutes(minutes):`${minutes} min`}`;renderSmartList(tasks);const seq=buildSequence(minutes);state.sequenceCandidateIds=seq.map(t=>t.id);els.sequenceStartBtn.hidden=seq.length<2;if(seq.length>=2){const total=seq.reduce((s,t)=>s+predictedDuration(t),0),label=contextLabelForTask(seq[0]);els.contextGroupSummary.hidden=false;els.contextGroupSummary.textContent=`${seq.length} ${label.toLowerCase()} · ${formatMinutes(total)}`;}else els.contextGroupSummary.hidden=true;els.smartResults.hidden=false;setTimeout(()=>els.smartResults.scrollIntoView({behavior:reduceMotion()?'auto':'smooth',block:'nearest'}),0);}
function toggleLowEnergy(){state.lowEnergyMode=!getDaySignals(todayISO()).lowEnergy;state.ui.lowEnergyDate=state.lowEnergyMode?todayISO():'';setDaySignal(todayISO(),'lowEnergy',state.lowEnergyMode);recordAdaptationEvent(state.lowEnergyMode?'low-energy-on':'low-energy-off');renderHome();renderContextIsland();if(state.lowEnergyMode){document.body.classList.add('home-results-open');state.quickMode='low-energy';const tasks=actionableTasks().filter(t=>t.energy==='low'||(t.energy==='normal'&&predictedDuration(t)<=25)).sort((a,b)=>taskScore(b)-taskScore(a)).slice(0,8);els.smartResultsTitle.textContent='Poco esfuerzo, buen avance';renderSmartList(tasks);els.smartResults.hidden=false;}else{els.smartResults.hidden=true;state.quickMode=null;document.body.classList.remove('home-results-open');}}
function closeSmartResults(){state.quickMode=null;state.sequenceCandidateIds=[];els.sequenceStartBtn.hidden=true;els.contextGroupSummary.hidden=true;els.smartResults.hidden=true;document.body.classList.remove('home-results-open');}
function openNowMode(taskId=null,queue=null){
  let task=taskId?state.tasks.find(t=>t.id===taskId):state.ui.activeNowTaskId?state.tasks.find(t=>t.id===state.ui.activeNowTaskId):getNextBestAction();
  if(!task||task.completedAt||task.archivedAt){task=getNextBestAction();}
  if(!task){toast('No hay una siguiente tarea clara ahora mismo.');return;}
  state.nowQueue=Array.isArray(queue)?queue.filter(id=>id!==task.id):state.nowQueue||[];
  // Al cambiar de tarea se cierra el cronómetro de la anterior; si no, heredaría su tiempo.
  const now=new Date().toISOString(),previous=findTask(state.ui.activeNowTaskId);if(previous&&previous!==task)stopTimer(previous,now);
  state.nowTaskId=task.id;state.ui.activeNowTaskId=task.id;if(task.status!=='doing')transitionTask(task,'doing',{now});task.pausedAt='';if(!task.startedAt)task.startedAt=now;task.modifiedAt=now;saveAll();render();
  
  els.nowTaskTitle.textContent=task.title;const predicted=predictedDuration(task);els.nowTaskMeta.textContent=task.duration==null?`Sin tiempo estimado · ${areaOf(task).name}`:`${formatMinutes(predicted)}${predicted!==task.duration?` estimados · tú pusiste ${formatMinutes(task.duration)}`:''} · ${areaOf(task).name}`;els.nowNextBtn.hidden=!state.nowQueue.length;openSheet(els.nowMode);
}
function pauseNowMode(){
  if(state.nowTaskId){
    const task=state.tasks.find(t=>t.id===state.nowTaskId);
    if(task){const now=new Date().toISOString();stopTimer(task,now);task.pausedAt=now;task.modifiedAt=now;appendTaskHistory(task,'paused');}
    state.ui.activeNowTaskId=state.nowTaskId;saveUI();saveAll();
  }
  closeSheet(els.nowMode);state.nowTaskId=null;toast('Pausada. Puedes continuar después.');
}
function nextNowTask(){const current=findTask(state.nowTaskId),nextId=state.nowQueue.shift();if(current){transitionTask(current,'todo');current.modifiedAt=new Date().toISOString();}state.ui.activeNowTaskId='';saveAll();render();closeNowMode();if(nextId)setTimeout(()=>openNowMode(nextId,state.nowQueue),320);}
function closeNowMode(){closeSheet(els.nowMode);state.nowTaskId=null;}


function openSettings(group){
  const st=state.settings;
  els.settingsName.value=st.name;ensureSelectOption(els.settingsCapacity,st.dailyCapacity);els.settingsCapacity.value=String(st.dailyCapacity);els.settingsWorkStart.value=st.workStart;els.settingsWorkEnd.value=st.workEnd;
  els.settingsTheme.value=st.theme;els.settingsDefaultProfile.value=st.defaultProfile;els.settingsBuffer.value=String(st.bufferPercent);els.settingsMaxHigh.value=String(st.maxHighPerDay);els.settingsAppearance.value=st.appearance;
  for(const [el,key] of SETTING_TOGGLES())el.checked=st[key];
  renderAreaEditor();updateLockUI();updateInstallStatus();updateNotificationsUI();updateSyncUI();
  els.settingsForm.dispatchEvent(new CustomEvent('settings:open',{detail:typeof group==='string'?group:''}));
  openSheet(els.settingsSheet);
}
function SETTING_TOGGLES(){return [[els.settingsHaptics,'haptics'],[els.settingsPrivacyMode,'privacyMode'],[els.settingsSensitiveGuard,'sensitiveGuard'],[els.settingsIntelligentMode,'intelligentMode'],[els.settingsWorkFreeWeekend,'workFreeWeekend']];}
function saveSettingsFromForm(){
  const start=els.settingsWorkStart.value,end=els.settingsWorkEnd.value;
  if(!start||!end||start>=end){toast('La jornada debe terminar después de empezar.');return false;}
  state.settings=normalizeSettings({...state.settings,name:els.settingsName.value,dailyCapacity:els.settingsCapacity.value,workStart:start,workEnd:end,theme:els.settingsTheme.value,defaultProfile:els.settingsDefaultProfile.value,bufferPercent:els.settingsBuffer.value,maxHighPerDay:els.settingsMaxHigh.value,appearance:els.settingsAppearance.value,...Object.fromEntries(SETTING_TOGGLES().map(([el,key])=>[key,el.checked]))});
  saveAll();return true;
}
function openResetAppConfirmation(){
  closeSheet(els.settingsSheet);
  showActionSheet(`${sheetHeader('Resetear aplicación','Empezar desde cero')}<div class="action-summary">Se borrará el historial completo de Organizador: tareas presentes, completadas, pasadas y futuras; papelera; aprendizaje de duraciones; decisiones; sesiones; calendario importado; ajustes, borradores, diagnóstico y memoria local. Si tienes una cuenta sincronizada, también se vaciarán las tareas y metadatos de Organizador en Firestore. Solo se conserva la cuenta de acceso.</div><div class="sheet-actions"><button class="ghost-btn" data-close-action>Cancelar</button><button class="primary-btn danger-btn" data-confirm-reset-app>Resetear todo</button></div>`);
}
async function resetApplicationMemory(){
  closeActionSheet();
  if(state.sync.user && !navigator.onLine){
    toast('Con una cuenta sincronizada necesitas conexión para resetear también Firebase.');
    return;
  }
  try{
    if(state.sync.user && state.sync.db){
      setSyncStatus('busy','Borrando tus datos sincronizados…');
      stopFirebaseListeners();
      const refs=userRefs(),docs=(await refs.tasks.get({source:'server'})).docs;
      for(let i=0;i<docs.length;i+=400){const batch=state.sync.db.batch();docs.slice(i,i+400).forEach(doc=>batch.delete(doc.ref));await batch.commit();}
      await refs.meta.delete();
    }
    clearLocalData();
    writeLocal('opi_migrated_v7_at',new Date().toISOString());

    state.tasks=[];
    state.settings=normalizeSettings({});
    state.ui=deepClone(DEFAULT_UI);
    state.externalEvents=[];
    state.route='home';
    state.taskFilter='open';
    state.calendarSelectedDate=todayISO();
    state.calendarCursor=startOfMonth(new Date());
    state.lowEnergyMode=false;
    state.quickMode=null;
    state.nowTaskId=null;
    state.nowQueue=[];
    state.learning=deepClone(DEFAULT_LEARNING);
    state.security={...DEFAULT_SECURITY};
    state.conflicts=[];
    state.pendingSpaceSuggestions=[];
    state.sequenceCandidateIds=[];
    state.planningSelection=new Set();
    state.derivedCache.clear();
    state.toastQueue=[];
    state.toastActive=null;
    state.googleAccessToken=null;
    hideUndo();

    saveSyncMeta({deviceId:state.sync.deviceId,userId:state.sync.user?.uid||'',lastSyncAt:''});
    if(state.sync.user){Object.assign(state.sync.base,{tasks:{},meta:''});state.sync.inFlight.clear();saveSyncBase();subscribeFirebaseRealtime();}
    saveAll();
    render();
    updateSyncUI();
    toast('Aplicación reseteada.');
  }catch(error){
    console.error('Reset app:',error);
    if(state.sync.user) subscribeFirebaseRealtime();
    setSyncStatus('error',firebaseErrorText(error));
    toast('No se pudo completar el reseteo.');
  }
}

function toggleTightDay(){const active=state.ui.tightDayDate!==todayISO();state.ui.tightDayDate=active?todayISO():'';setDaySignal(todayISO(),'tight',active);recordAdaptationEvent(active?'tight-day-on':'tight-day-off');saveUI();render();toast(active?'Capacidad de hoy reducida.':'Capacidad normal restaurada.');}
function openDayProfile(){const current=(state.ui.dayProfileDate===todayISO()?state.ui.dayProfile:state.settings.defaultProfile)||'normal';showActionSheet(`${sheetHeader('Perfil del día','¿Qué ritmo tiene hoy?')}<div class="profile-grid">${[['normal','Normal','Tu capacidad habitual'],['intense','Intenso','Algo más de margen'],['light','Ligero','Menos compromisos'],['rest','Descanso','Solo lo esencial']].map(([v,t,s])=>`<button class="${current===v?'selected':''}" data-day-profile="${v}"><strong>${t}</strong><span>${s}</span></button>`).join('')}</div>`,{variant:'profile-day-dialog'});}
function setDayProfile(profile){state.ui.dayProfileDate=todayISO();state.ui.dayProfile=profile;saveUI();closeActionSheet();render();}
function openRecoveryReview(){const r=getRecoverySummary();showActionSheet(`${sheetHeader('Volver sin agobios','Ordenar lo que quedó atrás')}<div class="action-summary"><strong>${r.important.length}</strong> siguen siendo importantes · <strong>${r.movable.length}</strong> pueden buscar hueco · <strong>${r.stale.length}</strong> quizá ya no tienen sentido.</div><div class="sheet-actions"><button class="ghost-btn" data-recovery-dismiss>Solo revisar</button><button class="primary-btn" data-recovery-apply>Repartir con margen</button></div>`);}
function applyRecovery(){const r=getRecoverySummary();mutateWithUndo('Pendientes reorganizados',()=>{r.movable.forEach(t=>{t.scheduledDate=findNextGap(t);t.lastDecisionReason='recovery';t.adaptationType='systemReplanned';});});state.ui.recoveryPendingDays=0;saveUI();closeActionSheet();}
function openStaleReview(){const tasks=getStaleTasks().slice(0,6);showActionSheet(`${sheetHeader('Tareas que envejecen','¿Siguen mereciendo espacio?')}<div class="action-list">${tasks.map(t=>actionOption({icon:'clock',title:t.title,sub:`${t.snoozeCount} aplazamientos · creada ${formatDate((t.createdAt||'').slice(0,10))}`,attrs:`data-stale-task="${t.id}"`})).join('')}</div>`);}
function openStaleTask(id){const t=state.tasks.find(x=>x.id===id);if(!t)return;showActionSheet(`${sheetHeader('Decidir',t.title)}<div class="action-list">${actionOption({icon:'check',title:'Sí, sigue importando',attrs:`data-stale-keep="${id}"`})}${actionOption({icon:'calendar',title:'Buscarle hueco',attrs:`data-stale-gap="${id}"`})}${actionOption({icon:'archive',title:'Algún día / archivar',attrs:`data-stale-archive="${id}"`})}</div>`);}
function openInboxReview(){const tasks=activeTasks().filter(t=>t.inbox).slice(0,10);showActionSheet(`${sheetHeader('Inbox invisible',`${tasks.length} cosas por colocar`)}<p class="action-meta">Decide solo cuándo; los detalles pueden esperar.</p><div class="action-list">${tasks.map(t=>`<div class="inbox-place-row"><strong>${escapeHTML(t.title)}</strong><div><button data-inbox-place="today" data-id="${t.id}">Hoy</button><button data-inbox-place="week" data-id="${t.id}">Semana</button><button data-inbox-place="later" data-id="${t.id}">Luego</button></div></div>`).join('')}</div>`);}
function placeInbox(id,where){const t=state.tasks.find(x=>x.id===id);if(!t)return;mutateWithUndo('Inbox organizado',()=>{t.inbox=false;t.scheduledDate=where==='today'?todayISO():where==='week'?findNextGap(t,addDays(todayISO(),1)):'';});const left=activeTasks().filter(x=>x.inbox);if(left.length)openInboxReview();else closeActionSheet();}
function openUniversalSearch(query=''){
  showActionSheet(`${sheetHeader('Buscar','Todo, sin filtros')}<label class="field"><input id="universalSearchInput" type="search" placeholder="Nº de ticket, viernes, en espera…" value="${escapeHTML(query)}" autocomplete="off" /></label><div class="search-results" id="universalSearchResults"></div>`);setTimeout(()=>{const input=document.getElementById('universalSearchInput');input?.focus();renderSearchResults(input?.value||'');},60);
}
function getSearchIndex(){const key=`search:${state.renderEpoch}`;if(state.derivedCache.has(key))return state.derivedCache.get(key);const rows=state.tasks.filter(t=>!t.archivedAt&&!t.deletedAt).map(t=>({task:t,text:plainText(`${t.title} ${areaOf(t).name} ${STATUS_LABELS[t.status]} ${t.waitingFor} ${t.scheduledDate} ${formatDate(t.scheduledDate,true)} ${t.project} ${t.outcome} ${contextLabelForTask(t)} ${PRIORITY_LABELS[t.priority]}`)}));state.derivedCache.set(key,rows);return rows;}
function stableTaskCompare(a,b){return taskScore(b)-taskScore(a)||String(a.scheduledDate||'9999').localeCompare(String(b.scheduledDate||'9999'))||String(a.createdAt||'').localeCompare(String(b.createdAt||''))||String(a.id).localeCompare(String(b.id));}
function renderSearchResults(query){
  const box=document.getElementById('universalSearchResults');if(!box)return;const words=plainText(query).split(/\s+/).filter(Boolean);
  const tasks=getSearchIndex().filter(row=>words.every(w=>row.text.includes(w))).map(row=>row.task).sort((a,b)=>Number(Boolean(a.completedAt))-Number(Boolean(b.completedAt))||taskScore(b)-taskScore(a)).slice(0,20);
  box.innerHTML=tasks.length?tasks.map(t=>`<button class="search-result" data-search-open="${t.id}"><strong>${escapeHTML(t.title)}</strong><span>${STATUS_LABELS[t.status]} · ${escapeHTML(areaOf(t).name)}${t.project?` · ${escapeHTML(t.project)}`:''} · ${t.scheduledDate?formatDate(t.scheduledDate):'sin fecha'}</span></button>`).join(''):'<div class="focus-empty">Sin resultados.</div>';
}
function openCommandPalette(){showActionSheet(`${sheetHeader('Comandos','Ir directo')}<div class="palette-grid"><button data-palette="task">+ Nueva tarea</button><button data-palette="search">⌕ Buscar</button><button data-palette="now">▶ Ahora</button><button data-palette="today">Hoy</button><button data-palette="planning">Planificar</button><button data-palette="trash">Papelera</button><button data-palette="flow">Flujo</button><button data-palette="waiting">En espera</button><button data-palette="close-day">Cerrar día</button></div>`);}
function exportBackup(){const payload={schemaVersion:DATA_SCHEMA_VERSION,appVersion:CACHE_VERSION,exportedAt:new Date().toISOString(),tasks:state.tasks,settings:state.settings,externalEvents:state.externalEvents,ui:{focus:state.ui.focus},learning:state.learning};const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`organizador-backup-${todayISO()}.json`;document.body.appendChild(a);a.click();const url=a.href;a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('Copia preparada.');}
async function previewBackup(file){
  if(file.size>20*1024*1024){toast('El archivo es demasiado grande para ser una copia.');return;}
  try{showBackupPreview(JSON.parse(await file.text()));}catch(error){logClientError('backup-import',error);toast('La copia no es válida.');}
}
function previewLocalBackup(index){const backup=loadLocalBackups()[index];if(backup)showBackupPreview(backup);}
function openLocalBackups(){
  const list=loadLocalBackups();
  showActionSheet(`${sheetHeader('Copias automáticas','Guardadas solo en este dispositivo')}<div class="action-list">${list.map((b,i)=>actionOption({icon:'restore',title:formatDateTime(b.at),sub:`${b.reason} · ${b.tasks.length} tareas`,attrs:`data-restore-backup="${i}"`})).join('')||'<div class="premium-empty">Todavía no hay copias.</div>'}</div>`);
}
function showBackupPreview(data){
  if(!Array.isArray(data?.tasks))throw new Error('Formato no válido');
  const now=new Date().toISOString(),incoming=data.tasks.filter(t=>t&&typeof t==='object').map(t=>normalizeTask(t,now)),current=new Map(state.tasks.map(t=>[t.id,t]));
  const fresh=incoming.filter(t=>!current.has(t.id)),newer=incoming.filter(t=>current.has(t.id)&&t.modifiedAt>current.get(t.id).modifiedAt),trashed=fresh.filter(t=>t.deletedAt).length;
  state.pendingBackup={data,incoming};
  showActionSheet(`${sheetHeader('Restauración segura','Nada se sobrescribe a ciegas')}<div class="action-summary"><strong>${fresh.length}</strong> nuevas${trashed?` (${trashed} a la papelera)`:''} · <strong>${newer.length}</strong> más recientes que las tuyas · el resto se queda como está.</div><div class="sheet-actions"><button class="ghost-btn" data-close-action>Cancelar</button><button class="primary-btn" data-confirm-backup>Combinar copia</button></div>`);
}
function confirmBackup(){
  const backup=state.pendingBackup;if(!backup)return;
  const snapshot=deepClone(state.tasks),map=new Map(state.tasks.map(t=>[t.id,t]));
  for(const t of backup.incoming){const current=map.get(t.id);if(!current||t.modifiedAt>current.modifiedAt)map.set(t.id,t);}
  state.tasks=[...map.values()];
  if(backup.data.settings){const areas=backup.data.settings.areas?normalizeAreas(backup.data.settings.areas):[],known=new Set(state.settings.areas.map(a=>a.id));state.settings=normalizeSettings({...state.settings,...backup.data.settings,areas:[...state.settings.areas,...areas.filter(a=>!known.has(a.id))]});}
  if(backup.data.externalEvents)state.externalEvents=normalizeEvents(backup.data.externalEvents);
  if(backup.data.learning)state.learning=normalizeLearning(backup.data.learning);
  state.pendingBackup=null;saveAll();render();pushUndo('Copia restaurada',snapshot);closeActionSheet();toast('Copia combinada.');
}
/* El PIN evita miradas, no cifra los datos: quien controle el equipo puede leerlos igualmente.
   PBKDF2 y la espera creciente solo encarecen probar combinaciones. */
const PIN_ITERATIONS=310000;
async function sha256(text){const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));return [...new Uint8Array(hash)].map(b=>b.toString(16).padStart(2,'0')).join('');}
async function derivePin(pin,salt,iterations){
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(pin),'PBKDF2',false,['deriveBits']);
  return bytesToB64url(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:b64urlToBytes(salt),iterations},key,256)));
}
async function storePin(pin){const pinSalt=bytesToB64url(crypto.getRandomValues(new Uint8Array(16)));state.security={...state.security,enabled:true,pinSalt,pinIterations:PIN_ITERATIONS,pinHash:await derivePin(pin,pinSalt,PIN_ITERATIONS),failedAttempts:0,lockedUntil:0};saveSecurity();}
function bytesToB64url(bytes){return btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
function b64urlToBytes(text){const b64=String(text||'').replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(String(text||'').length/4)*4,'=');return Uint8Array.from(atob(b64),c=>c.charCodeAt(0));}
async function setupBiometric(){
  if(!state.security.enabled){toast('Activa primero el PIN: es la alternativa si falla la biometría.');return;}
  if(!window.PublicKeyCredential||!navigator.credentials?.create){toast('La biometría web no está disponible aquí.');return;}
  try{
    const challenge=crypto.getRandomValues(new Uint8Array(32)),userId=crypto.getRandomValues(new Uint8Array(16));
    const credential=await navigator.credentials.create({publicKey:{challenge,rp:{name:'Organizador'},user:{id:userId,name:'local@organizador',displayName:'Organizador local'},pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required',residentKey:'preferred'},timeout:60000,attestation:'none'}});
    if(!credential?.rawId)throw new Error('Sin credencial');state.security.biometricCredentialId=bytesToB64url(new Uint8Array(credential.rawId));saveSecurity();updateLockUI();toast('Desbloqueo del dispositivo activado.');
  }catch(error){console.warn('Biometric setup',error);toast('No se pudo activar el desbloqueo del dispositivo.');}
}
async function unlockBiometric(){
  if(!state.security.biometricCredentialId||!navigator.credentials?.get)return false;
  try{const credential=await navigator.credentials.get({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),allowCredentials:[{id:b64urlToBytes(state.security.biometricCredentialId),type:'public-key'}],userVerification:'required',timeout:60000}});if(credential?.id===state.security.biometricCredentialId){hideLocalLock();return true;}}catch(error){console.warn('Biometric unlock',error);}return false;
}
function updateLockUI(){
  const {enabled,biometricCredentialId}=state.security;
  els.localLockStatus.textContent=enabled?'Activado en este dispositivo':'Desactivado';
  els.biometricStatus.textContent=biometricCredentialId?'Activado en este dispositivo':'Requiere PIN activado';
  els.localBiometricBtn.hidden=!biometricCredentialId;els.localLockPin.hidden=els.localUnlockBtn.hidden=!enabled;
}
function openLocalLockSetup(){if(state.security.enabled){showActionSheet(`${sheetHeader('Bloqueo local','Protección de este dispositivo')}<div class="action-summary">El PIN está activado solo en este dispositivo. No se sincroniza con Firebase.</div><div class="sheet-actions"><button class="ghost-btn" data-disable-lock>Desactivar</button><button class="primary-btn" data-change-lock>Cambiar PIN</button></div>`);}else showPinSetup();}
function showPinSetup(){showActionSheet(`${sheetHeader('Bloqueo local','Crear PIN')}<label class="field"><span>PIN de 4 a 6 cifras</span><input id="newLocalPin" type="password" inputmode="numeric" maxlength="6" autocomplete="off" /></label><div class="sheet-actions"><button class="ghost-btn" data-close-action>Cancelar</button><button class="primary-btn" data-save-pin>Activar</button></div>`);}
async function saveLocalPin(){const pin=document.getElementById('newLocalPin')?.value||'';if(!/^\d{4,6}$/.test(pin)){toast('Usa entre 4 y 6 cifras.');return;}await storePin(pin);closeActionSheet();toast('Bloqueo local activado.');}
function isLocked(){return !els.localLockScreen.hidden;}
function showLocalLock(){
  if((!state.security.enabled&&!state.security.biometricCredentialId)||isLocked())return;
  els.localLockPin.value='';els.localLockError.textContent='';updateLockUI();
  els.localLockScreen.hidden=false;els.localLockScreen.setAttribute('aria-hidden','false');
  // Lo de detrás queda fuera del alcance del teclado y de los lectores de pantalla.
  document.querySelectorAll('body > :not(#localLockScreen):not(script)').forEach(el=>{el.inert=true;});
  setTimeout(()=>{if(state.security.enabled)els.localLockPin.focus();if(state.security.biometricCredentialId)unlockBiometric();},120);
}
function hideLocalLock(){
  els.localLockScreen.hidden=true;els.localLockScreen.setAttribute('aria-hidden','true');els.localLockError.textContent='';
  document.querySelectorAll('body > :not(#localLockScreen):not(script)').forEach(el=>{el.inert=el.classList.contains('modal-layer')&&el.hidden;});
  if(state.security.failedAttempts){Object.assign(state.security,{failedAttempts:0,lockedUntil:0});saveSecurity();}
}
let unlocking=false;
async function unlockLocal(){
  const sec=state.security,wait=Math.ceil((sec.lockedUntil-Date.now())/1000);
  if(unlocking)return;
  if(wait>0){els.localLockError.textContent=`Demasiados intentos. Espera ${wait} s.`;return;}
  unlocking=true;
  try{
    const pin=els.localLockPin.value,ok=sec.pinSalt?await derivePin(pin,sec.pinSalt,sec.pinIterations)===sec.pinHash:await sha256(pin)===sec.pinHash;
    els.localLockPin.value='';
    if(ok){if(!sec.pinSalt)await storePin(pin);hideLocalLock();return;}
    sec.failedAttempts+=1;if(sec.failedAttempts>=5)sec.lockedUntil=Date.now()+Math.min(3600000,30000*2**(sec.failedAttempts-5));saveSecurity();
    els.localLockError.textContent=sec.lockedUntil>Date.now()?`PIN incorrecto. Espera ${Math.ceil((sec.lockedUntil-Date.now())/1000)} s.`:'PIN incorrecto';buzz(20);
  }finally{unlocking=false;}
}
function updateLastOpened(){const previous=state.ui.lastOpenedDate;const today=todayISO();if(previous&&previous<today){let days=0;for(let d=previous;d<today&&days<60;d=nextWorkingDay(d))days++;state.ui.recoveryPendingDays=days>=3?days:0;if(days>=3)setDaySignal(today,'absence',true);}state.ui.lastOpenedDate=today;state.ui.lastOpenedAt=new Date().toISOString();saveUI();}
function updateInstallStatus(){if(!els.installAppStatus)return;const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;if(standalone){els.installAppStatus.textContent='Ya está instalada';els.installAppBtn.disabled=true;}else if(state.installPrompt){els.installAppStatus.textContent='Instalar con un toque';els.installAppBtn.disabled=false;}else if(isIOS()){els.installAppStatus.textContent='Añadir a pantalla de inicio en Safari';els.installAppBtn.disabled=false;}else{els.installAppStatus.textContent='Disponible cuando el navegador lo permita';els.installAppBtn.disabled=false;}}
async function installPWA(){if(state.installPrompt){const prompt=state.installPrompt;state.installPrompt=null;await prompt.prompt();await prompt.userChoice;updateInstallStatus();return;}closeSheet(els.settingsSheet);if(isIOS()){showActionSheet(`${sheetHeader('Instalar en iPhone','Añadir a pantalla de inicio')}<div class="action-summary">En Safari: pulsa <strong>Compartir</strong> → <strong>Añadir a pantalla de inicio</strong>. iOS no permite lanzar ese cuadro automáticamente desde una web.</div><div class="sheet-actions"><button class="primary-btn" data-close-action>Entendido</button></div>`);}else{showActionSheet(`${sheetHeader('Instalar app','Tu navegador decide cuándo ofrecerla')}<div class="action-summary">La PWA ya incluye manifest, modo standalone y funcionamiento offline. Si el navegador no muestra instalación todavía, abre su menú y busca “Instalar aplicación”.</div><div class="sheet-actions"><button class="primary-btn" data-close-action>Entendido</button></div>`);}}

async function syncGoogleCalendar(){const clientId=window.OPI_CONFIG&&window.OPI_CONFIG.googleClientId;if(!clientId){closeSheet(els.settingsSheet);showActionSheet(`${sheetHeader('Google Calendar','Falta una configuración única')}<div class="action-summary">Añade tu OAuth Client ID en <strong>config.js</strong>, habilita Google Calendar API y autoriza tu URL de GitHub Pages como origen. Nunca añadas un client secret al repositorio.</div><div class="sheet-actions"><button class="primary-btn" data-close-action>Entendido</button></div>`);return;}try{els.googleSyncStatus.textContent='Conectando…';await loadGoogleIdentity();const token=await getGoogleToken(clientId);state.googleAccessToken=token;const events=await fetchGoogleEvents(token);state.externalEvents=[...state.externalEvents.filter(e=>e.source!=='google'),...events];saveAll();render();els.googleSyncStatus.textContent=`Sincronizado · ${events.length} eventos`;toast('Google Calendar sincronizado.');}catch(error){console.error(error);els.googleSyncStatus.textContent='No se pudo conectar';toast('No se pudo sincronizar Google Calendar.');}}
function loadGoogleIdentity(){if(window.google?.accounts?.oauth2)return Promise.resolve();return new Promise((resolve,reject)=>{const existing=document.querySelector('script[data-google-identity]');if(existing){existing.addEventListener('load',resolve,{once:true});existing.addEventListener('error',reject,{once:true});return;}const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;script.defer=true;script.dataset.googleIdentity='1';script.onload=resolve;script.onerror=reject;document.head.appendChild(script);});}
function getGoogleToken(clientId){return new Promise((resolve,reject)=>{const client=google.accounts.oauth2.initTokenClient({client_id:clientId,scope:'https://www.googleapis.com/auth/calendar.events.readonly',callback:r=>r.error?reject(new Error(r.error)):resolve(r.access_token),error_callback:reject});client.requestAccessToken({prompt:state.googleAccessToken?'':'consent'});});}
async function fetchGoogleEvents(token){const min=new Date();min.setDate(min.getDate()-31);const max=new Date();max.setDate(max.getDate()+120);const url=new URL('https://www.googleapis.com/calendar/v3/calendars/primary/events');url.searchParams.set('timeMin',min.toISOString());url.searchParams.set('timeMax',max.toISOString());url.searchParams.set('singleEvents','true');url.searchParams.set('orderBy','startTime');url.searchParams.set('maxResults','250');const response=await fetch(url,{headers:{Authorization:`Bearer ${token}`}});if(!response.ok)throw new Error(`Google Calendar ${response.status}`);const data=await response.json();return(data.items||[]).filter(e=>e.status!=='cancelled').map(googleEventToLocal).filter(Boolean);}
function googleEventToLocal(event){const startRaw=event.start?.dateTime||event.start?.date,endRaw=event.end?.dateTime||event.end?.date;if(!startRaw)return null;const allDay=Boolean(event.start?.date),start=allDay?parseISODate(startRaw.slice(0,10)):new Date(startRaw),end=endRaw?(allDay?parseISODate(endRaw.slice(0,10)):new Date(endRaw)):start,duration=allDay?0:Math.max(0,Math.round((end-start)/60000));return{id:`google-${event.id}`,source:'google',title:redactSensitive(event.summary||'Evento'),date:toISO(start),duration,start:event.start,end:event.end};}
function exportAppleICS(){const tasks=activeTasks().filter(t=>t.scheduledDate).sort((a,b)=>a.scheduledDate.localeCompare(b.scheduledDate)),lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Organizador//ES','CALSCALE:GREGORIAN'];tasks.forEach(task=>{const start=task.scheduledDate.replaceAll('-',''),summary=escapeICS(task.title);lines.push('BEGIN:VEVENT',`UID:${task.id}@opi`,`DTSTAMP:${utcStamp(new Date())}`,task.scheduledTime?`DTSTART:${start}T${task.scheduledTime.replace(':','')}00`:`DTSTART;VALUE=DATE:${start}`,task.scheduledTime?`DURATION:PT${predictedDuration(task)}M`:'DURATION:P1D',`SUMMARY:${summary}`,`DESCRIPTION:${escapeICS(`${areaOf(task).name} · ${PRIORITY_LABELS[task.priority]}`)}`,'END:VEVENT');});lines.push('END:VCALENDAR');const blob=new Blob([lines.join('\r\n')],{type:'text/calendar;charset=utf-8'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='organizador.ics';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);toast('Calendario .ics preparado.');}
function utcStamp(date){return date.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');}function escapeICS(value){return String(value).replace(/\\/g,'\\\\').replace(/\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');}
async function importICS(file){if(file.size>10*1024*1024){toast('El archivo es demasiado grande.');return;}const text=await file.text(),blocks=text.replace(/\r?\n[ \t]/g,'').split('BEGIN:VEVENT').slice(1).map(x=>x.split('END:VEVENT')[0]),imported=[];for(const block of blocks){const summary=getICSValue(block,'SUMMARY')||'Evento',startValue=getICSValue(block,'DTSTART'),endValue=getICSValue(block,'DTEND');if(!startValue)continue;const start=parseICSDate(startValue),end=endValue?parseICSDate(endValue):null;if(!start)continue;const allDay=/^\d{8}$/.test(startValue.trim()),duration=!allDay&&end?Math.max(0,Math.round((end-start)/60000)):0;imported.push({id:`ics-${uid()}`,source:'ics',title:redactSensitive(unescapeICS(summary)),date:toISO(start),duration,start:start.toISOString(),end:end?.toISOString()||null});}state.externalEvents=[...state.externalEvents.filter(e=>e.source!=='ics'),...imported];saveAll();render();toast(`${imported.length} eventos importados.`);}
function getICSValue(block,key){const line=block.split(/\r?\n/).find(l=>l.startsWith(key));return line?line.slice(line.indexOf(':')+1).trim():'';}function parseICSDate(value){const v=value.trim();if(/^\d{8}$/.test(v))return new Date(Number(v.slice(0,4)),Number(v.slice(4,6))-1,Number(v.slice(6,8)));const m=v.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/);if(!m)return null;const[,y,mo,d,h,min,s='0',z]=m;return z?new Date(Date.UTC(+y,+mo-1,+d,+h,+min,+s)):new Date(+y,+mo-1,+d,+h,+min,+s);}function unescapeICS(value){return value.replace(/\\n/gi,' ').replace(/\\,/g,',').replace(/\\;/g,';').replace(/\\\\/g,'\\');}

function toast(message,{duration=2800,type='info'}={}){
  state.toastQueue.push({message:String(message),duration,type});drainToastQueue();
}
function drainToastQueue(){
  if(state.toastActive||!state.toastQueue.length)return;const item=state.toastQueue.shift();state.toastActive=item;els.toast.textContent=item.message;els.toast.dataset.type=item.type;els.toast.classList.add('show');
  const close=()=>{els.toast.classList.remove('show');clearTimeout(item.timer);setTimeout(()=>{state.toastActive=null;drainToastQueue();},140);};item.close=close;item.timer=setTimeout(close,item.duration);
}
function pauseToast(){const t=state.toastActive;if(!t)return;clearTimeout(t.timer);t.timer=null;}
function resumeToast(){const t=state.toastActive;if(!t||t.timer)return;t.timer=setTimeout(t.close,1200);}
function escapeHTML(value){return String(value).replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#039;','"':'&quot;'}[c]));}

/* Interacción táctil robusta · v3.1.3
   - Un toque normal en una tarea abre acciones: ya no se suprime su click por error.
   - Los comandos críticos se ejecutan en pointerup (fiable en iOS) y click queda como respaldo.
   - La supresión se limita al click sintético de una tarea después de swipe/long-press; nunca bloquea toda la app. */
function suppressClicksFor(ms = 260) { state.suppressClickUntil = Math.max(state.suppressClickUntil || 0, performance.now() + ms); }
function clicksAreSuppressed() { return performance.now() < (state.suppressClickUntil || 0); }
function releaseSuppressedClicks() { state.suppressClickUntil = 0; }
function cancelActiveGesture() {
  if (!gesture) return;
  clearTimeout(gesture.timer);
  gesture.row?.classList.remove('swiping','show-complete','show-snooze');
  gesture.row?.querySelector('.swipe-content')?.style.removeProperty('transform');
  gesture = null;
}

let gesture=null;
function resetRevealed(except=null){document.querySelectorAll('.swipe-row.reveal-complete,.swipe-row.reveal-snooze').forEach(row=>{if(row!==except){row.classList.remove('reveal-complete','reveal-snooze');row.querySelector('.swipe-content')?.style.removeProperty('transform');}});}

document.addEventListener('pointerdown',event=>{
  const row=event.target.closest('.swipe-row');
  if(!row||row.classList.contains('is-done')||event.target.closest('button,input,select,textarea,a')){if(!row)resetRevealed();return;}
  resetRevealed(row);
  const id=row.dataset.taskId,startX=event.clientX,startY=event.clientY;
  gesture={row,id,startX,startY,dx:0,dy:0,moved:false,long:false,timer:null};
  gesture.timer=setTimeout(()=>{
    if(!gesture||gesture.moved)return;
    const taskId=gesture.id;
    gesture.long=true;
    buzz(7);
    openTaskActions(taskId);
    // openSheet limpia el gesto; volvemos a armar solo el bloqueo del click sintético de la fila.
    suppressClicksFor(520);
    state.modalIgnoreBackdropUntil=performance.now()+320;
  },480);
  row.classList.add('swiping');
});

document.addEventListener('pointermove',event=>{
  if(!gesture)return;
  gesture.dx=event.clientX-gesture.startX;gesture.dy=event.clientY-gesture.startY;
  if(Math.abs(gesture.dx)>8||Math.abs(gesture.dy)>8){gesture.moved=true;clearTimeout(gesture.timer);}
  if(Math.abs(gesture.dx)>Math.abs(gesture.dy)&&Math.abs(gesture.dx)>6){
    const x=Math.max(-130,Math.min(130,gesture.dx));
    const content=gesture.row.querySelector('.swipe-content');
    if(content) content.style.transform=`translateX(${x}px)`;
    gesture.row.classList.toggle('show-complete',x>0);gesture.row.classList.toggle('show-snooze',x<0);
  }
});

document.addEventListener('pointerup',event=>{
  if(!gesture)return;
  clearTimeout(gesture.timer);
  const {row,id,dx,dy,long}=gesture;
  row.classList.remove('swiping','show-complete','show-snooze');
  const content=row.querySelector('.swipe-content');
  const travel=Math.hypot(dx,dy);
  if(long){content?.style.removeProperty('transform');gesture=null;suppressClicksFor(360);return;}
  if(Math.abs(dx)>Math.abs(dy)&&Math.abs(dx)>=42){
    recordGestureUse();
    suppressClicksFor(320);
    if(dx>=110){content?.style.removeProperty('transform');completeTask(id);}
    else if(dx<=-110){content?.style.removeProperty('transform');openSnooze(id);}
    else if(dx>0){content?.style.removeProperty('transform');row.classList.add('reveal-complete');}
    else{content?.style.removeProperty('transform');row.classList.add('reveal-snooze');}
    gesture=null;
    return;
  }
  content?.style.removeProperty('transform');
  gesture=null;
  // Un toque real (sin scroll) abre acciones directamente en pointerup. Esto evita depender
  // del click sintético de Safari y corrige la zona de título marcada por el usuario.
  if(travel<10){
    openTaskActions(id);
    suppressClicksFor(320);
    state.modalIgnoreBackdropUntil=performance.now()+220;
  }
},{capture:false});

document.addEventListener('pointercancel',()=>{
  if(gesture){clearTimeout(gesture.timer);gesture.row.classList.remove('swiping','show-complete','show-snooze');gesture.row.querySelector('.swipe-content')?.style.removeProperty('transform');gesture=null;}
  // pointercancel no debe dejar un bloqueo global activo.
  releaseSuppressedClicks();
  state.ignorePointerUpPointerId=null;
},{capture:true});
window.addEventListener('blur',()=>{cancelActiveGesture();releaseSuppressedClicks();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelActiveGesture();releaseSuppressedClicks();}});
document.addEventListener('touchcancel',()=>{cancelActiveGesture();releaseSuppressedClicks();},{capture:true,passive:true});

const DIRECT_COMMAND_SELECTOR = [
  '[data-close-sheet]','[data-close-action]','[data-close-now]',
  '[data-action]','[data-swipe-complete]','[data-swipe-snooze]',
  '[data-snooze-choice]','[data-confirm-custom-snooze]','[data-confirm-split]','[data-confirm-space]',
  ...Object.keys(FLOW_COMMANDS).map(attr=>`[${attr}]`),'[data-move-area]','[data-review-date]','[data-day-close]','[data-confirm-reset-app]',
  '[data-snooze-reason]','[data-day-profile]','[data-week-plan-day]','[data-week-plan-add]','[data-week-plan-distribute]','[data-week-plan-open-studio]','[data-week-plan-finish]','[data-recovery-dismiss]','[data-recovery-apply]','[data-stale-task]','[data-stale-keep]','[data-stale-gap]','[data-stale-archive]','[data-inbox-place]','[data-search-open]','[data-palette]','[data-confirm-backup]','[data-disable-lock]','[data-change-lock]','[data-save-pin]','[data-conflict]','[data-smart-list]','[data-trash-restore]','[data-trash-empty]','[data-create-outcome]','[data-procrastination]','[data-task-history]','[data-actual-duration]','[data-actual-duration-custom]','[data-complete-without-duration]',
  '.row-more[data-open-task]'
].join(',');

function runDataCommand(target){
  if(!target)return false;
  if(runFlowCommand(target))return true;
  const close=target.closest?.('[data-close-sheet]');
  if(close){closeSheet(document.getElementById(close.dataset.closeSheet));return true;}
  if(target.closest?.('[data-close-action]')){closeActionSheet();return true;}
  if(target.closest?.('[data-close-now]')){closeNowMode();return true;}
  const weekDay=target.closest?.('[data-week-plan-day]');if(weekDay){state.ui.weekendPlanning={...(state.ui.weekendPlanning||{}),active:true,selectedDate:weekDay.dataset.weekPlanDay};saveUI();openWeekendPlanning();return true;}
  if(target.closest?.('[data-week-plan-add]')){const date=weekPlanningSelectedDate();closeActionSheet();setTimeout(()=>openTaskSheet({date}),60);return true;}
  if(target.closest?.('[data-week-plan-distribute]')){distributeUnscheduledToNextWeek();return true;}
  if(target.closest?.('[data-week-plan-open-studio]')){state.route='planning';closeActionSheet();render();return true;}
  if(target.closest?.('[data-week-plan-finish]')){state.ui.weekendPlanning={...(state.ui.weekendPlanning||{}),active:false};saveUI();closeActionSheet();render();toast('Semana preparada.');return true;}

  const action=target.closest?.('[data-action]');
  if(action){
    const {action:kind,id}=action.dataset;
    if(kind==='complete'){closeActionSheet();completeTask(id);}
    else if(kind==='edit'){closeActionSheet();setTimeout(()=>openTaskSheet({editId:id}),70);}
    else if(kind==='snooze')openSnooze(id);
    else if(kind==='split')openSplit(id);
    else if(kind==='move')openMove(id);
    else if(kind==='archive')archiveTask(id);
    else if(kind==='delete')deleteTask(id);
    return true;
  }
  const swipeComplete=target.closest?.('[data-swipe-complete]');if(swipeComplete){resetRevealed();completeTask(swipeComplete.dataset.swipeComplete);return true;}
  const swipeSnooze=target.closest?.('[data-swipe-snooze]');if(swipeSnooze){resetRevealed();openSnooze(swipeSnooze.dataset.swipeSnooze);return true;}
  const more=target.closest?.('.row-more[data-open-task]');if(more){openTaskActions(more.dataset.openTask);state.modalIgnoreBackdropUntil=performance.now()+180;return true;}
  const snooze=target.closest?.('[data-snooze-choice]');if(snooze){const task=state.tasks.find(t=>t.id===snooze.dataset.id);if(!task)return true;if(snooze.dataset.snoozeChoice==='tomorrow')applySnooze(task.id,nextWorkingDay());if(snooze.dataset.snoozeChoice==='gap')applySnooze(task.id,findNextGap(task));if(snooze.dataset.snoozeChoice==='date')showDatePickerForSnooze(task.id);return true;}
  const custom=target.closest?.('[data-confirm-custom-snooze]');if(custom){const date=document.getElementById('customSnoozeDate')?.value;if(date)applySnooze(custom.dataset.confirmCustomSnooze,date);return true;}
  const split=target.closest?.('[data-confirm-split]');if(split){confirmSplit(split.dataset.confirmSplit);return true;}
  if(target.closest?.('[data-confirm-space]')){confirmMakeSpace();return true;}
  const move=target.closest?.('[data-move-area]');if(move){const task=findTask(move.dataset.id),area=findArea(state.settings.areas,move.dataset.moveArea);if(task){mutateWithUndo(`Movida a ${area.name}`,()=>{task.area=area.id;});learnAreaHint(task);closeActionSheet();}return true;}
  const reviewDate=target.closest?.('[data-review-date]');if(reviewDate){state.lowEnergyMode=false;state.calendarSelectedDate=reviewDate.dataset.reviewDate;state.calendarCursor=startOfMonth(parseISODate(state.calendarSelectedDate));state.route='calendar';closeActionSheet();render();return true;}
  const dayClose=target.closest?.('[data-day-close]');if(dayClose){applyDayClose(dayClose.dataset.dayClose);return true;}
  if(target.closest?.('[data-confirm-reset-app]')){resetApplicationMemory();return true;}
  const reason=target.closest?.('[data-snooze-reason]');if(reason){state.pendingSnoozeReason=reason.dataset.snoozeReason;els.actionSheetContent.querySelectorAll('[data-snooze-reason]').forEach(b=>b.classList.toggle('selected',b===reason));return true;}
  const profile=target.closest?.('[data-day-profile]');if(profile){setDayProfile(profile.dataset.dayProfile);return true;}
  if(target.closest?.('[data-recovery-dismiss]')){state.ui.recoveryPendingDays=0;saveUI();closeActionSheet();render();return true;}
  if(target.closest?.('[data-recovery-apply]')){applyRecovery();return true;}
  const stale=target.closest?.('[data-stale-task]');if(stale){openStaleTask(stale.dataset.staleTask);return true;}
  const staleKeep=target.closest?.('[data-stale-keep]');if(staleKeep){const t=state.tasks.find(x=>x.id===staleKeep.dataset.staleKeep);if(t){mutateWithUndo('Tarea conservada',()=>{t.snoozeCount=0;t.createdAt=new Date().toISOString();});}closeActionSheet();return true;}
  const staleGap=target.closest?.('[data-stale-gap]');if(staleGap){const t=state.tasks.find(x=>x.id===staleGap.dataset.staleGap);if(t)applySnooze(t.id,findNextGap(t));return true;}
  const staleArchive=target.closest?.('[data-stale-archive]');if(staleArchive){archiveTask(staleArchive.dataset.staleArchive);return true;}
  const inbox=target.closest?.('[data-inbox-place]');if(inbox){placeInbox(inbox.dataset.id,inbox.dataset.inboxPlace);return true;}
  const sr=target.closest?.('[data-search-open]');if(sr){closeActionSheet();setTimeout(()=>openTaskActions(sr.dataset.searchOpen),40);return true;}
  const palette=target.closest?.('[data-palette]');if(palette){const p=palette.dataset.palette;closeActionSheet();if(p==='task')setTimeout(()=>openTaskSheet(),40);if(p==='search')setTimeout(()=>openUniversalSearch(),40);if(p==='now')setTimeout(()=>openNowMode(),40);if(p==='today')goTo('home');if(['flow','waiting','planning'].includes(p))goTo(p);if(p==='trash')setTimeout(openTrash,40);if(p==='close-day')setTimeout(openDayClose,40);return true;}
  if(target.closest?.('[data-confirm-backup]')){confirmBackup();return true;}
  if(target.closest?.('[data-disable-lock]')){state.security={...DEFAULT_SECURITY};saveSecurity();updateLockUI();closeActionSheet();toast('Bloqueo desactivado.');return true;}
  if(target.closest?.('[data-change-lock]')){showPinSetup();return true;}
  if(target.closest?.('[data-save-pin]')){saveLocalPin();return true;}
  const conflict=target.closest?.('[data-conflict]');if(conflict){resolveConflict(conflict.dataset.conflict);return true;}
  const smart=target.closest?.('[data-smart-list]');if(smart){openSmartList(smart.dataset.smartList);return true;}
  const restore=target.closest?.('[data-trash-restore]');if(restore){restoreTrashTask(restore.dataset.trashRestore);return true;}
  if(target.closest?.('[data-trash-empty]')){emptyTrash();return true;}
  if(target.closest?.('[data-create-outcome]')){createOutcomeFromSheet();return true;}
  const procrast=target.closest?.('[data-procrastination]');if(procrast){handleProcrastination(procrast.dataset.id,procrast.dataset.procrastination);return true;}
  const hist=target.closest?.('[data-task-history]');if(hist){openTaskHistory(hist.dataset.taskHistory);return true;}
  const dur=target.closest?.('[data-actual-duration]');if(dur){const id=dur.dataset.id,m=Number(dur.dataset.actualDuration);closeActionSheet();setTimeout(()=>completeTask(id,{actualMinutes:m,skipDurationPrompt:true}),190);return true;}
  const durCustom=target.closest?.('[data-actual-duration-custom]');if(durCustom){const m=Number(document.getElementById('actualDurationCustom')?.value);if(!Number.isFinite(m)||m<1){toast('Indica los minutos empleados.');return true;}const id=durCustom.dataset.actualDurationCustom;closeActionSheet();setTimeout(()=>completeTask(id,{actualMinutes:m,skipDurationPrompt:true}),190);return true;}
  const omit=target.closest?.('[data-complete-without-duration]');if(omit){const id=omit.dataset.completeWithoutDuration;closeActionSheet();setTimeout(()=>completeTask(id,{skipDurationPrompt:true}),190);return true;}
  return false;
}

/* iOS close guard: never remove a modal on pointerdown. The sheet stays above the
   underlying toolbar for the whole physical tap and closes only on pointerup. */
document.addEventListener('pointerdown',event=>{
  if(event.pointerType!=='mouse' && performance.now()<(state.blockClickThroughUntil||0) && !event.target.closest?.('.modal-layer.is-open,.now-mode.is-open')){
    event.preventDefault();event.stopPropagation();return;
  }
  const close=event.target.closest?.('[data-close-sheet],[data-close-action],[data-close-now]');
  if(!close)return;
  event.stopPropagation();
  close.__opiClosePointerId=event.pointerId;
},{capture:true});

document.addEventListener('pointerup',event=>{
  const close=event.target.closest?.('[data-close-sheet],[data-close-action],[data-close-now]');
  if(!close || close.__opiClosePointerId!==event.pointerId)return;
  event.preventDefault();event.stopImmediatePropagation();
  close.__opiClosePointerId=null;
  state.ignorePointerUpPointerId=event.pointerId;
  state.blockClickThroughUntil=performance.now()+850;
  suppressClicksFor(850);
  if(close.hasAttribute?.('data-close-action'))closeActionSheet();
  else if(close.hasAttribute?.('data-close-now'))closeNowMode();
  else closeSheet(document.getElementById(close.dataset.closeSheet));
  close.__opiPointerHandledUntil=performance.now()+900;
},{capture:true});

/* iOS ejecuta estos controles en pointerup. click queda como respaldo para teclado/VoiceOver. */
document.addEventListener('pointerup',event=>{
  // Si una hoja se cerró en pointerdown, bloqueamos este pointerup para que no caiga
  // sobre un control que estaba detrás (especialmente el botón ··· de una tarea en iOS).
  if(state.ignorePointerUpPointerId!=null && event.pointerId===state.ignorePointerUpPointerId){state.ignorePointerUpPointerId=null;event.preventDefault();event.stopPropagation();return;}
  const command=event.target.closest?.(DIRECT_COMMAND_SELECTOR);
  if(!command)return;
  // Evita que el mismo pointerup que abrió un modal mediante long-press lo cierre por el backdrop.
  if(command.classList?.contains('modal-backdrop') && performance.now()<(state.modalIgnoreBackdropUntil||0))return;
  event.preventDefault();event.stopPropagation();
  releaseSuppressedClicks();
  command.__opiPointerHandledUntil=performance.now()+650;
  runDataCommand(command);
},{capture:true});

/* FAB: toque = tarea; pulsación larga = tres accesos rápidos.
   Los accesos del menú se resuelven en pointerdown para iOS/PWA: después de una
   pulsación larga Safari puede no sintetizar un click fiable sobre el segundo toque. */
document.addEventListener('pointerdown',event=>{if(!els.fabMenu.hidden&&!event.target.closest?.('.fab-wrap')){els.fabMenu.hidden=true;els.fab.setAttribute('aria-expanded','false');state.fabLongPressed=false;cancelPendingFabPointer?.();}},{capture:true});
let fabTimer=null;
function cancelFabHold(){clearTimeout(fabTimer);fabTimer=null;els.fab.classList.remove('holding');}
els.fab.addEventListener('pointerdown',event=>{
  if(event.button!=null&&event.button!==0)return;
  state.fabLongPressed=false;
  els.fab.classList.add('holding');
  clearTimeout(fabTimer);
  fabTimer=setTimeout(()=>{
    state.fabLongPressed=true;
    els.fabMenu.hidden=false;
    els.fab.setAttribute('aria-expanded','true');
    buzz(8);
  },430);
});
els.fab.addEventListener('pointerup',()=>{
  const wasLong=state.fabLongPressed;
  cancelFabHold();
  if(!wasLong)openTaskSheet();
  else setTimeout(()=>{state.fabLongPressed=false;},180);
});
els.fab.addEventListener('pointercancel',cancelFabHold);
els.fab.addEventListener('lostpointercapture',cancelFabHold);

// Menú del FAB: armamos la opción en pointerdown y la ejecutamos en pointerup.
// En la 5.0.2 la acción se abría en pointerdown: en algunas PWA (especialmente
// Windows/Chromium) el pointerup del mismo toque podía caer sobre el backdrop
// recién creado y cerrarlo inmediatamente. Ejecutar al finalizar el gesto evita
// ese click-through sin volver a depender del click sintético de Safari iOS.
let pendingFabPointer=null;
els.fabMenu.addEventListener('pointerdown',event=>{
  const option=event.target.closest?.('[data-fab-action]');
  if(!option)return;
  if(event.button!=null&&event.button!==0)return;
  event.preventDefault();
  event.stopPropagation();
  pendingFabPointer={pointerId:event.pointerId,action:option.dataset.fabAction,option};
  option.classList.add('is-pressed');
},{capture:true});

els.fabMenu.addEventListener('pointerup',event=>{
  const option=event.target.closest?.('[data-fab-action]');
  const pending=pendingFabPointer;
  if(!pending || pending.pointerId!==event.pointerId)return;
  event.preventDefault();
  event.stopPropagation();
  pending.option?.classList.remove('is-pressed');
  pendingFabPointer=null;
  if(!option || option!==pending.option)return;
  option.__opiFabHandledUntil=performance.now()+800;
  state.blockClickThroughUntil=performance.now()+220;
  runFabAction(pending.action);
},{capture:true});

function cancelPendingFabPointer(event){
  if(!pendingFabPointer)return;
  if(event?.pointerId!=null && pendingFabPointer.pointerId!==event.pointerId)return;
  pendingFabPointer.option?.classList.remove('is-pressed');
  pendingFabPointer=null;
}
els.fabMenu.addEventListener('pointercancel',cancelPendingFabPointer,{capture:true});
els.fabMenu.addEventListener('lostpointercapture',cancelPendingFabPointer,{capture:true});

els.fabMenu.addEventListener('click',event=>{
  const option=event.target.closest?.('[data-fab-action]');
  if(!option)return;
  event.preventDefault();
  event.stopPropagation();
  if(performance.now()<(option.__opiFabHandledUntil||0))return;
  // Respaldo para teclado, VoiceOver y navegadores que no emitan Pointer Events.
  runFabAction(option.dataset.fabAction);
},{capture:true});

/* Eventos de interfaz delegados. */
document.addEventListener('click',event=>{
  if(event.pointerType!=='mouse' && performance.now()<(state.blockClickThroughUntil||0) && !event.target.closest?.('.modal-layer.is-open,.now-mode.is-open')){
    event.preventDefault();
    event.stopPropagation();
    return;
  }
  const command=event.target.closest?.(DIRECT_COMMAND_SELECTOR);
  if(command){
    if(command.classList?.contains('modal-backdrop') && performance.now()<(state.modalIgnoreBackdropUntil||0)){event.preventDefault();event.stopPropagation();return;}
    if(performance.now()<(command.__opiPointerHandledUntil||0)){event.preventDefault();event.stopPropagation();return;}
    if(runDataCommand(command)){event.preventDefault();event.stopPropagation();return;}
  }
  // La supresión se aplica únicamente a la fila de tarea tras un gesto. Nunca bloquea botones,
  // navegación ni controles de un panel abierto.
  if(clicksAreSuppressed() && event.target.closest?.('[data-open-task], .swipe-row')){event.preventDefault();event.stopPropagation();return;}

  const routeBtn=event.target.closest('[data-route]:not(body)');if(routeBtn){const nextRoute=routeBtn.dataset.route;if(nextRoute===state.route){return;}goTo(nextRoute);return;}
  const fabAction=event.target.closest('[data-fab-action]');if(fabAction){if(performance.now()<(fabAction.__opiFabHandledUntil||0))return;runFabAction(fabAction.dataset.fabAction);return;}
  if(!event.target.closest('.fab-wrap')){els.fabMenu.hidden=true;els.fab.setAttribute('aria-expanded','false');}
  const openTask=event.target.closest('[data-open-task]');if(openTask){openTaskActions(openTask.dataset.openTask);return;}
  const calendarDate=event.target.closest('[data-calendar-date]');if(calendarDate){state.calendarSelectedDate=calendarDate.dataset.calendarDate;state.calendarCursor=startOfMonth(parseISODate(state.calendarSelectedDate));renderCalendar();return;}
  const gap=event.target.closest('[data-gap-minutes]');if(gap){showQuickTime(Number(gap.dataset.gapMinutes));return;}
  const planDate=event.target.closest('[data-plan-date]');if(planDate&&!event.target.closest('[data-open-task]')){state.calendarSelectedDate=planDate.dataset.planDate;state.calendarCursor=startOfMonth(parseISODate(state.calendarSelectedDate));state.route='calendar';render();return;}
  const smartList=event.target.closest('[data-smart-list]');if(smartList){openSmartList(smartList.dataset.smartList);return;}
});

/* Cerrar con Escape también funciona con nuestras capas, sin depender de <dialog>. */
document.addEventListener('keydown',event=>{
  if(event.key==='Tab'){const open=topOpenOverlay();if(open){const f=getFocusable(open);if(f.length){const first=f[0],last=f.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}}return;}
  if(event.key!=='Escape')return;
  const open=topOpenOverlay();
  if(!open)return;
  event.preventDefault();
  if(open===els.actionSheet)closeActionSheet();else if(open===els.nowMode)closeNowMode();else closeSheet(open);
});

document.addEventListener('input',event=>{if(event.target?.id==='universalSearchInput'){clearTimeout(state.searchTimer);const value=event.target.value;state.searchTimer=setTimeout(()=>renderSearchResults(value),SEARCH_DEBOUNCE_MS);}if(event.target?.id==='taskTitle')saveTaskDraft();});

document.addEventListener('change',event=>{
  const sub=event.target.closest('[data-subtask-toggle]');if(sub){const task=state.tasks.find(t=>t.id===sub.dataset.taskId),st=task?.subtasks.find(s=>s.id===sub.dataset.subtaskToggle);if(task&&st){const snapshot=deepClone(state.tasks);st.completedAt=sub.checked?new Date().toISOString():null;task.modifiedAt=new Date().toISOString();saveAll();render();pushUndo('Paso actualizado',snapshot);setTimeout(()=>openTaskActions(task.id),80);}return;}
});

document.querySelectorAll('[data-task-filter]').forEach(btn=>btn.addEventListener('click',()=>{state.taskFilter=btn.dataset.taskFilter;document.querySelectorAll('[data-task-filter]').forEach(b=>b.classList.toggle('active',b===btn));renderFlow();}));
document.querySelectorAll('[data-choice-group] button').forEach(btn=>btn.addEventListener('click',()=>{const group=btn.closest('[data-choice-group]').dataset.choiceGroup;setChoice(group,btn.dataset.value);}));

document.getElementById('openWhatsNew').addEventListener('click',openWhatsNew);
document.getElementById('homeCalendarShortcut').addEventListener('click',()=>{state.lowEnergyMode=false;state.route='calendar';render();});
els.miniAgendaOpen.addEventListener('click',()=>{state.lowEnergyMode=false;state.route='calendar';render();});
document.getElementById('openSettingsSide').addEventListener('click',openSettings);
document.getElementById('openSettingsTop').addEventListener('click',openSettings);
els.startNextBtn.addEventListener('click',()=>openNowMode());
els.lowEnergyBtn.addEventListener('click',toggleLowEnergy);
els.tightDayBtn.addEventListener('click',toggleTightDay);
els.dayProfileBtn.addEventListener('click',openDayProfile);
els.sequenceStartBtn.addEventListener('click',()=>{const q=[...state.sequenceCandidateIds];if(!q.length)return;closeSmartResults();openNowMode(q.shift(),q);});
els.smartRecommendation.addEventListener('click',()=>{const type=els.smartRecommendation.dataset.recommendation;if(type==='space')openMakeSpace();else if(type==='tomorrow')openTomorrowReview();else if(type==='overdue')openOverdueReview();else if(type==='recovery')openRecoveryReview();else if(type==='stale')openStaleReview();else if(type==='inbox')openInboxReview();else if(type==='continue')openNowMode(state.ui.activeNowTaskId);});
document.getElementById('closeSmartResults').addEventListener('click',closeSmartResults);
els.contextIsland.addEventListener('click',()=>{if(state.islandLongPressed){state.islandLongPressed=false;return;}const action=els.contextIsland.dataset.islandAction;if(action==='space')openMakeSpace();else if(action==='close-day')openDayClose();else if(action==='gap')showQuickTime(Number(els.contextIsland.dataset.minutes||30));else if(action==='balance-week')applyWeekBalance();else openTaskSheet();});
els.undoBtn.addEventListener('click',undoLast);els.undoBar.addEventListener('pointerenter',pauseUndoTimer);els.undoBar.addEventListener('pointerleave',resumeUndoTimer);els.undoBar.addEventListener('pointerdown',pauseUndoTimer,{passive:true});els.undoBar.addEventListener('pointerup',resumeUndoTimer,{passive:true});els.toast.addEventListener('pointerenter',pauseToast);els.toast.addEventListener('pointerleave',resumeToast);

els.taskScheduledDate.addEventListener('change',()=>{updateCapacityPreview();saveTaskDraft();});els.taskDuration.addEventListener('change',()=>{updateCapacityPreview();saveTaskDraft();});els.taskArea.addEventListener('change',()=>{els.taskArea.dataset.touched='1';saveTaskDraft();});els.taskScheduledTime.addEventListener('change',saveTaskDraft);
els.taskForm.addEventListener('submit',event=>{
  event.preventDefault();const title=els.taskTitle.value.trim();if(!title)return;if(!passesSensitiveGuard(els.taskForm,[title,els.taskProject.value,els.taskOutcome.value]))return;if(isActionLocked('task-form-submit'))return;const submitBtn=els.taskForm.querySelector('[type="submit"]');if(submitBtn)submitBtn.disabled=true;setTimeout(()=>{releaseActionLock('task-form-submit');if(submitBtn)submitBtn.disabled=false;},650);
  const editId=els.taskEditId.value,existing=state.tasks.find(t=>t.id===editId),snapshot=deepClone(state.tasks);
  const data={title,area:els.taskArea.value,priority:els.taskPriority.value,energy:els.taskEnergy.value,scheduledDate:els.taskScheduledDate.value,scheduledTime:els.taskScheduledTime.value,deadline:els.taskDeadline.value,duration:els.taskDuration.value===''?null:Number(els.taskDuration.value),recurrence:els.taskRecurrence.value,todayPriorityUntil:els.taskTodayPriority.checked?todayISO():'',nonNegotiableDate:els.taskNonNegotiable.checked?todayISO():'',project:els.taskProject?.value.trim()||'',outcome:els.taskOutcome?.value.trim()||'',dependsOnId:els.taskDependsOn?.value||'',context:els.taskContext?.value||'',modifiedAt:new Date().toISOString()};
  if(data.nonNegotiableDate&&!existing&&activeTasks().filter(t=>t.nonNegotiableDate===todayISO()).length>=3){data.nonNegotiableDate='';toast('Máximo 3 no negociables al día.');}
  if(data.priority==='high'&&state.settings.intelligentMode){const high=tasksOn(data.scheduledDate||todayISO()).filter(t=>t.id!==editId&&t.priority==='high').length;if(high>=Number(state.settings.maxHighPerDay||2))toast('Ese día ya tiene varias tareas de prioridad alta.');}
  if(existing){const before=deepClone(existing);Object.assign(existing,normalizeTask({...existing,...data}));if(existing.area!==before.area)learnAreaHint(existing);appendTaskHistory(existing,'edited',before);}
  else {const created=createTask(data);appendTaskHistory(created,'created');state.tasks.push(created);learnAreaHint(created);considerTaskForFocus(created);}
  saveAll();clearTaskDraft();document.activeElement?.blur?.();cancelActiveGesture();releaseSuppressedClicks();closeSheet(els.taskSheet,{restoreFocus:false});render();pushUndo(existing?'Tarea actualizada':'Tarea creada',snapshot);
  const load=data.scheduledDate?getDayLoad(data.scheduledDate):null;toast(load&&load.percent>100?`Ese día queda al ${load.percent}%`:(existing?'Cambios guardados.':'Tarea guardada.'));
  if(!existing&&isWindowsPWA()&&isWeekendNow()&&state.ui.weekendPlanning?.active)setTimeout(openWeekendPlanning,90);
});
els.quickForm.addEventListener('submit',event=>{
  event.preventDefault();
  const parsed=parseNaturalTask(els.quickTaskInput.value,state.settings.areas);
  if(!parsed.title){toast('Escribe una tarea.');return;}
  if(!passesSensitiveGuard(els.quickForm,[els.quickTaskInput.value]))return;
  if(isActionLocked('quick-form-submit'))return;setTimeout(()=>releaseActionLock('quick-form-submit'),650);
  const snapshot=deepClone(state.tasks),{title,...fields}=parsed,structured=Object.keys(fields).length>0,weekend=isWindowsPWA()&&isWeekendNow()&&state.ui.weekendPlanning.active;
  const task=createTask({title,...fields,area:fields.area||suggestAreaForTitle(title)||selectedAreaId(),scheduledDate:fields.scheduledDate||(weekend?weekPlanningSelectedDate():structured?todayISO():''),inbox:!structured&&!weekend});
  appendTaskHistory(task,'created');state.tasks.push(task);learnAreaHint(task);considerTaskForFocus(task);saveAll();closeSheet(els.quickSheet);render();pushUndo('Tarea creada',snapshot);
  toast(task.inbox?'Guardada en Inbox.':'Entrada rápida creada.');if(weekend)setTimeout(openWeekendPlanning,320);
});
els.reminderForm.addEventListener('submit',event=>{event.preventDefault();if(isActionLocked('reminder-form-submit'))return;setTimeout(()=>releaseActionLock('reminder-form-submit'),650);const title=els.reminderTitle.value.trim();if(!title)return;if(!passesSensitiveGuard(els.reminderForm,[title])){releaseActionLock('reminder-form-submit');return;}const snapshot=deepClone(state.tasks);const reminder=createTask({title,kind:'reminder',area:els.reminderArea.value,priority:'medium',energy:'low',scheduledDate:els.reminderDate.value,scheduledTime:els.reminderTime.value,deadline:'',duration:5,recurrence:'none'});state.tasks.push(reminder);considerTaskForFocus(reminder);saveAll();closeSheet(els.reminderSheet);render();pushUndo('Recordatorio creado',snapshot);toast('Recordatorio guardado.');});

els.settingsForm.addEventListener('submit',event=>{event.preventDefault();if(!saveSettingsFromForm())return;closeSheet(els.settingsSheet);render();toast('Ajustes guardados.');});
if(els.taskAdvancedToggle)els.taskAdvancedToggle.addEventListener('click',()=>setTaskAdvanced(els.taskAdvancedFields.hidden));
if(els.taskDateCycle)els.taskDateCycle.addEventListener('click',cycleCompactDate);
if(els.taskPriorityCycle)els.taskPriorityCycle.addEventListener('click',cycleCompactPriority);
if(els.taskVoiceBtn)els.taskVoiceBtn.addEventListener('click',()=>startSpeechCapture(els.taskTitle));
if(els.taskHistoryBtn)els.taskHistoryBtn.addEventListener('click',()=>{const id=els.taskEditId.value;if(id){closeSheet(els.taskSheet);setTimeout(()=>openTaskHistory(id),40);}});
if(els.quickVoiceBtn)els.quickVoiceBtn.addEventListener('click',()=>startSpeechCapture(els.quickTaskInput));
els.taskTitle.addEventListener('input',()=>{
  if(els.taskEditId.value)return;
  applyAreaSuggestion();
  const parsed=parseNaturalTask(els.taskTitle.value,state.settings.areas);
  if(parsed.area)els.taskArea.value=parsed.area;
  if(parsed.duration){ensureSelectOption(els.taskDuration,parsed.duration);els.taskDuration.value=String(parsed.duration);}
  if(parsed.scheduledDate)els.taskScheduledDate.value=parsed.scheduledDate;if(parsed.scheduledTime)els.taskScheduledTime.value=parsed.scheduledTime;if(parsed.deadline)els.taskDeadline.value=parsed.deadline;
  if(parsed.priority)setChoice('priority',parsed.priority);if(parsed.energy)setChoice('energy',parsed.energy);if(parsed.recurrence)els.taskRecurrence.value=parsed.recurrence;if(parsed.project)els.taskProject.value=parsed.project;
  syncCompactTaskMeta();updateCapacityPreview();
});
els.taskScheduledDate.addEventListener('change',()=>{syncCompactTaskMeta();updateCapacityPreview();});els.taskDuration.addEventListener('change',updateCapacityPreview);
if(els.planningBalanceBtn)els.planningBalanceBtn.addEventListener('click',applyWeekBalance);
if(els.planningPrevWeekBtn)els.planningPrevWeekBtn.addEventListener('click',()=>shiftPlanningWeek(-1));
if(els.planningNextWeekBtn)els.planningNextWeekBtn.addEventListener('click',()=>shiftPlanningWeek(1));
if(els.planningThisWeekBtn)els.planningThisWeekBtn.addEventListener('click',resetPlanningWeek);
if(els.weekendPlanBtn)els.weekendPlanBtn.addEventListener('click',openWeekendPlanning);
if(els.planningCleanBtn)els.planningCleanBtn.addEventListener('click',()=>{const stale=getStaleTasks().slice(0,8);if(!stale.length){toast('No hay pendientes antiguos que limpiar.');return;}showActionSheet(`${sheetHeader('Limpieza inteligente','Menos deuda de tareas')}<div class="action-list">${stale.map(t=>actionOption({icon:'spark',title:t.title,sub:getProcrastinationStep(t)||'Revisar',attrs:`data-procrastination="split" data-id="${t.id}"`})).join('')}</div>`);});
if(els.newOutcomeBtn)els.newOutcomeBtn.addEventListener('click',openNewOutcome);
if(els.openTrashBtn)els.openTrashBtn.addEventListener('click',openTrash);
if(els.exportCsvBtn)els.exportCsvBtn.addEventListener('click',exportCSV);
if(els.autoBackupBtn)els.autoBackupBtn.addEventListener('click',makeAutoBackup);
document.getElementById('copyDiagnosticsBtn')?.addEventListener('click',copyDiagnostics);
els.resetAppBtn.addEventListener('click',openResetAppConfirmation);
els.exportBackupBtn.addEventListener('click',exportBackup);els.importBackupBtn.addEventListener('click',()=>els.backupFileInput.click());els.backupFileInput.addEventListener('change',async()=>{const f=els.backupFileInput.files?.[0];if(f)await previewBackup(f);els.backupFileInput.value='';});els.localLockBtn.addEventListener('click',openLocalLockSetup);els.localUnlockBtn.addEventListener('click',unlockLocal);els.localLockPin.addEventListener('keydown',e=>{if(e.key==='Enter')unlockLocal();});if(els.biometricSetupBtn)els.biometricSetupBtn.addEventListener('click',setupBiometric);if(els.localBiometricBtn)els.localBiometricBtn.addEventListener('click',unlockBiometric);
els.syncSignInBtn.addEventListener('click',signInSyncAccount);els.syncCreateBtn.addEventListener('click',createSyncAccount);els.syncResetBtn.addEventListener('click',resetSyncPassword);els.syncNowBtn.addEventListener('click',()=>pullCloudNow());els.syncSignOutBtn.addEventListener('click',openSignOut);
els.syncIssueBadge.addEventListener('click',openConflictReview);els.localBackupsBtn.addEventListener('click',openLocalBackups);els.notificationsBtn.addEventListener('click',enableNotifications);
// Intro en el formulario de cuenta debe entrar, no guardar los ajustes.
els.syncAuthPanel.addEventListener('keydown',event=>{if(event.key==='Enter'&&event.target.matches('input')){event.preventDefault();signInSyncAccount();}});
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',applyAppearance);
document.getElementById('googleSyncBtn').addEventListener('click',syncGoogleCalendar);document.getElementById('appleExportBtn').addEventListener('click',exportAppleICS);document.getElementById('icsImportBtn').addEventListener('click',()=>els.icsFileInput.click());els.icsFileInput.addEventListener('change',async()=>{const file=els.icsFileInput.files?.[0];if(file)await importICS(file);els.icsFileInput.value='';});els.installAppBtn.addEventListener('click',installPWA);

function selectCalendarDateFromControl(target){
  const control=target?.closest?.('[data-calendar-date]');if(!control)return false;
  const iso=control.dataset.calendarDate;if(!iso)return false;
  state.calendarSelectedDate=iso;state.calendarCursor=startOfMonth(parseISODate(iso));renderCalendar();return true;
}
[els.calendarWeekStrip,els.weekCapacityStrip,els.calendarGrid].filter(Boolean).forEach(root=>root.addEventListener('click',event=>{
  if(event.target.closest('[data-open-task]'))return;
  if(selectCalendarDateFromControl(event.target)){event.preventDefault();event.stopPropagation();}
},{capture:true}));

document.getElementById('calendarPrev').addEventListener('click',()=>{if(isMobile()){state.calendarSelectedDate=addDays(state.calendarSelectedDate,-7);state.calendarCursor=startOfMonth(parseISODate(state.calendarSelectedDate));}else state.calendarCursor=new Date(state.calendarCursor.getFullYear(),state.calendarCursor.getMonth()-1,1);renderCalendar();});
document.getElementById('calendarNext').addEventListener('click',()=>{if(isMobile()){state.calendarSelectedDate=addDays(state.calendarSelectedDate,7);state.calendarCursor=startOfMonth(parseISODate(state.calendarSelectedDate));}else state.calendarCursor=new Date(state.calendarCursor.getFullYear(),state.calendarCursor.getMonth()+1,1);renderCalendar();});
document.getElementById('calendarToday').addEventListener('click',()=>{state.calendarSelectedDate=todayISO();state.calendarCursor=startOfMonth(new Date());renderCalendar();});

els.nowCompleteBtn.addEventListener('click',()=>{const id=state.nowTaskId;if(!id)return;const next=state.nowQueue.shift();closeSheet(els.nowMode);state.nowTaskId=null;completeTask(id);if(next)setTimeout(()=>openNowMode(next,state.nowQueue),620);});els.nowPauseBtn.addEventListener('click',pauseNowMode);els.nowNextBtn.addEventListener('click',nextNowTask);els.nowSnoozeBtn.addEventListener('click',()=>{const id=state.nowTaskId;closeNowMode();if(id)setTimeout(()=>openSnooze(id),70);});els.nowMoreBtn.addEventListener('click',()=>{const id=state.nowTaskId;closeNowMode();if(id)setTimeout(()=>openTaskActions(id),70);});


window.addEventListener('popstate',event=>{const open=topOpenOverlay();if(open){event.preventDefault();if(open===els.actionSheet)closeActionSheet();else if(open===els.nowMode)closeNowMode();else closeSheet(open);}});

window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();state.installPrompt=event;updateInstallStatus();});window.addEventListener('appinstalled',()=>{state.installPrompt=null;toast('Organizador instalado.');updateInstallStatus();});

function updateKeyboardLockUI(){
  if(!els.keyboardLockBtn)return;const show=isWindowsPWA();els.keyboardLockBtn.hidden=!show;const locked=Boolean(state.ui.keyboardShortcutsLocked);els.keyboardLockBtn.classList.toggle('active',locked);els.keyboardLockBtn.setAttribute('aria-pressed',String(locked));els.keyboardLockBtn.title=locked?'Atajos bloqueados':'Bloquear atajos';els.keyboardLockBtn.setAttribute('aria-label',locked?'Activar atajos de teclado':'Bloquear atajos de teclado');
}
if(els.keyboardLockBtn)els.keyboardLockBtn.addEventListener('click',()=>{state.ui.keyboardShortcutsLocked=!state.ui.keyboardShortcutsLocked;saveUI();updateKeyboardLockUI();toast(state.ui.keyboardShortcutsLocked?'Atajos de teclado bloqueados.':'Atajos de teclado activados.');});
updateKeyboardLockUI();
/* Zoom intentionally locked for this installed-app experience. */
document.addEventListener('gesturestart',e=>e.preventDefault(),{passive:false});
document.addEventListener('dblclick',e=>{if(!e.target.closest('input,textarea,select'))e.preventDefault();},{passive:false});
window.addEventListener('wheel',e=>{if(e.ctrlKey)e.preventDefault();},{passive:false});
window.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&['+','-','=','0'].includes(e.key))e.preventDefault();},{capture:true});

/* Avisos mientras la app está abierta (en Windows, también minimizada). Una PWA sin servidor
   de push no puede avisar estando cerrada: por eso los pendientes se agrupan al volver. */
function notificationsAllowed(){return 'Notification'in window&&Notification.permission==='granted';}
function updateNotificationsUI(){
  const supported='Notification'in window;els.notificationsBtn.disabled=!supported||Notification.permission!=='default';
  els.notificationsStatus.textContent=!supported?'No disponibles en este navegador':{granted:'Activados',denied:'Bloqueados: cámbialo en los permisos del navegador',default:'Recordatorios y seguimientos, con la app abierta'}[Notification.permission];
}
async function enableNotifications(){await Notification.requestPermission();updateNotificationsUI();}
async function notify(title,body){
  buzz(20);toast(body?`🔔 ${title}: ${body}`:`🔔 ${title}`,{duration:5000});
  // Con el modo privacidad, los textos no salen al centro de notificaciones.
  if(!notificationsAllowed()||document.hasFocus())return;
  const options={body:state.settings.privacyMode?'':body,icon:'icons/icon-192-v313.png',tag:'organizador'};
  try{const reg=await navigator.serviceWorker?.getRegistration();if(reg)await reg.showNotification(state.settings.privacyMode?'Tienes un aviso':title,options);}catch(error){logClientError('notification',error);}
}
function checkReminders(){
  const today=todayISO(),now=new Date(),minutes=now.getHours()*60+now.getMinutes(),seen=state.ui.reminderNotified;
  for(const key of Object.keys(seen))if(seen[key]!==today)delete seen[key];
  const reminders=activeTasks().filter(t=>t.kind==='reminder'&&t.scheduledDate===today&&t.scheduledTime&&minutes>=parseTimeMinutes(t.scheduledTime)&&!seen[t.id]);
  const followUps=dueFollowUps().filter(t=>!seen[`w-${t.id}`]&&minutes>=parseTimeMinutes(state.settings.workStart));
  if(!reminders.length&&!followUps.length)return;
  reminders.forEach(t=>{seen[t.id]=today;});followUps.forEach(t=>{seen[`w-${t.id}`]=today;});saveUI();
  if(reminders.length)notify(reminders.length===1?'Recordatorio':`${reminders.length} recordatorios`,reminders.map(t=>t.title).join(' · ').slice(0,160));
  if(followUps.length)notify('Toca reclamar',followUps.map(t=>t.title).join(' · ').slice(0,160));
}
setInterval(checkReminders,30000);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state.settings.privacyMode){els.privacyCurtain.hidden=false;}else if(!document.hidden){els.privacyCurtain.hidden=true;checkReminders();showLocalLock();if(state.sync.user)pullCloudNow({silent:true}).catch(()=>{});}});
window.addEventListener('pageshow',()=>{const now=todayISO();if(state.ui.runtimeDate&&state.ui.runtimeDate!==now){state.ui.focus={date:'',ids:[]};state.calendarSelectedDate=now;state.derivedCache.clear();render();}state.ui.runtimeDate=now;saveUI();if(state.sync.user&&navigator.onLine)pullCloudNow({silent:true}).catch(()=>{});});

/* iOS/PWA: evita el menú nativo de copiar/pegar al mantener pulsado.
   No cancelamos pointerdown/touchstart para conservar foco, teclado y gestos propios. */
document.addEventListener('contextmenu', event => {
  if(event.target.closest?.('[data-no-contextmenu], .context-island, #fab')) event.preventDefault();
}, {capture:true});
document.addEventListener('dragstart', event => {
  if (!event.target.closest('input,textarea,select,.board-card')) event.preventDefault();
}, {capture:true});

/* El zoom del navegador/SO permanece disponible por accesibilidad. */
window.addEventListener('keydown',event=>{if(isLocked()||state.ui.keyboardShortcutsLocked||event.target.closest?.('input,textarea,select'))return;if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){event.preventDefault();openCommandPalette();return;}if(event.ctrlKey||event.metaKey||event.altKey||topOpenOverlay())return;if(event.key==='/'){event.preventDefault();openUniversalSearch();return;}if(event.key.toLowerCase()==='n'){event.preventDefault();openTaskSheet();return;}if(event.key.toLowerCase()==='a'){event.preventDefault();openNowMode();return;}if(event.key.toLowerCase()==='t'){event.preventDefault();goTo('home');return;}if(event.key.toLowerCase()==='f'){event.preventDefault();goTo('flow');return;}if(event.key.toLowerCase()==='e'){event.preventDefault();goTo('waiting');return;}});


let homePull=null,islandHold=null;
els.homeView.addEventListener('pointerdown',e=>{if(state.route!=='home'||e.pointerType==='mouse'||e.clientY>190||e.target.closest?.('.swipe-row,button,input'))return;homePull={y:e.clientY,dy:0};},{passive:true});
els.homeView.addEventListener('pointermove',e=>{if(homePull)homePull.dy=e.clientY-homePull.y;},{passive:true});
els.homeView.addEventListener('pointerup',()=>{if(homePull?.dy>70&&!document.querySelector('.modal-layer.is-open'))openUniversalSearch();homePull=null;},{passive:true});
els.contextIsland.addEventListener('pointerdown',()=>{islandHold=setTimeout(()=>{islandHold=null;state.islandLongPressed=true;openCommandPalette();buzz(8);},520);});
els.contextIsland.addEventListener('pointerup',()=>{if(islandHold){clearTimeout(islandHold);islandHold=null;}});els.contextIsland.addEventListener('pointercancel',()=>{if(islandHold)clearTimeout(islandHold);islandHold=null;});
window.addEventListener('online',()=>{updateSyncUI();if(isCloudConfigured()&&!state.sync.auth){initCloudSync();return;}if(state.sync.user)pullCloudNow({silent:true});});
window.addEventListener('offline',()=>{state.sync.fresh=false;updateSyncUI();});


if('serviceWorker' in navigator){window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js?v=7.0.0',{updateViaCache:'none'}).then(reg=>{reg.update().catch(()=>{});reg.addEventListener('updatefound',()=>{const worker=reg.installing;if(!worker)return;worker.addEventListener('statechange',()=>{if(worker.state==='installed'&&navigator.serviceWorker.controller)toast('Actualización preparada. Se aplicará al volver a abrir.',{duration:4200});});});}).catch(error=>{logClientError('service-worker',error);console.warn('Service worker:',error);}));}

function initCompactSettings(){
  const sheet=document.querySelector('.settings-sheet');
  const form=els.settingsForm;
  if(!sheet||!form||form.dataset.settings605==='1')return;
  form.dataset.settings605='1';

  // Settings behaves like a native settings hierarchy: a quiet index
  // first, then one focused detail page. Existing controls keep their IDs and
  // listeners; we only reorganize their DOM containers.
  const sections=[...form.querySelectorAll(':scope > .settings-section')];
  sections.forEach(section=>{section.classList.remove('settings-collapsible','is-open');section.querySelector('.settings-collapse-head')?.remove();section.hidden=true;});

  const header=form.querySelector(':scope > .sheet-header');
  if(header){
    const title=header.querySelector('h2'); if(title)title.textContent='Ajustes';
    const intro=header.querySelector('.settings-intro'); if(intro)intro.remove();
  }

  const areasSection=form.querySelector('.areas-settings-section');
  const actions=form.querySelector(':scope > .sheet-actions');
  const primary=form.querySelector('.settings-primary');
  const intelligence=form.querySelector('.premium-settings-section');
  const sync=form.querySelector('.sync-settings-section');
  const history=sections.find(x=>x.querySelector('#openTrashBtn'));
  const calendars=sections.find(x=>x.querySelector('#googleSyncBtn'));
  const install=sections.find(x=>x.querySelector('#installAppBtn'));
  const security=sections.find(x=>x.querySelector('#localLockBtn'));
  const data=sections.find(x=>x.querySelector('#exportBackupBtn'));
  const health=sections.find(x=>x.querySelector('#copyDiagnosticsBtn'));

  const takeControl=(id)=>{const el=document.getElementById(id);if(!el)return null;return el.closest('.field,.toggle-row')||el;};
  const appearanceNodes=[takeControl('settingsTheme'),takeControl('settingsAppearance')].filter(Boolean);
  const privacyNode=[takeControl('settingsSensitiveGuard'),takeControl('settingsPrivacyMode')];

  const index=document.createElement('div');index.className='settings-index';index.setAttribute('aria-label','Categorías de ajustes');
  const detail=document.createElement('div');detail.className='settings-detail';detail.hidden=true;
  const detailHead=document.createElement('div');detailHead.className='settings-detail-head';
  detailHead.innerHTML='<button type="button" class="settings-back" aria-label="Volver a Ajustes">‹ <span>Ajustes</span></button><div><span class="settings-detail-kicker"></span><h3 class="settings-detail-title"></h3></div>';
  const detailBody=document.createElement('div');detailBody.className='settings-detail-body';
  detail.append(detailHead,detailBody);

  const groups=[
    {id:'day',title:'Tu día',summary:()=>`${els.settingsWorkStart.value}–${els.settingsWorkEnd.value} · ${formatMinutes(Number(els.settingsCapacity.value))} · ${({normal:'Normal',intense:'Intenso',light:'Ligero',rest:'Descanso'})[els.settingsDefaultProfile?.value]||'Normal'}`,nodes:[primary,intelligence]},
    {id:'areas',title:'Áreas de trabajo',summary:()=>state.settings.areas.map(a=>a.name).join(' · '),nodes:[areasSection]},
    {id:'appearance',title:'Apariencia',summary:()=>({system:'Sistema',light:'Claro',dark:'Oscuro'})[els.settingsAppearance?.value]||'Sistema',nodes:appearanceNodes},
    {id:'sync',title:'Sincronización',summary:()=>state.sync?.user?'Firebase · Sincronizado':'Solo este dispositivo',nodes:[sync,calendars]},
    {id:'privacy',title:'Privacidad y seguridad',summary:()=>`${state.security.enabled?'Con PIN':'Sin PIN'} · Aviso de datos ${state.settings.sensitiveGuard?'activo':'apagado'}`,nodes:[...privacyNode,security]},
    {id:'data',title:'Datos y copias',summary:()=> 'Copias · Papelera · Restauración',nodes:[history,data]},
    {id:'app',title:'Aplicación',summary:()=> 'Instalación · Diagnóstico',nodes:[install,health]}
  ];

  // Remove empty legacy wrappers after controls that belong elsewhere have moved.
  const makeRow=g=>{const b=document.createElement('button');b.type='button';b.className='settings-index-row';b.dataset.settingsTarget=g.id;b.innerHTML=`<span class="settings-index-copy"><strong>${escapeHTML(g.title)}</strong><small></small></span><span class="settings-index-chevron" aria-hidden="true">›</span>`;return b;};
  groups.forEach(g=>index.appendChild(makeRow(g)));
  if(actions)form.insertBefore(index,actions); else form.appendChild(index);
  form.insertBefore(detail,actions||null);

  const refreshSummaries=()=>groups.forEach(g=>{const row=index.querySelector(`[data-settings-target="${g.id}"] small`);if(row)row.textContent=g.summary();});
  const openGroup=id=>{
    const g=groups.find(x=>x.id===id);if(!g)return;
    detailBody.replaceChildren();
    g.nodes.filter(Boolean).forEach(node=>{node.hidden=false;node.classList.add('settings-detail-section');detailBody.appendChild(node);});
    detail.querySelector('.settings-detail-kicker').textContent='AJUSTES';
    detail.querySelector('.settings-detail-title').textContent=g.title;
    index.hidden=true;detail.hidden=false;form.classList.add('settings-detail-open');
    detailBody.scrollTop=0;
  };
  const closeGroup=()=>{detail.hidden=true;index.hidden=false;form.classList.remove('settings-detail-open');refreshSummaries();form.scrollTop=0;};
  index.addEventListener('click',e=>{const row=e.target.closest('.settings-index-row');if(row)openGroup(row.dataset.settingsTarget);});
  detail.querySelector('.settings-back').addEventListener('click',closeGroup);
  form.addEventListener('change',refreshSummaries);
  form.addEventListener('settings:open',event=>{closeGroup();if(event.detail)openGroup(event.detail);});
}
function auditCapabilities(){
  if(els.taskVoiceBtn&&!('SpeechRecognition'in window)&&!('webkitSpeechRecognition'in window))els.taskVoiceBtn.hidden=true;
  if(els.quickVoiceBtn&&!('SpeechRecognition'in window)&&!('webkitSpeechRecognition'in window))els.quickVoiceBtn.hidden=true;
  if(els.biometricSetupBtn&&!(window.PublicKeyCredential&&navigator.credentials))els.biometricSetupBtn.hidden=true;
  if(els.localBiometricBtn&&!(window.PublicKeyCredential&&navigator.credentials))els.localBiometricBtn.hidden=true;
}
function syncVisualViewport(){const vv=window.visualViewport;if(!vv)return;document.documentElement.style.setProperty('--visual-vh',`${Math.round(vv.height)}px`);document.documentElement.style.setProperty('--keyboard-offset',`${Math.max(0,window.innerHeight-vv.height-vv.offsetTop)}px`);}
if(window.visualViewport){visualViewport.addEventListener('resize',syncVisualViewport,{passive:true});visualViewport.addEventListener('scroll',syncVisualViewport,{passive:true});syncVisualViewport();}

function processLaunchAction(){
  const u=new URL(location.href),action=u.searchParams.get('action');if(!action)return;
  const clean=location.pathname+(location.hash||'');history.replaceState({},'',clean);
  setTimeout(()=>{if(action==='new')openTaskSheet();else if(action==='now')openNowMode();else if(action==='search')openUniversalSearch();else if(action==='waiting')goTo('waiting');},350);
}
/* Arranque por pasos aislados: un fallo en uno se registra y no impide los demás.
   En 6.0.6 un error al montar Ajustes dejaba la app sin pintar y sin sincronizar. */
[showLocalLock,initCompactSettings,initFlowEvents,auditCapabilities,cleanupOldTrash,updateLastOpened,createWeeklySnapshot,()=>saveAll(),ensureDailyFocus,render,checkReminders,processShareTarget,processLaunchAction,initCloudSync].forEach(step=>{
  try{Promise.resolve(step()).catch(error=>logClientError(step.name||'boot',error));}
  catch(error){console.error(error);logClientError(step.name||'boot',error);}
});

/* iOS PWA: when the keyboard changes the visual viewport, keep the edited field reachable. */
document.addEventListener('focusin',event=>{
  if(!isIOS()||!event.target.closest?.('.modal-layer.is-open input,.modal-layer.is-open textarea,.modal-layer.is-open select'))return;
  setTimeout(()=>event.target.scrollIntoView?.({block:'center',behavior:reduceMotion()?'auto':'smooth'}),180);
});
