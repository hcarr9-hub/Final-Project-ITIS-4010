import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { createStore } from '../src/store.js';
import { createAuth, hashPassword, verifyPassword, IDLE_TIMEOUT_MS, ABSOLUTE_TIMEOUT_MS } from '../src/auth.js';

const goodPassword = 'a long classroom password';
const offer = { kind:'offer', material:'Gravel', quantity:4.5, title:'Driveway gravel', area_id:'demo-west', transport:'Pickup', description:'Leftover from a fictional project.', condition_notes:'Unused gravel in this fictional test.', material_declared:true };
const request = { kind:'request', material:'Topsoil', quantity:3, title:'Topsoil for garden beds', area_id:'demo-central', transport:'Either', description:'' };

function fixture(t, options) {
  const store = createStore(':memory:', options);
  t.after(() => store.close());
  // Disabled internal fixture records do not bypass authentication: auth tests
  // below register real scrypt-backed credentials through the public service.
  const alice = store.createUser({email:'alice@example.test',display_name:'Alice Demo',password_record:{disabled:true}});
  const bob = store.createUser({email:'bob@example.test',display_name:'Bob Demo',password_record:{disabled:true}});
  return { store, alice, bob };
}
function expectStatus(status) { return error => error.status === status; }
function addPending(store, item, applicantId) {
  return store.db.prepare(`INSERT INTO exchanges(listing_id,applicant_id,listing_revision,listing_snapshot_json,chosen_transport,applicant_contact,applicant_consent_at,consent_version)
    VALUES (?,?,?,?,?,?,?,?) RETURNING id`).get(item.id,applicantId,item.revision,JSON.stringify(item),'Pickup','private@example.test','2026-12-06T00:00:00.000Z','v1').id;
}

test('database initializes supported areas once and exposes no phantom listings', t => {
  const store=createStore(':memory:'); t.after(()=>store.close());
  assert.equal(store.listAreas().length,5);
  assert.equal(store.listAreas()[0].is_demo,true);
  assert.deepEqual(store.listListings(),{items:[],total:0,limit:20,offset:0});
  assert.equal(store.db.prepare('PRAGMA foreign_keys').get().foreign_keys,1);
});

test('account registration uses real scrypt and preserves password whitespace', async t => {
  const store=createStore(':memory:'); t.after(()=>store.close());
  const auth=createAuth(store);
  const exact='  classroom passphrase with spaces  ';
  const user=await auth.register({email:'Alice@Example.test',display_name:'Alice Demo',password:exact});
  assert.deepEqual(Object.keys(user).sort(),['contact_preference','display_name','email','id']);
  const saved=store.getUser(user.id);
  assert.equal(saved.email_key,'alice@example.test');
  assert.ok(!saved.password_record.includes(exact));
  const record=JSON.parse(saved.password_record);
  assert.equal(record.N,131072); assert.equal(record.r,8); assert.equal(record.p,1);
  assert.equal(record.salt.length,32); assert.equal(record.hash.length,128);
  assert.equal(await verifyPassword(exact,saved.password_record),true);
  assert.equal(await verifyPassword(exact.trim(),saved.password_record),false);
  await assert.rejects(auth.register({email:'ALICE@example.test',display_name:'Other Alice',password:goodPassword}),expectStatus(409));
  await assert.rejects(auth.register({email:'bad@example.test',display_name:'Bad',password:'short'}),expectStatus(400));
});

test('password hashing bounds concurrent work and produces independent salts', async () => {
  const pending=[hashPassword(goodPassword),hashPassword(goodPassword),hashPassword(goodPassword)];
  const results=await Promise.allSettled(pending);
  assert.equal(results[0].status,'fulfilled'); assert.equal(results[1].status,'fulfilled');
  assert.equal(results[2].status,'rejected'); assert.equal(results[2].reason.status,503);
  assert.notEqual(JSON.parse(results[0].value).salt,JSON.parse(results[1].value).salt);
});

test('login rotates sessions, hashes token storage, and logout invalidates access', async t => {
  const store=createStore(':memory:'); t.after(()=>store.close());
  const auth=createAuth(store);
  await auth.register({email:'session@example.test',display_name:'Session Demo',password:goodPassword});
  const first=await auth.login({email:'SESSION@example.test',password:goodPassword});
  const saved=store.db.prepare('SELECT * FROM sessions').get();
  assert.equal(saved.token_hash,createHash('sha256').update(first.token).digest('hex'));
  assert.equal(Object.values(saved).includes(first.token),false);
  assert.equal(auth.resolveSession(first.token).csrf_token,first.csrf_token);
  const next=await auth.login({email:'session@example.test',password:goodPassword},{token:first.token});
  assert.notEqual(next.token,first.token); assert.equal(auth.resolveSession(first.token),null);
  assert.ok(auth.resolveSession(next.token));
  auth.logout(next.token); assert.equal(auth.resolveSession(next.token),null);
  assert.equal(auth.resolveSession('made-up-token'),null);
});

test('idle and absolute expiry are enforced independently with an injected clock', async t => {
  const store=createStore(':memory:'); t.after(()=>store.close());
  let now=Date.parse('2026-12-06T00:00:00.000Z');
  const auth=createAuth(store,{clock:()=>now});
  await auth.register({email:'expiry@example.test',display_name:'Expiry Demo',password:goodPassword});
  const idle=await auth.login({email:'expiry@example.test',password:goodPassword});
  now += IDLE_TIMEOUT_MS;
  assert.equal(auth.resolveSession(idle.token),null);
  const absolute=await auth.login({email:'expiry@example.test',password:goodPassword});
  const started=now;
  while (now + 29*60*1000 < started + ABSOLUTE_TIMEOUT_MS) {
    now += 29*60*1000; assert.ok(auth.resolveSession(absolute.token));
  }
  now=started + ABSOLUTE_TIMEOUT_MS;
  assert.equal(auth.resolveSession(absolute.token),null);
});

test('unknown users and incorrect passwords fail with the same public error', async t => {
  const store=createStore(':memory:'); t.after(()=>store.close());
  const auth=createAuth(store);
  await auth.register({email:'known@example.test',display_name:'Known Demo',password:goodPassword});
  const failures=[];
  for (const email of ['known@example.test','missing@example.test']) {
    try {await auth.login({email,password:'wrong but sufficiently long'});assert.fail('login should fail');}
    catch(error){failures.push({status:error.status,code:error.code,message:error.message});}
  }
  assert.deepEqual(failures[0],failures[1]); assert.equal(failures[0].status,401);
  store.db.prepare('UPDATE users SET password_record=?').run(JSON.stringify({algorithm:'scrypt',N:2**30}));
  await assert.rejects(auth.login({email:'known@example.test',password:goodPassword}),expectStatus(401));
});

test('listing creation validates ownership-controlled fields and supplier declarations', t => {
  const {store,alice}=fixture(t);
  const created=store.createListing(alice.id,offer);
  assert.equal(created.owner_id,alice.id); assert.equal(created.material_declared,true);
  assert.equal(store.createListing(alice.id,request).condition_notes,null);
  assert.ok(!JSON.stringify(created).includes(alice.email));
  for (const patch of [{quantity:0},{quantity:'4'},{quantity:Infinity},{quantity:100001},{material_declared:false},{condition_notes:''},{owner_id:99},{status:'closed'},{is_demo:true},{area_id:'real-house'},{description:null}]) {
    assert.throws(()=>store.createListing(alice.id,{...offer,...patch}),expectStatus(400));
  }
  assert.throws(()=>store.createListing(alice.id,{...request,material_declared:false}),expectStatus(400));
  assert.equal(store.listListings().total,2);
});

test('combined filters, compatible transport and literal wildcard search paginate correctly', t => {
  const {store,alice}=fixture(t);
  store.createListing(alice.id,{...offer,transport:'Either',title:'100% gravel_1'});
  store.createListing(alice.id,{...offer,transport:'Delivery',quantity:2});
  store.createListing(alice.id,{...offer,quantity:6});
  store.createListing(alice.id,request);
  assert.equal(store.listListings({transport:'Pickup',material:'Gravel'}).total,2);
  assert.equal(store.listListings({transport:'Delivery',material:'Gravel'}).total,2);
  assert.equal(store.listListings({transport:'Either'}).total,4);
  assert.equal(store.listListings({min_quantity:'4',max_quantity:'5',kind:'offer',area_id:'demo-west'}).total,1);
  assert.equal(store.listListings({q:'%'}).total,1);
  assert.equal(store.listListings({q:'_'}).total,1);
  assert.equal(store.listListings({q:"'); DROP TABLE listings; --"}).total,0);
  const page=store.listListings({limit:'2',offset:'2'});assert.equal(page.total,4);assert.equal(page.items.length,2);
  for(const input of [{status:'withdrawn'},{limit:'51'},{min_quantity:8,max_quantity:1},{q:'a'.repeat(101)},{radius_miles:25}]) assert.throws(()=>store.listListings(input),expectStatus(400));
});

test('only an owner can edit; stale edits and unknown fields leave terms unchanged', t => {
  const {store,alice,bob}=fixture(t);
  const item=store.createListing(alice.id,offer);
  assert.throws(()=>store.updateListing(item.id,bob.id,{expected_revision:1,title:'Stolen listing'}),expectStatus(403));
  assert.throws(()=>store.updateListing(item.id,alice.id,{expected_revision:1,kind:'request'}),expectStatus(400));
  assert.throws(()=>store.updateListing(item.id,alice.id,{expected_revision:1,material_declared:1}),expectStatus(400));
  const edited=store.updateListing(item.id,alice.id,{expected_revision:1,quantity:8});
  assert.equal(edited.revision,2);assert.equal(edited.quantity,8);
  assert.throws(()=>store.updateListing(item.id,alice.id,{expected_revision:1,quantity:9}),expectStatus(409));
  assert.equal(store.updateListing(item.id,alice.id,{expected_revision:2,quantity:8}).revision,2);
});

test('editing invalidates pending applications and clears contact snapshots atomically', t => {
  const {store,alice,bob}=fixture(t);
  const item=store.createListing(alice.id,offer);
  const exchangeId=addPending(store,item,bob.id);
  store.updateListing(item.id,alice.id,{expected_revision:1,quantity:8});
  const exchange=store.db.prepare('SELECT * FROM exchanges WHERE id=?').get(exchangeId);
  assert.equal(exchange.state,'declined');assert.equal(exchange.terminal_reason,'listing_updated');
  assert.equal(exchange.applicant_contact,null);assert.equal(exchange.owner_contact,null);
  assert.equal(store.db.prepare('SELECT COUNT(*) AS count FROM exchange_events WHERE exchange_id=?').get(exchangeId).count,1);
  assert.equal(JSON.parse(exchange.listing_snapshot_json).quantity,4.5);
});

test('a mid-edit failure rolls back listing, application and contact changes', t => {
  const {store,alice,bob}=fixture(t);
  const item=store.createListing(alice.id,offer);
  const exchangeId=addPending(store,item,bob.id);
  store.db.exec("CREATE TRIGGER inject_event_failure BEFORE INSERT ON exchange_events BEGIN SELECT RAISE(ABORT, 'Injected test failure'); END;");
  assert.throws(()=>store.updateListing(item.id,alice.id,{expected_revision:1,quantity:8}),/Injected test failure/);
  assert.equal(store.getListing(item.id).quantity,4.5);assert.equal(store.getListing(item.id).revision,1);
  const exchange=store.db.prepare('SELECT * FROM exchanges WHERE id=?').get(exchangeId);
  assert.equal(exchange.state,'pending');assert.equal(exchange.applicant_contact,'private@example.test');
  assert.equal(store.db.isTransaction,false);
});

test('withdrawal removes public availability but preserves owner history and summary', t => {
  const {store,alice,bob}=fixture(t);
  const item=store.createListing(alice.id,offer);const eid=addPending(store,item,bob.id);
  store.withdrawListing(item.id,alice.id,{expected_revision:1});
  assert.equal(store.listListings().total,0);
  assert.throws(()=>store.getListing(item.id),expectStatus(404));
  assert.throws(()=>store.getListing(item.id,bob.id),expectStatus(404));
  assert.equal(store.getListing(item.id,alice.id).status,'withdrawn');
  assert.equal(store.listMyListings(alice.id,{status:'withdrawn'}).total,1);
  assert.equal(store.listMyListings(bob.id).total,0);
  assert.equal(store.summary(alice.id).active_offers,0);
  assert.equal(store.db.prepare('SELECT applicant_contact FROM exchanges WHERE id=?').get(eid).applicant_contact,null);
  assert.throws(()=>store.withdrawListing(item.id,alice.id,{expected_revision:1}),expectStatus(409));
});

test('profile preferences never modify an already stored exchange contact', t => {
  const {store,alice,bob}=fixture(t);
  const item=store.createListing(alice.id,offer);const eid=addPending(store,item,bob.id);
  const changed=store.updateProfile(bob.id,{display_name:'Bobby Demo',contact_preference:'prefill_account_email'});
  assert.equal(changed.display_name,'Bobby Demo');
  assert.equal(store.db.prepare('SELECT applicant_contact FROM exchanges WHERE id=?').get(eid).applicant_contact,'private@example.test');
  assert.throws(()=>store.updateProfile(bob.id,{email:'replacement@example.test'}),expectStatus(400));
});

test('new database persists and legacy database is refused without byte changes', t => {
  const dir=mkdtempSync(join(tmpdir(),'dirtdrop-domain-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const path=join(dir,'new.sqlite');let store=createStore(path);
  const user=store.createUser({email:'persist@example.test',display_name:'Persist Demo',password_record:{disabled:true}});
  const listing=store.createListing(user.id,offer);store.close();
  store=createStore(path);assert.equal(store.getListing(listing.id).title,offer.title);store.close();
  const oldPath=join(dir,'legacy.sqlite');const old=new DatabaseSync(oldPath);
  old.exec('CREATE TABLE listings(id INTEGER PRIMARY KEY, area TEXT); INSERT INTO listings(area) VALUES (\'North district\');');old.close();
  const before=readFileSync(oldPath);
  assert.throws(()=>createStore(oldPath),/legacy DirtDrop database/);
  assert.deepEqual(readFileSync(oldPath),before);
  const viewsPath=join(dir,'unrelated-views.sqlite');const views=new DatabaseSync(viewsPath);
  views.exec('CREATE VIEW unrelated AS SELECT 1 AS value;');views.close();
  const viewsBefore=readFileSync(viewsPath);
  assert.throws(()=>createStore(viewsPath),/legacy DirtDrop database/);
  assert.deepEqual(readFileSync(viewsPath),viewsBefore);
});

test('demo seeding is explicit, idempotent and refuses unrelated existing user data', t => {
  const accounts=[{email:'provider@example.test',display_name:'Demo Provider',password_record:{disabled:true}},{email:'recipient@example.test',display_name:'Demo Recipient',password_record:{disabled:true}}];
  const store=createStore(':memory:');t.after(()=>store.close());
  const first=store.seedDemo(accounts);assert.equal(first.seeded,true);assert.equal(first.users.length,2);
  assert.equal(store.listListings().total,5);assert.ok(store.listListings().items.every(item=>item.is_demo));
  const record=store.getUser(first.users[0].id).password_record;
  assert.deepEqual(store.seedDemo([]),{seeded:false});assert.equal(store.listListings().total,5);
  assert.equal(store.getUser(first.users[0].id).password_record,record);
  assert.throws(()=>store.seedDemo(accounts,'other-demo'),expectStatus(409));
  const occupied=createStore(':memory:');t.after(()=>occupied.close());occupied.createUser(accounts[0]);
  assert.throws(()=>occupied.seedDemo(accounts),expectStatus(409));
  assert.equal(occupied.listListings().total,0);
});
