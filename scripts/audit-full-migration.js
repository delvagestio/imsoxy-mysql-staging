import { execSync } from 'child_process';

const CLUSTERS = {
  db1: 'https://ims-oxy-db1-gate-default-rtdb.asia-southeast1.firebasedatabase.app',
  db2: 'https://ims-oxy-db2-auth-default-rtdb.asia-southeast1.firebasedatabase.app',
  db3: 'https://ims-oxy-db3-unloading-default-rtdb.asia-southeast1.firebasedatabase.app',
  db4: 'https://ims-oxy-db4-fotogate-default-rtdb.asia-southeast1.firebasedatabase.app',
  db5: 'https://ims-oxy-db5-fotobongkar-default-rtdb.asia-southeast1.firebasedatabase.app',
  db6: 'https://ims-oxy-db6-inbdtl-default-rtdb.asia-southeast1.firebasedatabase.app',
  db7: 'https://ims-oxy-db7-notifikasi-default-rtdb.asia-southeast1.firebasedatabase.app',
  db8: 'https://ims-oxy-db8-mastersku-default-rtdb.asia-southeast1.firebasedatabase.app',
  db9: 'https://ims-oxy-db9-scheduleinb-default-rtdb.asia-southeast1.firebasedatabase.app',
  db10: 'https://ims-oxy-db10-uploadsjpdf-default-rtdb.asia-southeast1.firebasedatabase.app',
  db11: 'https://ims-oxy-db11-followup-default-rtdb.asia-southeast1.firebasedatabase.app'
};

function queryMysql(sql) {
  try {
    const out = execSync(`"C:\\xampp\\mysql\\bin\\mysql.exe" -u root database_imsoxycom -N -e "${sql}"`).toString();
    return out.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  } catch (err) {
    return [];
  }
}

async function fetchJson(url, retries = 3) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      return await res.json();
    } catch (err) {
      if (attempt < retries) {
        await new Promise(r => setTimeout(r, 800 * attempt));
      } else {
        console.error(`Fetch error ${url}:`, err.message);
        return null;
      }
    }
  }
}

async function audit() {
  console.log('=== AUDIT KOMPREHENSIF FIREBASE VS MYSQL ===\n');

  // 1. Users
  const fbUsers = Object.values(await fetchJson(`${CLUSTERS.db2}/oxygen_bekasi/users.json`) || {});
  const myUsers = new Set(queryMysql('SELECT username FROM users;'));
  const missingUsers = fbUsers.filter(u => u && !myUsers.has(u.username));
  console.log(`[USERS] Firebase: ${fbUsers.length} | MySQL: ${myUsers.size} | Missing: ${missingUsers.length}`);
  if (missingUsers.length > 0) {
    console.log('  -> Missing usernames:', missingUsers.map(u => u.username).join(', '));
  }

  // 2. Roles
  const fbRoles = Object.values(await fetchJson(`${CLUSTERS.db2}/oxygen_bekasi/roles.json`) || {});
  const myRoles = new Set(queryMysql('SELECT role_name FROM roles;'));
  const missingRoles = fbRoles.filter(r => r && !myRoles.has(r.roleName));
  console.log(`[ROLES] Firebase: ${fbRoles.length} | MySQL: ${myRoles.size} | Missing: ${missingRoles.length}`);

  // 3. Inbound Gate
  const fbGate = Object.keys(await fetchJson(`${CLUSTERS.db1}/oxygen_bekasi/queues_gate.json?shallow=true`) || {});
  const myGate = new Set(queryMysql('SELECT id FROM inbound_gate;'));
  const missingGate = fbGate.filter(id => !myGate.has(id));
  console.log(`[INBOUND_GATE] Firebase: ${fbGate.length} | MySQL: ${myGate.size} | Missing: ${missingGate.length}`);

  // 4. Inbound Unloading
  const fbUnl = Object.keys(await fetchJson(`${CLUSTERS.db3}/oxygen_bekasi/queues_unloading.json?shallow=true`) || {});
  const myUnl = new Set(queryMysql('SELECT inbound_id FROM inbound_unloading;'));
  const missingUnl = fbUnl.filter(id => !myUnl.has(id));
  console.log(`[INBOUND_UNLOADING] Firebase: ${fbUnl.length} | MySQL: ${myUnl.size} | Missing: ${missingUnl.length}`);

  // 5. BA Documents
  const fbBa = Object.keys(await fetchJson(`${CLUSTERS.db6}/oxygen_bekasi/ba_documents.json?shallow=true`) || {});
  const myBa = new Set(queryMysql('SELECT id FROM ba_documents;'));
  const missingBa = fbBa.filter(id => !myBa.has(id));
  console.log(`[BA_DOCUMENTS] Firebase: ${fbBa.length} | MySQL: ${myBa.size} | Missing: ${missingBa.length}`);

  // 6. Schedule Inbound
  const fbSched = Object.keys(await fetchJson(`${CLUSTERS.db9}/oxygen_bekasi/schedule_inbound.json?shallow=true`) || {});
  const mySched = new Set(queryMysql('SELECT id FROM inbound_schedules;'));
  const missingSched = fbSched.filter(id => !mySched.has(id));
  console.log(`[INBOUND_SCHEDULES] Firebase: ${fbSched.length} | MySQL: ${mySched.size} | Missing: ${missingSched.length}`);

  // 7. Follow-Up
  const fbFu = Object.keys(await fetchJson(`${CLUSTERS.db11}/oxygen_bekasi/fu_seller.json?shallow=true`) || {});
  const myFu = new Set(queryMysql('SELECT id FROM inbound_followups;'));
  const missingFu = fbFu.filter(id => !myFu.has(id));
  console.log(`[INBOUND_FOLLOWUPS] Firebase: ${fbFu.length} | MySQL: ${myFu.size} | Missing: ${missingFu.length}`);

  // 8. Photos Gate
  const fbP1 = Object.keys(await fetchJson(`${CLUSTERS.db4}/oxygen_bekasi/photos_gate.json?shallow=true`) || {});
  const myP1 = new Set(queryMysql('SELECT inbound_id FROM inbound_photos_gate;'));
  const missingP1 = fbP1.filter(id => !myP1.has(id));
  console.log(`[PHOTOS_GATE] Firebase: ${fbP1.length} | MySQL: ${myP1.size} | Missing: ${missingP1.length}`);

  // 9. Photos Unloading
  const fbP2 = Object.keys(await fetchJson(`${CLUSTERS.db5}/oxygen_bekasi/photos_unloading.json?shallow=true`) || {});
  const myP2 = new Set(queryMysql('SELECT inbound_id FROM inbound_photos_unloading;'));
  const missingP2 = fbP2.filter(id => !myP2.has(id));
  console.log(`[PHOTOS_UNLOADING] Firebase: ${fbP2.length} | MySQL: ${myP2.size} | Missing: ${missingP2.length}`);

  // 10. PDF Documents
  const fbPdf = Object.keys(await fetchJson(`${CLUSTERS.db10}/oxygen_bekasi/pdf_sj_do.json?shallow=true`) || {});
  const myPdf = new Set(queryMysql('SELECT inbound_id FROM inbound_pdf_documents;'));
  console.log(`[PDF_DOCUMENTS] Firebase keys: ${fbPdf.length} | MySQL (tersimpan valid): ${myPdf.size}`);

  // 11. Master SKU
  const mySkuCount = queryMysql('SELECT count(*) FROM master_sku;')[0];
  console.log(`[MASTER_SKU] MySQL: ${mySkuCount} rows`);
}

audit();
