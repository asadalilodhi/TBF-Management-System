const fs = require('fs');

let content = fs.readFileSync('src/Components/StaffHR.jsx', 'utf8');

const targetStr = `<thead className="bg-black text-white">
              <tr>
                <th className="px-6 py-4 border-b-2 border-gray-200 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider whitespace-nowrap">
                    <input type="checkbox" onChange={handleSelectAll} checked={filtered.length > 0 && selectedStaffIds.length === filtered.length} className="rounded text-red-600 focus:ring-red-500" />
                  </th>
            </thead>
            <tbody className="divide-y-2 divide-gray-200">
              {filtered.map((staff) => (
                <tr key={staff.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-sm text-black">{staff.id}</td>
                  <td className="px-4 py-3 text-sm text-black">{staff.name}</td>
                  <td className="px-4 py-3 text-sm text-gray-700 capitalize">{(staff.role || '').replace('_', ' ')}</td>`;

const replacementStr = `<thead className="bg-black text-white">
              <tr>
                <th className="px-4 py-3 text-left text-sm whitespace-nowrap">
                    <input type="checkbox" onChange={handleSelectAll} checked={filtered.length > 0 && selectedStaffIds.length === filtered.length} className="rounded text-red-600 focus:ring-red-500" />
                </th>
                {['Staff ID', 'Name', 'Role', 'Department', 'Email', 'Phone', 'Joining Date', 'Status', 'Actions'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-sm">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-gray-200">
              {filtered.map((staff) => (
                <tr key={staff.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-sm text-black">
                    <input type="checkbox" checked={selectedStaffIds.includes(staff.id)} onChange={() => handleSelectOne(staff.id)} className="rounded text-red-600 focus:ring-red-500" />
                  </td>
                  <td className="px-4 py-3 text-sm text-black">{staff.id}</td>
                  <td className="px-4 py-3 text-sm text-black">{staff.name}</td>
                  <td className="px-4 py-3 text-sm text-gray-700 capitalize">{(staff.role || '').replace('_', ' ')}</td>`;

content = content.replace(targetStr, replacementStr);
fs.writeFileSync('src/Components/StaffHR.jsx', content, 'utf8');
console.log('Fixed StaffHR table');
