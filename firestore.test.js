const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = require("@firebase/rules-unit-testing");
const { test, before, after, beforeEach } = require("node:test");
const fs = require("node:fs");

let testEnv;
const PROJECT_ID = process.env.GCP_PROJECT || "demo-no-project";
const ALICE_UID = "alice_host";
const BOB_UID = "bob_guest";
const EVE_UID = "eve_outsider";

const [emulatorHost, emulatorPortStr] = (process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085").split(":");
const emulatorPort = parseInt(emulatorPortStr, 10);

function validRoomPayload(hostUid, ts) {
  return {
    hostUid,
    roomCode: "KRT742",
    status: "waiting",
    memberUids: [hostUid],
    trainT: 0.0,
    trainThrottle: 0,
    trainHp: 120.0,
    trainMaxHp: 120.0,
    scrap: 12,
    relicsCollected: 0,
    relicMask: 0,
    monsterHp: 1800.0,
    monsterMaxHp: 1800.0,
    monsterX: -72.0,
    monsterZ: -45.0,
    monsterYaw: 0.0,
    monsterState: "PATROL",
    pendingDamage: 0.0,
    createdAt: ts,
    updatedAt: ts,
  };
}

function validPlayerPayload(uid, roomId, ts) {
  return {
    userId: uid,
    roomId,
    displayName: "Pemburu",
    x: 0.0,
    y: 1.0,
    z: -62.0,
    yaw: 0.0,
    mode: "FOOT",
    weapon: "rifle",
    hp: 100.0,
    shooting: false,
    createdAt: ts,
    updatedAt: ts,
  };
}

before(async () => {
  const rules = fs.readFileSync("./firestore.rules", "utf8");
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: emulatorHost,
      port: emulatorPort,
    },
  });
});

after(async () => {
  if (testEnv) await testEnv.cleanup();
});

beforeEach(async () => {
  if (testEnv) await testEnv.clearFirestore();
});

test("Unauthenticated user cannot read or write rooms", async () => {
  const unauth = testEnv.unauthenticatedContext().firestore();
  const ts = new Date(Date.now() - 1000);
  await assertFails(unauth.collection("rooms").where("memberUids", "array-contains", ALICE_UID).get());
  await assertFails(unauth.collection("rooms").doc("KRT742").set(validRoomPayload(ALICE_UID, ts)));
});

test("Host creates waiting room, guest joins, both sync players, outsider blocked", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const eveDb = testEnv.authenticatedContext(EVE_UID).firestore();
  const ts = new Date(Date.now() - 5000);

  await assertSucceeds(aliceDb.collection("rooms").doc("KRT742").set(validRoomPayload(ALICE_UID, ts)));

  // Shadow field attack fails
  await assertFails(
    aliceDb.collection("rooms").doc("KRT999").set({
      ...validRoomPayload(ALICE_UID, ts),
      isAdmin: true,
    })
  );

  // Bob joins waiting room
  await assertSucceeds(
    bobDb.collection("rooms").doc("KRT742").update({
      memberUids: [ALICE_UID, BOB_UID],
      updatedAt: new Date(Date.now() - 1000),
    })
  );

  // Host starts game
  await assertSucceeds(
    aliceDb.collection("rooms").doc("KRT742").update({
      status: "playing",
      updatedAt: new Date(Date.now() - 1000),
    })
  );

  // Bob creates and updates his own player doc, reads Alice's
  await assertSucceeds(
    bobDb.collection("rooms").doc("KRT742").collection("players").doc(BOB_UID).set(validPlayerPayload(BOB_UID, "KRT742", ts))
  );
  await assertSucceeds(
    aliceDb.collection("rooms").doc("KRT742").collection("players").doc(BOB_UID).get()
  );

  // Eve (outsider) cannot read Bob's player doc or spoof Bob's doc
  await assertFails(
    eveDb.collection("rooms").doc("KRT742").collection("players").doc(BOB_UID).get()
  );
  await assertFails(
    eveDb.collection("rooms").doc("KRT742").collection("players").doc(BOB_UID).update({
      hp: 0,
      updatedAt: new Date(Date.now() - 1000),
    })
  );

  // Bob contributes damage & throttle change
  await assertSucceeds(
    bobDb.collection("rooms").doc("KRT742").update({
      pendingDamage: 45.0,
      trainThrottle: 1,
      updatedAt: new Date(Date.now() - 1000),
    })
  );

  // Filtered memberUids list succeeds; unfiltered list fails
  await assertSucceeds(
    aliceDb.collection("rooms").where("memberUids", "array-contains", ALICE_UID).get()
  );
  await assertFails(aliceDb.collection("rooms").get());

  // Terminal state lock: once victory, no more updates allowed
  await assertSucceeds(
    aliceDb.collection("rooms").doc("KRT742").update({
      status: "victory",
      monsterHp: 0.0,
      monsterState: "DEAD",
      updatedAt: new Date(Date.now() - 1000),
    })
  );
  await assertFails(
    bobDb.collection("rooms").doc("KRT742").update({
      pendingDamage: 90.0,
      updatedAt: new Date(Date.now() - 500),
    })
  );
});
