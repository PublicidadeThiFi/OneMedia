import test from 'node:test';
import assert from 'node:assert/strict';
import { republicationEnabled, canReviewRepublication, buildRepublication, parseRepublicationReceipt } from '../src/lib/doohGuidedRepublicationContract.ts';
import { localInputFor } from '../src/lib/doohGuidedPublicationContract.ts';
const id=n=>`${String(n).padStart(8,'0')}-1111-4111-8111-111111111111`;
const screen=id(1), playerId=id(2), playlist=id(3), draftId=id(4), scheduleId=id(5), priorVersion=id(6);
const now=Date.parse('2026-11-26T12:00:00Z');
const end=localInputFor(now+86400000);
const draft={screenId:screen,playlistId:playlist,draftId,items:[{id:id(7),mediaVersionId:id(8),position:0,durationMs:10000,mediaName:'Imagem',mediaStatus:'READY'}]};
const link={screenId:screen,playerId,scheduleId,status:'PUBLISHED',playlistVersionId:priorVersion};
const schedule={id:scheduleId,playlistVersionId:priorVersion,status:'PUBLISHED',priority:'STANDARD',targetCount:1,startsAt:new Date(now-1000).toISOString(),endsAt:new Date(now+86400000).toISOString(),publishedAt:new Date(now-1000).toISOString(),updatedAt:new Date(now-1000).toISOString()};
const player={id:playerId,lifecycleStatus:'ACTIVE',credentialActive:true,screen:null,currentManifestVersion:'10',desiredManifestVersion:'10'};
const body=(d=draft,l=link,s=schedule,p=player,e=end,days=[1,3],first=480,last=1440)=>buildRepublication(d,l,s,p,screen,playerId,e,'UTC',days,first,last,now);
test('requires an explicit capability',()=>{assert.equal(republicationEnabled({enabled:true}),true);for(const v of [null,{}, {enabled:'true'}, {enabled:false}])assert.equal(republicationEnabled(v),false);});
test('review includes exact predecessor, immediate window and media snapshot',()=>{const v=body();assert.equal(v.expectedScheduleId,scheduleId);assert.equal(v.expectedScheduleUpdatedAt,schedule.updatedAt);assert.equal(v.expectedManifestVersion,'10');assert.equal(v.startsAt,new Date(now).toISOString());assert.deepEqual(v.weekdays,[1,3]);assert.equal(v.dailyEndMinute,1440);assert.deepEqual(v.expectedItems,[{id:id(7),mediaVersionId:id(8),position:0,durationMs:10000}]);});
test('rejects stale player, wrong target and commercial binding',()=>{for(const p of [{...player,currentManifestVersion:'9'},{...player,credentialActive:false},{...player,screen:{}},{...player,id:id(99)},{...player,currentManifestVersion:'0',desiredManifestVersion:'0'}])assert.equal(body(draft,link,schedule,p),null);assert.equal(canReviewRepublication({...link,scheduleId:id(99)},schedule,player,screen,playerId),false);});
test('rejects wrong draft scope, not ready media and non published schedule',()=>{assert.equal(body({...draft,screenId:id(99)}),null);assert.equal(body({...draft,items:[{...draft.items[0],mediaStatus:'ERROR'}]}),null);assert.equal(body(draft,link,{...schedule,status:'PAUSED'}),null);});
test('rejects invalid time windows and preserves day-only scheduling',()=>{for(const e of ['',localInputFor(now),localInputFor(now+31*86400000)])assert.equal(body(draft,link,schedule,player,e),null);assert.equal(body(draft,link,schedule,player,end,[1,1]),null);assert.equal(body(draft,link,schedule,player,end,[1],1200,480),null);const v=body(draft,link,schedule,player,end,[2],null,null);assert.deepEqual(v.weekdays,[2]);assert.equal(v.dailyStartMinute,null);});
test('receipt proves only an exact new desired version, not playback',()=>{const r={screenId:screen,playerId,previousScheduleId:scheduleId,scheduleId:id(20),playlistVersionId:draftId,status:'UPDATE_PREPARED',manifestVersion:'11'};const check=v=>parseRepublicationReceipt(v,screen,playerId,scheduleId,draftId,'10');assert.equal(check(r),true);for(const v of [{...r,manifestVersion:'10'},{...r,previousScheduleId:id(99)},{...r,scheduleId},{...r,playlistVersionId:priorVersion},{...r,status:'PLAYING'}])assert.equal(check(v),false);});
test('future review uses exact local start and a bounded horizon',()=>{const start=localInputFor(now+120000);const v=buildRepublication(draft,link,schedule,player,screen,playerId,end,'UTC',[],null,null,now,start);assert.equal(v.startsAt,new Date(now+120000).toISOString());for(const value of [localInputFor(now),localInputFor(now+8*86400000),'invalid'])assert.equal(buildRepublication(draft,link,schedule,player,screen,playerId,end,'UTC',[],null,null,now,value),null);});

test('interprets existing schedule dates in its saved zone and starts from the synced clock', () => {
  const zone = 'America/Sao_Paulo';
  const create = start => buildRepublication(
    draft, link, { ...schedule, timezone: zone }, player, screen, playerId,
    '2026-11-27T09:00', zone, [1, 3], 480, 1200, now, start, zone,
  );
  assert.equal(create()?.startsAt, '2026-11-26T12:00:00.000Z');
  assert.equal(create()?.endsAt, '2026-11-27T12:00:00.000Z');
  assert.equal(create('2026-11-26T09:10')?.startsAt, '2026-11-26T12:10:00.000Z');
  assert.equal(create('2026-11-26T08:59'), null);
  assert.equal(create()?.dailyStartMinute, 480);
  assert.equal(create()?.timezone, zone);
});
