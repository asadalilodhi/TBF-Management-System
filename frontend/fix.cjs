const fs = require('fs');

let content = fs.readFileSync('src/Components/StaffHR.jsx', 'utf8');

// 1. Imports
content = content.replace(
  "import { Plus, Eye, Edit, Search, UserCheck } from 'lucide-react';",
  "import { Plus, Eye, Edit, Search, UserCheck, Trash2, Users, X } from 'lucide-react';\\nimport { useUser } from './UserContext.jsx';"
);

// 2. Roles
content = content.replace(
  "const ROLES = ['All', 'teacher', 'staff', 'campus_admin'];",
  "const ROLES = ['All', 'teacher', 'campus_admin'];"
);
content = content.replace(
  "const ROLE_OPTIONS = ['teacher', 'staff', 'campus_admin'];",
  "const ROLE_OPTIONS = ['teacher', 'campus_admin'];"
);

// 3. Remove isLoading
content = content.replace(
  "  const [staffList, setStaffList] = useState([]);\n  const [isLoading, setIsLoading] = useState(true);",
  "  const [staffList, setStaffList] = useState([]);"
);

content = content.replace(
  "      } catch (error) {\n        toast.error(\"Error\", { description: \"Failed to load staff directory.\" });\n      } finally {\n        setIsLoading(false);\n      }",
  "      } catch (error) {\n        toast.error(\"Error\", { description: \"Failed to load staff directory.\" });\n      }"
);

content = content.replace(
  "    } else {\n      setStaffList([]);\n      setIsLoading(false);\n    }\n  }, [selectedCampus]);",
  "    } else {\n      setStaffList([]);\n    }\n  }, [selectedCampus, toast]);"
);

// 4. Inject State & Handlers
const stateAndHandlers = `
  const { user } = useUser();
  const [selectedStaffIds, setSelectedStaffIds] = useState([]);
  const [isBulkMoveOpen, setIsBulkMoveOpen] = useState(false);
  const [bulkMoveCampusId, setBulkMoveCampusId] = useState('');

  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedStaffIds(filtered.map(s => s.id));
    } else {
      setSelectedStaffIds([]);
    }
  };

  const handleSelectOne = (id) => {
    setSelectedStaffIds(prev => 
      prev.includes(id) ? prev.filter(staffId => staffId !== id) : [...prev, id]
    );
  };

  const handleBulkMove = async () => {
    if (!bulkMoveCampusId || selectedStaffIds.length === 0) return;
    try {
      const token = localStorage.getItem('token');
      const response = await axios.post('http://localhost:5000/api/staff/bulk-move', {
        staffIds: selectedStaffIds,
        newCampusId: bulkMoveCampusId
      }, { headers: { Authorization: \`Bearer \${token}\` } });
      
      toast.success(\`Successfully moved \${response.data.updatedCount} staff members\`);
      setIsBulkMoveOpen(false);
      setSelectedStaffIds([]);
      setBulkMoveCampusId('');
      window.location.reload();
    } catch (_err) {
      toast.error('Error moving staff members');
    }
  };

  const handleDeleteClick = async (staff) => {
    if (!window.confirm(\`Are you sure you want to delete \${staff.name}?\`)) return;
    try {
      const token = localStorage.getItem('token');
      await axios.delete(\`http://localhost:5000/api/staff/\${staff.id}\`, {
        headers: { Authorization: \`Bearer \${token}\` }
      });
      toast.success('Staff member deleted.');
      setStaffList(prev => prev.filter(s => s.id !== staff.id));
    } catch (_err) {
      toast.error('Failed to delete staff member.');
    }
  };
`;

content = content.replace("const filtered = staffList.filter", stateAndHandlers + "\n  const filtered = staffList.filter");

// 5. Update stats
content = content.replace(
  "{ type: 'teachers', label: 'Teachers',     value: campusStaff.filter(s => s.role === 'Teacher').length,     color: 'bg-black',      border: 'border-black' },",
  "{ type: 'inactive', label: 'Inactive',     value: campusStaff.filter(s => s.status === 'Inactive').length,  color: 'bg-black',      border: 'border-black' },"
);

// 6. Fix Search Bar / Bulk Move Button
const searchBarOld = `<div className="md:col-span-2 relative">`;
const searchBarNew = `{user?.role === 'super_admin' && selectedStaffIds.length > 0 && (
            <button onClick={() => setIsBulkMoveOpen(true)} className="flex items-center gap-2 px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors text-sm whitespace-nowrap">
              <Users className="size-4" /> Move Selected ({selectedStaffIds.length})
            </button>
          )}
          <div className="md:col-span-2 relative">`;
content = content.replace(searchBarOld, searchBarNew);

// 7. Fix Table Header
const theadOld = `<tr>
                {['Staff ID', 'Name', 'Role', 'Department', 'Email', 'Phone', 'Joining Date', 'Status', 'Actions'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-sm">{h}</th>
                ))}
              </tr>`;
const theadNew = `<tr>
                <th className="px-4 py-3 text-left text-sm whitespace-nowrap">
                  <input type="checkbox" onChange={handleSelectAll} checked={filtered.length > 0 && selectedStaffIds.length === filtered.length} className="rounded text-red-600 focus:ring-red-500" />
                </th>
                {['Staff ID', 'Name', 'Role', 'Campus', 'Email', 'Phone', 'Joining Date', 'Status', 'Actions'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-sm">{h}</th>
                ))}
              </tr>`;
content = content.replace(theadOld, theadNew);

// 8. Fix Table Body Rows (Checkbox, Delete, Campus column)
const tbodyRegex = /<tbody className="divide-y-2 divide-gray-200">([\\s\\S]*?)<\\/tbody >/;
const match = content.match(tbodyRegex);

if (match) {
  let tbody = match[1];

  tbody = tbody.replaceAll('<td className="px-4 py-3 text-sm text-black">{staff.id}</td>',
    `<td className="px-4 py-3 text-sm text-black">
      <input type="checkbox" checked={selectedStaffIds.includes(staff.id)} onChange={() => handleSelectOne(staff.id)} className="rounded text-red-600 focus:ring-red-500" />
    </td>
    <td className="px-4 py-3 text-sm text-black">{staff.id}</td>`
  );

  tbody = tbody.replaceAll('<td className="px-4 py-3 text-sm text-gray-700">{staff.department}</td>',
    `<td className="px-4 py-3 text-sm text-gray-700">
      {staff.campus || 'Unassigned'}
    </td>`
  );

  tbody = tbody.replaceAll('<Edit className="size-4 text-gray-700" />\\n                      </button>',
    `<Edit className="size-4 text-gray-700" />
                      </button>
                      {user?.role === 'super_admin' && (
                        <button onClick={() => handleDeleteClick(staff)} className="p-2 hover:bg-red-100 rounded-lg transition-colors" title="Delete">
                          <Trash2 className="size-4 text-red-600" />
                        </button>
                      )}`
  );

  content = content.replace(match[0], \`<tbody className="divide-y-2 divide-gray-200">\${tbody}</tbody>\`);
}

// 9. Disable Campus Input in Edit
const editCampusSelect = \`<select value={formData.campusId} onChange={(e) => setFormData({...formData, campusId: e.target.value})} className={inputClass}>\`;
const newEditCampusSelect = \`<select value={formData.campusId} onChange={(e) => setFormData({...formData, campusId: e.target.value})} className={inputClass} disabled={user?.role !== 'super_admin'} title={user?.role !== 'super_admin' ? "Only Superadmin can change campus" : ""}>\`;
content = content.replace(editCampusSelect, newEditCampusSelect);

// 10. Inject Dialog
const dialogHtml = \`
      <Dialog open={isBulkMoveOpen} onOpenChange={setIsBulkMoveOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Move Staff to Another Campus</DialogTitle>
            <DialogDescription>
              Select the destination campus for the {selectedStaffIds.length} selected staff member(s).
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Destination Campus *</label>
              <select value={bulkMoveCampusId} onChange={(e) => setBulkMoveCampusId(e.target.value)} className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:border-red-600 focus:outline-none text-sm">
                <option value="" disabled>Select Campus...</option>
                {campuses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="flex gap-3 justify-end mt-6">
              <button onClick={() => setIsBulkMoveOpen(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg text-sm transition-colors">Cancel</button>
              <button onClick={handleBulkMove} disabled={!bulkMoveCampusId} className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                Move Staff
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
\`;

content = content.replace('    </div>\\n  );\\n}', dialogHtml + '    </div>\\n  );\\n}');

// 11. Fix remaining errors manually
content = content.replace(
  "      setEditOpen(false);\\n    } catch (error) {\\n      toast.error('Failed to update staff');",
  "      setEditOpen(false);\\n    } catch (_err) {\\n      toast.error('Failed to update staff');"
);

fs.writeFileSync('src/Components/StaffHR.jsx', content, 'utf8');
console.log('Done.');