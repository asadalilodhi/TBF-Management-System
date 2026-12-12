const fs = require('fs');

let content = fs.readFileSync('src/Components/StaffHR.jsx', 'utf8');

// 1. Update ROLES and ROLE_OPTIONS
content = content.replace("const ROLES = ['All', 'teacher', 'staff', 'campus_admin'];", "const ROLES = ['All', 'teacher', 'campus_admin'];");
content = content.replace("const ROLE_OPTIONS = ['teacher', 'staff', 'campus_admin'];", "const ROLE_OPTIONS = ['teacher', 'campus_admin'];");

// 2. Add state for bulk select and popup
const stateInjection = `
  const [selectedStaffIds, setSelectedStaffIds] = useState([]);
  const [isBulkMoveOpen, setIsBulkMoveOpen] = useState(false);
  const [bulkMoveCampusId, setBulkMoveCampusId] = useState('');
`;

// Find a good place to inject state: right after const [selectedStaff, setSelectedStaff]
content = content.replace("const [selectedStaff, setSelectedStaff] = useState(null);", "const [selectedStaff, setSelectedStaff] = useState(null);\n" + stateInjection);

// 3. Add Bulk Move API call
const bulkMoveFunction = `
  const handleBulkMove = async () => {
    if (!bulkMoveCampusId || selectedStaffIds.length === 0) return;
    try {
      const response = await axios.post('http://localhost:5000/api/staff/bulk-move', {
        staffIds: selectedStaffIds,
        newCampusId: bulkMoveCampusId
      }, { headers: { Authorization: \`Bearer \${localStorage.getItem('token')}\` } });
      
      showToast(\`Successfully moved \${response.data.updatedCount} staff members\`, 'success');
      setIsBulkMoveOpen(false);
      setSelectedStaffIds([]);
      setBulkMoveCampusId('');
      fetchStaffDirectory(); // Refresh data
    } catch (err) {
      showToast('Error moving staff members', 'error');
    }
  };
`;

content = content.replace("const fetchStaffDirectory = async () => {", bulkMoveFunction + "\n  const fetchStaffDirectory = async () => {");

// 4. Checkbox toggle handlers
const toggleHandlers = `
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
`;
content = content.replace("const handleEditClick = (staffMember) => {", toggleHandlers + "\n  const handleEditClick = (staffMember) => {");

// 5. Hide Delete Button for campus_admin
const deleteButtonStr = `<button onClick={() => handleDeleteClick(staff)} className="p-2 hover:bg-red-50 text-red-600 rounded-lg transition-colors" title="Delete">
                        <Trash2 className="size-4" />
                      </button>`;
const newDeleteButtonStr = `{currentUser?.role === 'super_admin' && (
                      <button onClick={() => handleDeleteClick(staff)} className="p-2 hover:bg-red-50 text-red-600 rounded-lg transition-colors" title="Delete">
                        <Trash2 className="size-4" />
                      </button>
                    )}`;
content = content.replace(deleteButtonStr, newDeleteButtonStr);

// 6. Disable Campus Dropdown in Edit popup if not super_admin
const editCampusSelect = `<select value={formData.campusId} onChange={(e) => setFormData({...formData, campusId: e.target.value})} className={inputClass}>`;
const newEditCampusSelect = `<select value={formData.campusId} onChange={(e) => setFormData({...formData, campusId: e.target.value})} className={inputClass} disabled={currentUser?.role !== 'super_admin'} title={currentUser?.role !== 'super_admin' ? "Only Superadmin can change campus" : ""}>`;
content = content.replace(editCampusSelect, newEditCampusSelect);

// 7. Add Checkbox to Table Header
const thOld = `{['Staff ID', 'Name', 'Role', 'Department', 'Email', 'Phone', 'Joining Date', 'Status', 'Actions'].map(h => (`;
const thNew = `<th className="px-6 py-4 border-b-2 border-gray-200 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider whitespace-nowrap">
                    <input type="checkbox" onChange={handleSelectAll} checked={filtered.length > 0 && selectedStaffIds.length === filtered.length} className="rounded text-red-600 focus:ring-red-500" />
                  </th>
                  {['Staff ID', 'Name', 'Role', 'Campus', 'Email', 'Phone', 'Joining Date', 'Status', 'Actions'].map(h => (`;
content = content.replace(thOld, thNew);

// 8. Add Checkbox to Table Rows
const tdOld = `<td className="px-6 py-4 border-b border-gray-100 whitespace-nowrap">
                      <span className="text-sm font-medium text-black">#{staff.employee_id || 'PENDING'}</span>
                    </td>`;
const tdNew = `<td className="px-6 py-4 border-b border-gray-100 whitespace-nowrap">
                      <input type="checkbox" checked={selectedStaffIds.includes(staff.id)} onChange={() => handleSelectOne(staff.id)} className="rounded text-red-600 focus:ring-red-500" />
                    </td>
                    <td className="px-6 py-4 border-b border-gray-100 whitespace-nowrap">
                      <span className="text-sm font-medium text-black">#{staff.employee_id || 'PENDING'}</span>
                    </td>`;
content = content.replace(tdOld, tdNew);

// 9. Add "Bulk Move" button next to filter bar for super_admin
const searchBarOld = `<div className="relative flex-1">`;
const searchBarNew = `{currentUser?.role === 'super_admin' && selectedStaffIds.length > 0 && (
            <button onClick={() => setIsBulkMoveOpen(true)} className="flex items-center gap-2 px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors text-sm whitespace-nowrap">
              <Users className="size-4" /> Move Selected ({selectedStaffIds.length})
            </button>
          )}
          <div className="relative flex-1">`;
content = content.replace(searchBarOld, searchBarNew);

// 10. Add Bulk Move Popup at the very end before last </div>
const bulkMoveDialog = `
      <Dialog open={isBulkMoveOpen} onClose={() => setIsBulkMoveOpen(false)} maxWidth="sm">
        <DialogTitle>Move Staff to Another Campus</DialogTitle>
        <div className="mt-4 space-y-4">
          <p className="text-sm text-gray-600">
            Select the destination campus for the {selectedStaffIds.length} selected staff member(s).
          </p>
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
      </Dialog>
`;

// Insert dialog before the last </div>
const lastDivIndex = content.lastIndexOf('</div>');
content = content.substring(0, lastDivIndex) + bulkMoveDialog + content.substring(lastDivIndex);


fs.writeFileSync('src/Components/StaffHR.jsx', content, 'utf8');
console.log('Successfully updated StaffHR.jsx');
