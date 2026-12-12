const fs = require('fs');
let content = fs.readFileSync('src/components/StaffHR.jsx', 'utf8');
content = content.replace("import { Plus, Eye, Edit, Search, UserCheck } from 'lucide-react';", "import { Plus, Eye, Edit, Search, UserCheck, X, Users, Trash2 } from 'lucide-react';");
fs.writeFileSync('src/components/StaffHR.jsx', content, 'utf8');
console.log('Imports fixed.');
