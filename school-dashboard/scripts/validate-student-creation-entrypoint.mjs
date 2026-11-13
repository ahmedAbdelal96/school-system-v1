import fs from 'node:fs';

const navigation = fs.readFileSync('src/config/navigation/admin.tsx', 'utf8');
const dashboard = fs.readFileSync('src/features/dashboard/components/DashboardClient.tsx', 'utf8');
const list = fs.readFileSync('src/features/students/components/StudentList.tsx', 'utf8');
const table = fs.readFileSync('src/features/students/components/StudentTable.tsx', 'utf8');

if (fs.existsSync('src/app/[locale]/admin/students/new/page.tsx')) {
  throw new Error('Legacy student creation route still exists');
}
if (navigation.includes('/students/new')) throw new Error('Navigation still exposes /students/new');
for (const [name, source] of Object.entries({ dashboard, list, table })) {
  if (source.includes('/students/new')) throw new Error(`${name} still links to /students/new`);
}

console.log('Student creation entrypoint validation passed.');
