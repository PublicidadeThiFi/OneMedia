import test from 'node:test';import assert from 'node:assert/strict';
import {buildInitialPublication,existingGuidedPlan,initialPublicationEnabled,parseInitialPublicationReceipt,initialPublicationError} from '../src/lib/doohGuidedInitialPublicationContract.ts';
const id=n=>`${String(n).padStart(8,'0')}-1111-4111-8111-111111111111`;
const screen=id(1),player=id(2),playlist=id(3),draftId=id(4),schedule=id(5),version=id(6);
const draft={screenId:screen,playlistId:playlist,draftId,items:[{id:id(7),mediaVersionId:id(8),position:0,durationMs:10000,mediaName:'Imagem',mediaStatus:'READY'}]};
const plan={playlistVersionId:draftId,timezone:'UTC',startsAt:'2026-11-26T12:00:00Z',endsAt:'2026-11-28T12:00:00Z',weekdays:[],dailyStartMinute:null,dailyEndMinute:null};
test('capability is explicit and missing capability stays off',()=>{assert.equal(initialPublicationEnabled({enabled:true}),true);assert.equal(initialPublicationEnabled({enabled:'true'}),false);assert.equal(initialPublicationEnabled(null),false);});
test('immediate publication sends an intent, with no start calculated by the browser', () => {
  const immediate = JSON.parse(JSON.stringify(buildInitialPublication(draft, player, plan, {
    startImmediately: true, renewalMode: 'NONE',
  })));
  assert.equal(immediate.startImmediately, true);
  assert.equal('startsAt' in immediate, false);
  assert.equal(immediate.endsAt, plan.endsAt);
  const continuous = JSON.parse(JSON.stringify(buildInitialPublication(draft, player, plan, {
    startImmediately: true, renewalMode: 'CONTINUOUS',
  })));
  assert.equal('endsAt' in continuous, false);
});
test('exact review body retains item identity, duration, plan and target',()=>{const b=buildInitialPublication(draft,player,plan);assert.deepEqual(b.expectedItems,[{id:id(7),mediaVersionId:id(8),position:0,durationMs:10000}]);assert.equal(b.expectedPlayerId,player);assert.equal(b.confirmation,'PUBLICAR_PROGRAMACAO_GUIADA');assert.equal(b.playlistVersionId,draftId);});
test('unready content, missing target, empty draft and stale version fail closed',()=>{assert.equal(buildInitialPublication({...draft,items:[{...draft.items[0],mediaStatus:'ERROR'}]},player,plan),null);assert.equal(buildInitialPublication(draft,null,plan),null);assert.equal(buildInitialPublication({...draft,items:[]},player,plan),null);assert.equal(buildInitialPublication(draft,player,{...plan,playlistVersionId:version}),null);});
test('recovery uses persisted window instead of creating another schedule',()=>{const s={...plan,id:schedule,playlistVersionId:version,status:'PUBLISHED',priority:'STANDARD',targetCount:1};assert.deepEqual(existingGuidedPlan(s,draftId),plan);assert.equal(existingGuidedPlan({...s,status:'PAUSED'},draftId),null);assert.equal(existingGuidedPlan({...s,targetCount:2},draftId),null);});
test('receipt rejects foreign target/content, invalid version and changed schedule',()=>{const r={screenId:screen,playerId:player,status:'UPDATE_PREPARED',scheduleId:schedule,playlistVersionId:version,manifestVersion:'1',alreadyPrepared:true};assert.deepEqual(parseInitialPublicationReceipt(r,screen,player,[version,draftId],schedule),{manifestVersion:'1',alreadyPrepared:true});assert.equal(parseInitialPublicationReceipt({...r,playerId:id(99)},screen,player,[version],schedule),null);assert.equal(parseInitialPublicationReceipt(r,screen,player,[draftId],schedule),null);assert.equal(parseInitialPublicationReceipt(r,screen,player,[version],id(99)),null);assert.equal(parseInitialPublicationReceipt({...r,manifestVersion:'0'},screen,player,[version],schedule),null);});

test('partial failure message does not promise rollback or display',()=>{const e=initialPublicationError({response:{status:409,data:{code:'DOOH_GUIDED_INITIAL_PREFLIGHT_NOT_READY'}}});assert.match(e,/pode ter sido salva/);assert.match(e,/ainda não está pronta/);assert.doesNotMatch(e,/DOOH_/);});
