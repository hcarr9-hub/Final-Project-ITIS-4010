import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { createStore } from '../src/store.js';

const offer = { kind:'offer',material:'Gravel',quantity:10,title:'Whole lot of driveway gravel',area_id:'demo-west',transport:'Either',description:'A fictional material lot.',condition_notes:'Unused fictional gravel.',material_declared:true };
const request = { kind:'request',material:'Gravel',quantity:6,title:'Gravel needed for a garden path',area_id:'demo-east',transport:'Either',description:'A fictional requested amount.' };
const applied = revision => ({ expected_revision:revision,full_quantity_confirmed:true,chosen_transport:'Pickup',contact_email:'applicant-contact@example.test',contact_consent:true });
const accepted = revision => ({ expected_revision:revision,contact_email:'owner-contact@example.test',contact_consent:true });
const expectStatus = status => error => error.status === status;

function fixture(t, filename=':memory:') {
  const store=createStore(filename);
  t.after(()=>{if(store.db.isOpen)store.close();});
  const users=['Owner','Applicant','Other','Stranger'].map((name,index)=>store.createUser({email:`user${index}@example.test`,display_name:`${name} Demo`,password_record:{disabled:true}}));
  const [owner,applicant,other,stranger]=users;
  return {store,owner,applicant,other,stranger};
}
function rawExchange(store,id){return store.db.prepare('SELECT * FROM exchanges WHERE id=?').get(id);}
function listingStatus(store,id){return store.db.prepare('SELECT status FROM listings WHERE id=?').get(id).status;}
function noPrivateFields(value) {
  function visit(object) {
    if (!object || typeof object!=='object') return;
    for(const [key,item] of Object.entries(object)) {
      assert.equal(/email|contact|consent|password|token/i.test(key),false,`Unexpected private response key ${key}`);
      visit(item);
    }
  }
  visit(value);
  const text=JSON.stringify(value);
  assert.equal(text.includes('applicant-contact@example.test'),false);
  assert.equal(text.includes('owner-contact@example.test'),false);
}

test('application captures the whole target and immutable public snapshot without disclosing contacts',t=>{
  const {store,owner,applicant}=fixture(t);
  const listing=store.createListing(owner.id,offer);
  const exchange=store.applyToListing(listing.id,applicant.id,applied(listing.revision));
  assert.equal(exchange.state,'pending');assert.equal(exchange.listing_snapshot.quantity,10);
  assert.equal(exchange.chosen_transport,'Pickup');assert.equal(exchange.events.length,1);
  assert.equal(exchange.permissions.can_cancel,true);assert.equal(exchange.permissions.can_accept,false);
  const ownerView=store.getExchange(exchange.id,owner.id);
  assert.equal(ownerView.permissions.can_accept,true);assert.equal(ownerView.permissions.can_cancel,false);
  assert.deepEqual(store.getExchangeContacts(exchange.id,owner.id),{contacts:null});
  assert.deepEqual(store.getExchangeContacts(exchange.id,applicant.id),{contacts:null});
  noPrivateFields(exchange);noPrivateFields(ownerView);noPrivateFields(store.listExchanges(owner.id));
  assert.equal(rawExchange(store,exchange.id).applicant_contact,'applicant-contact@example.test');
  assert.equal(listingStatus(store,listing.id),'open');
});

test('strict apply validation rejects coercion, missing consent, incompatible transport and unknown fields',t=>{
  const {store,owner,applicant}=fixture(t);
  const listing=store.createListing(owner.id,{...offer,transport:'Delivery'});
  const valid={...applied(1),chosen_transport:'Delivery'};
  for(const patch of [
    {expected_revision:'1'},{expected_revision:0},{full_quantity_confirmed:1},{full_quantity_confirmed:false},
    {contact_consent:1},{contact_consent:false},{contact_email:'bad-address'},
    {chosen_transport:'Pickup'},{chosen_transport:'Either'},{quantity:5},{owner_id:applicant.id},
    {provider_condition_notes:'Not an applying provider here'},{provider_declared:false}
  ]) assert.throws(()=>store.applyToListing(listing.id,applicant.id,{...valid,...patch}),expectStatus(400));
  assert.throws(()=>store.applyToListing(listing.id,owner.id,valid),expectStatus(403));
  assert.throws(()=>store.applyToListing(listing.id,applicant.id,{...valid,expected_revision:2}),expectStatus(409));
  const first=store.applyToListing(listing.id,applicant.id,valid);
  assert.throws(()=>store.applyToListing(listing.id,applicant.id,valid),expectStatus(409));
  assert.equal(store.listExchanges(applicant.id).total,1);assert.equal(first.state,'pending');
});

test('applications hide reserved, closed and withdrawn targets from nonowners without changing exchange data',t=>{
  const {store,owner,applicant,stranger}=fixture(t);
  const notFound={status:404,code:'NOT_FOUND',message:'Listing not found.'};
  assert.throws(()=>store.applyToListing(999999,stranger.id,applied(1)),notFound);
  for(const state of ['reserved','closed','withdrawn']) {
    const listing=store.createListing(owner.id,offer);
    const exchange=store.applyToListing(listing.id,applicant.id,applied(1));
    assert.equal(exchange.state,'pending');
    if(state==='withdrawn') store.withdrawListing(listing.id,owner.id,{expected_revision:1});
    else {
      store.acceptExchange(exchange.id,owner.id,accepted(1));
      if(state==='closed') store.completeExchange(exchange.id,owner.id,{transfer_confirmed:true});
    }
    const before=store.db.prepare('SELECT * FROM exchanges WHERE listing_id=?').all(listing.id);
    const eventsBefore=store.getExchange(exchange.id,owner.id).events;
    for(const nonowner of [stranger,applicant]) {
      assert.throws(()=>store.getListing(listing.id,nonowner.id),notFound);
      assert.throws(()=>store.applyToListing(listing.id,nonowner.id,applied(1)),notFound);
    }
    assert.throws(()=>store.applyToListing(listing.id,owner.id,applied(1)),expectStatus(403));
    assert.equal(store.getListing(listing.id,owner.id).status,state);
    assert.deepEqual(store.db.prepare('SELECT * FROM exchanges WHERE listing_id=?').all(listing.id),before);
    assert.deepEqual(store.getExchange(exchange.id,owner.id).events,eventsBefore);
  }
});

test('provider declarations are mandatory when applying to a request; recipient owner completes it',t=>{
  const {store,owner,applicant}=fixture(t);
  const listing=store.createListing(owner.id,request);
  assert.throws(()=>store.applyToListing(listing.id,applicant.id,applied(1)),expectStatus(400));
  const valid={...applied(1),provider_condition_notes:'Unused material supplied for this fictional request.',provider_declared:true};
  assert.throws(()=>store.applyToListing(listing.id,applicant.id,{...valid,provider_declared:1}),expectStatus(400));
  assert.throws(()=>store.applyToListing(listing.id,applicant.id,{...valid,provider_declared:false}),expectStatus(400));
  const exchange=store.applyToListing(listing.id,applicant.id,valid);
  assert.equal(exchange.listing_snapshot.quantity,6);assert.equal(exchange.provider_declared,true);
  assert.equal(exchange.provider_condition_notes,valid.provider_condition_notes);
  store.acceptExchange(exchange.id,owner.id,accepted(1));
  assert.throws(()=>store.completeExchange(exchange.id,applicant.id,{transfer_confirmed:true}),expectStatus(403));
  const completed=store.completeExchange(exchange.id,owner.id,{transfer_confirmed:true});
  assert.equal(completed.state,'completed');assert.equal(listingStatus(store,listing.id),'closed');
  assert.deepEqual(store.getExchangeContacts(exchange.id,applicant.id),{contacts:null});
});

test('acceptance reserves one listing, declines competitors, and restricts contact access to its participants',t=>{
  const {store,owner,applicant,other,stranger}=fixture(t);
  const listing=store.createListing(owner.id,offer);
  const separate=store.createListing(owner.id,{...offer,title:'An independent material listing'});
  const first=store.applyToListing(listing.id,applicant.id,applied(1));
  const second=store.applyToListing(listing.id,other.id,{...applied(1),contact_email:'competitor@example.test'});
  assert.throws(()=>store.acceptExchange(first.id,applicant.id,accepted(1)),expectStatus(403));
  const result=store.acceptExchange(first.id,owner.id,accepted(1));
  assert.equal(result.state,'accepted');assert.equal(result.permissions.can_complete,true);
  assert.equal(listingStatus(store,listing.id),'reserved');assert.equal(listingStatus(store,separate.id),'open');
  assert.equal(store.listListings().items.some(item=>item.id===listing.id),false);
  assert.equal(store.getExchange(second.id,other.id).state,'declined');
  assert.equal(rawExchange(store,second.id).applicant_contact,null);
  assert.equal(rawExchange(store,second.id).terminal_reason,'another_application_accepted');
  const contacts={contacts:{owner_email:'owner-contact@example.test',applicant_email:'applicant-contact@example.test'}};
  assert.deepEqual(store.getExchangeContacts(first.id,owner.id),contacts);
  assert.deepEqual(store.getExchangeContacts(first.id,applicant.id),contacts);
  for(const person of [other,stranger]) {
    assert.throws(()=>store.getExchange(first.id,person.id),expectStatus(404));
    assert.throws(()=>store.getExchangeContacts(first.id,person.id),expectStatus(404));
    assert.throws(()=>store.cancelExchange(first.id,person.id,{}),expectStatus(404));
  }
  noPrivateFields(result);noPrivateFields(store.getExchange(first.id,applicant.id));
  noPrivateFields(store.listExchanges(owner.id));
  store.updateProfile(applicant.id,{contact_preference:'prefill_account_email',display_name:'Changed name'});
  assert.deepEqual(store.getExchangeContacts(first.id,owner.id),contacts);
});

test('completion clears contacts and closes the listing with terminal history',t=>{
  const {store,owner,applicant}=fixture(t);
  const listing=store.createListing(owner.id,offer);
  const exchange=store.applyToListing(listing.id,applicant.id,applied(1));
  store.acceptExchange(exchange.id,owner.id,accepted(1));
  assert.throws(()=>store.completeExchange(exchange.id,owner.id,{transfer_confirmed:1}),expectStatus(400));
  const result=store.completeExchange(exchange.id,owner.id,{transfer_confirmed:true});
  assert.equal(listingStatus(store,listing.id),'closed');assert.equal(result.events.length,3);
  assert.equal(rawExchange(store,exchange.id).applicant_contact,null);assert.equal(rawExchange(store,exchange.id).owner_contact,null);
  assert.ok(Object.values(result.permissions).every(value=>value===false));
  noPrivateFields(result);
  for(const person of [owner,applicant]) assert.deepEqual(store.getExchangeContacts(exchange.id,person.id),{contacts:null});
  assert.throws(()=>store.cancelExchange(exchange.id,owner.id,{}),expectStatus(409));
  assert.throws(()=>store.completeExchange(exchange.id,owner.id,{transfer_confirmed:true}),expectStatus(409));
});

test('pending cancellation belongs to the applicant and declining belongs to the owner',t=>{
  const {store,owner,applicant}=fixture(t);
  const listing=store.createListing(owner.id,offer);
  const first=store.applyToListing(listing.id,applicant.id,applied(1));
  assert.throws(()=>store.cancelExchange(first.id,owner.id,{}),expectStatus(403));
  assert.throws(()=>store.declineExchange(first.id,applicant.id,{}),expectStatus(403));
  assert.throws(()=>store.cancelExchange(first.id,applicant.id,{reason:'arbitrary input'}),expectStatus(400));
  assert.equal(store.cancelExchange(first.id,applicant.id,{}).state,'cancelled');
  assert.equal(listingStatus(store,listing.id),'open');assert.equal(rawExchange(store,first.id).applicant_contact,null);
  const fresh=store.applyToListing(listing.id,applicant.id,applied(1));
  assert.notEqual(fresh.id,first.id);
  assert.equal(store.declineExchange(fresh.id,owner.id,{}).state,'declined');
  assert.equal(rawExchange(store,fresh.id).applicant_contact,null);
  assert.throws(()=>store.acceptExchange(fresh.id,owner.id,accepted(1)),expectStatus(409));
});

test('either accepted participant may cancel and reopen without reviving declined applications',t=>{
  const {store,owner,applicant,other}=fixture(t);
  for(const cancellingUser of [owner,applicant]) {
    const listing=store.createListing(owner.id,offer);
    const first=store.applyToListing(listing.id,applicant.id,applied(1));
    const competitor=store.applyToListing(listing.id,other.id,applied(1));
    store.acceptExchange(first.id,owner.id,accepted(1));
    const cancelled=store.cancelExchange(first.id,cancellingUser.id,{});
    assert.equal(cancelled.state,'cancelled');assert.equal(listingStatus(store,listing.id),'open');
    assert.deepEqual(store.getExchangeContacts(first.id,owner.id),{contacts:null});
    assert.equal(store.getExchange(competitor.id,other.id).state,'declined');
    const again=store.applyToListing(listing.id,applicant.id,applied(1));
    assert.notEqual(again.id,first.id);assert.equal(again.state,'pending');
  }
});

test('edited and withdrawn listings invalidate consent and preserve original application terms',t=>{
  const {store,owner,applicant}=fixture(t);
  const listing=store.createListing(owner.id,offer);
  const exchange=store.applyToListing(listing.id,applicant.id,applied(1));
  store.updateListing(listing.id,owner.id,{expected_revision:1,quantity:20});
  const old=store.getExchange(exchange.id,applicant.id);
  assert.equal(old.state,'declined');assert.equal(old.listing_snapshot.quantity,10);
  assert.equal(old.listing_revision,1);assert.equal(rawExchange(store,exchange.id).applicant_contact,null);
  assert.throws(()=>store.acceptExchange(exchange.id,owner.id,accepted(2)),expectStatus(409));
  const fresh=store.applyToListing(listing.id,applicant.id,applied(2));
  store.withdrawListing(listing.id,owner.id,{expected_revision:2});
  assert.equal(store.getExchange(fresh.id,applicant.id).state,'declined');
  assert.equal(rawExchange(store,fresh.id).applicant_contact,null);
});

test('acceptance independently rejects stale terms and missing owner consent without changing state',t=>{
  const {store,owner,applicant}=fixture(t);
  const listing=store.createListing(owner.id,offer);
  const exchange=store.applyToListing(listing.id,applicant.id,applied(1));
  for(const patch of [{expected_revision:'1'},{contact_consent:1},{contact_consent:false},{contact_email:'invalid'},{state:'accepted'}]) {
    assert.throws(()=>store.acceptExchange(exchange.id,owner.id,{...accepted(1),...patch}),expectStatus(400));
  }
  assert.throws(()=>store.acceptExchange(exchange.id,owner.id,accepted(2)),expectStatus(409));
  // Simulate a future faulty writer failing to invalidate pending rows; the
  // acceptance boundary must still protect the applicant's agreed revision.
  store.db.prepare('UPDATE listings SET revision=revision+1 WHERE id=?').run(listing.id);
  assert.throws(()=>store.acceptExchange(exchange.id,owner.id,accepted(2)),expectStatus(409));
  assert.equal(rawExchange(store,exchange.id).state,'pending');assert.equal(listingStatus(store,listing.id),'open');
  assert.equal(rawExchange(store,exchange.id).owner_contact,null);
});

test('exchange collections scope direction, state and pages without leaking emails or other users',t=>{
  const {store,owner,applicant,other,stranger}=fixture(t);
  const first=store.createListing(owner.id,offer);
  const second=store.createListing(other.id,offer);
  const ownedByApplicant=store.createListing(applicant.id,offer);
  const a=store.applyToListing(first.id,applicant.id,applied(1));
  store.applyToListing(second.id,applicant.id,applied(1));
  store.applyToListing(ownedByApplicant.id,owner.id,applied(1));
  store.declineExchange(a.id,owner.id,{});
  assert.equal(store.listExchanges(applicant.id).total,3);
  assert.equal(store.listExchanges(applicant.id,{direction:'sent'}).total,2);
  assert.equal(store.listExchanges(applicant.id,{direction:'received'}).total,1);
  const page=store.listExchanges(applicant.id,{state:'pending',limit:'1',offset:'1'});
  assert.equal(page.total,2);assert.equal(page.items.length,1);assert.equal(page.items[0].events,undefined);
  assert.equal(store.listExchanges(stranger.id).total,0);noPrivateFields(page);
  for(const filter of [{direction:'owner'},{state:'unknown'},{limit:51},{owner_id:owner.id},{offset:-1}]) {
    assert.throws(()=>store.listExchanges(applicant.id,filter),expectStatus(400));
  }
});

test('a failure during acceptance rolls back reservation, contacts, competitor decisions and events',t=>{
  const {store,owner,applicant,other}=fixture(t);
  const listing=store.createListing(owner.id,offer);
  const first=store.applyToListing(listing.id,applicant.id,applied(1));
  const competitor=store.applyToListing(listing.id,other.id,applied(1));
  store.db.exec("CREATE TRIGGER inject_accept_failure BEFORE INSERT ON exchange_events WHEN NEW.to_state='declined' BEGIN SELECT RAISE(ABORT,'Injected acceptance failure'); END;");
  assert.throws(()=>store.acceptExchange(first.id,owner.id,accepted(1)),/Injected acceptance failure/);
  assert.equal(listingStatus(store,listing.id),'open');assert.equal(rawExchange(store,first.id).state,'pending');
  assert.equal(rawExchange(store,first.id).owner_contact,null);
  assert.equal(rawExchange(store,competitor.id).state,'pending');assert.ok(rawExchange(store,competitor.id).applicant_contact);
  assert.equal(store.getExchange(first.id,owner.id).events.length,1);
  assert.equal(store.db.isTransaction,false);
  store.db.exec('DROP TRIGGER inject_accept_failure');
  assert.equal(store.acceptExchange(first.id,owner.id,accepted(1)).state,'accepted');
});

test('completion and cancellation failures restore accepted contacts and reservation',t=>{
  const {store,owner,applicant}=fixture(t);
  for(const action of ['complete','cancel']) {
    const listing=store.createListing(owner.id,offer);
    const exchange=store.applyToListing(listing.id,applicant.id,applied(1));
    store.acceptExchange(exchange.id,owner.id,accepted(1));
    store.db.exec("CREATE TRIGGER inject_listing_failure BEFORE UPDATE OF status ON listings WHEN OLD.status='reserved' BEGIN SELECT RAISE(ABORT,'Injected terminal failure'); END;");
    assert.throws(()=> action==='complete' ? store.completeExchange(exchange.id,owner.id,{transfer_confirmed:true}) : store.cancelExchange(exchange.id,applicant.id,{}),/Injected terminal failure/);
    assert.equal(rawExchange(store,exchange.id).state,'accepted');assert.equal(listingStatus(store,listing.id),'reserved');
    assert.ok(store.getExchangeContacts(exchange.id,owner.id).contacts);assert.equal(store.getExchange(exchange.id,owner.id).events.length,2);
    store.db.exec('DROP TRIGGER inject_listing_failure');
    store.cancelExchange(exchange.id,owner.id,{});
  }
});

test('two independent database writers cannot accept competing applications',async t=>{
  const directory=mkdtempSync(join(tmpdir(),'dirtdrop-race-'));
  t.after(()=>rmSync(directory,{recursive:true,force:true}));
  const database=join(directory,'race.sqlite');
  const {store,owner,applicant,other}=fixture(t,database);
  const listing=store.createListing(owner.id,offer);
  const first=store.applyToListing(listing.id,applicant.id,applied(1));
  const second=store.applyToListing(listing.id,other.id,applied(1));
  store.close();
  const gate=new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT);
  const signal=new Int32Array(gate);let ready=0;
  const workerCode=`
    const { parentPort, workerData } = require('node:worker_threads');
    (async () => {
      const { createStore } = await import(workerData.moduleURL);
      const store = createStore(workerData.database);
      try {
        parentPort.postMessage({type:'ready'});
        const status=Atomics.wait(new Int32Array(workerData.gate),0,0,5000);
        if(status==='timed-out') throw new Error('Worker start barrier timed out');
        try {
          const result=store.acceptExchange(workerData.exchange,workerData.owner,workerData.input);
          parentPort.postMessage({type:'result',ok:true,state:result.state});
        } catch(error) {
          parentPort.postMessage({type:'result',ok:false,status:error.status,code:error.code,errcode:error.errcode});
        }
      } finally {store.close();}
    })().catch(error=>{parentPort.postMessage({type:'fatal',message:error.message});process.exitCode=1;});
  `;
  const results=await Promise.all([first.id,second.id].map(exchange=>new Promise((resolve,reject)=>{
    const worker=new Worker(workerCode,{eval:true,workerData:{moduleURL:new URL('../src/store.js',import.meta.url).href,database,gate,exchange,owner:owner.id,input:accepted(1)}});
    t.after(()=>worker.terminate());let result;
    worker.on('message',message=>{
      if(message.type==='ready') {ready++;if(ready===2){Atomics.store(signal,0,1);Atomics.notify(signal,0,2);}}
      else if(message.type==='result') result=message;
      else if(message.type==='fatal') reject(new Error(message.message));
    });
    worker.once('error',reject);
    worker.once('exit',code=>code===0&&result ? resolve(result) : reject(new Error('Exchange worker exited without a result.')));
  })));
  assert.equal(results.filter(result=>result.ok).length,1);
  assert.equal(results.find(result=>!result.ok).status,409);
  const check=createStore(database);
  try {
    assert.equal(check.db.prepare("SELECT COUNT(*) AS count FROM exchanges WHERE listing_id=? AND state='accepted'").get(listing.id).count,1);
    assert.equal(check.db.prepare("SELECT COUNT(*) AS count FROM exchanges WHERE listing_id=? AND state='declined'").get(listing.id).count,1);
    assert.equal(listingStatus(check,listing.id),'reserved');
  } finally {check.close();}
});

test('exchange history and accepted contacts survive restart, then terminal clearing persists',t=>{
  const directory=mkdtempSync(join(tmpdir(),'dirtdrop-exchange-persist-'));
  t.after(()=>rmSync(directory,{recursive:true,force:true}));
  const database=join(directory,'exchange.sqlite');
  const {store,owner,applicant}=fixture(t,database);
  const listing=store.createListing(owner.id,offer);
  const exchange=store.applyToListing(listing.id,applicant.id,applied(1));
  store.acceptExchange(exchange.id,owner.id,accepted(1));store.close();
  let reopened=createStore(database);
  try {
    assert.equal(reopened.getExchange(exchange.id,applicant.id).state,'accepted');
    assert.ok(reopened.getExchangeContacts(exchange.id,applicant.id).contacts);
    reopened.completeExchange(exchange.id,owner.id,{transfer_confirmed:true});
  } finally {reopened.close();}
  reopened=createStore(database);
  try {
    const history=reopened.getExchange(exchange.id,applicant.id);
    assert.equal(history.state,'completed');assert.equal(history.events.length,3);noPrivateFields(history);
    assert.deepEqual(reopened.getExchangeContacts(exchange.id,applicant.id),{contacts:null});
    assert.equal(listingStatus(reopened,listing.id),'closed');
  } finally {reopened.close();}
});
