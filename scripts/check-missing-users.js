import fs from 'fs';
import { execSync } from 'child_process';

const content = fs.readFileSync('migration_sql/01_data_operasional_dan_master.sql', 'utf8');
const userLines = content.split('\n').filter(l => l.startsWith('INSERT INTO `users`'));
console.log('Total user insert statements:', userLines.length);

const mysqlUsersRaw = execSync('"C:\\xampp\\mysql\\bin\\mysql.exe" -u root database_imsoxycom -N -e "SELECT username FROM users;"').toString();
const mysqlUserSet = new Set(mysqlUsersRaw.split(/\r?\n/).map(s => s.trim()).filter(Boolean));
console.log('MySQL users count:', mysqlUserSet.size);

const missing = [];
userLines.forEach(line => {
  const m = line.match(/VALUES \('([^']+)'/);
  if (m) {
    const uname = m[1];
    if (!mysqlUserSet.has(uname)) {
      missing.push({ uname, line });
    }
  }
});

console.log('Missing users count:', missing.length);
missing.forEach(m => console.log('Missing user:', m.uname, '\nQuery:', m.line));
