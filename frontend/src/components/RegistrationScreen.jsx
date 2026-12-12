import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Plus, User, Search, RefreshCw } from 'lucide-react';
import { useCampus } from './CampusContext.jsx';
import { useAuditLog } from './AuditLogContext.jsx';
import { useUser } from './UserContext.jsx';
import { useToast } from './ui/toast.jsx';
import { Button } from './ui/button.jsx';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from './ui/dialog.jsx';

export function RegistrationScreen() {
  const { selectedCampus, campuses } = useCampus();
  const { addAuditLog } = useAuditLog();
  const { currentUser } = useUser();
  const toast = useToast();

  const [students, setStudents] = useState([]);
  const [allClasses, setAllClasses] = useState([]); 
  const [isLoading, setIsLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);

  const [showAddModal, setShowAddModal] = useState(false);
  const emptyForm = {
    fullName: '',
    admissionNumber: '',
    dateOfBirth: '',
    gender: 'Male',
    campus: selectedCampus === 'Both' || selectedCampus === 'All Campuses' ? (campuses[0]?.name || '') : selectedCampus,
    classSelection: '',
    phone: '',
    fatherName: '',
    fatherCnic: '',
    motherName: '',
    address: '',
    previousSchool: '',
    previousSchoolGrade: '',
    testResult: '', // maps to previousSchoolResult
    registrationFee: 200,
    tbsResultWritten: '',
    tbsResultInterview: '',
    dateOfTest: '',
    advanceFeeMonths: '',
    admissionCharges: '',
    admissionStatus: 'Pending',
    status: 'Active'
  };
  const [formData, setFormData] = useState(emptyForm);
  const [formClassOptions, setFormClassOptions] = useState([]);

  useEffect(() => {
    fetchStudents();
  }, []);

  const fetchStudents = async () => {
    try {
      const token = localStorage.getItem('token');
      const headers = { Authorization: `Bearer ${token}` };

      const [studentsRes, classesRes] = await Promise.all([
        axios.get('http://localhost:5000/api/students', { headers }).catch(() => ({ data: [] })),
        axios.get('http://localhost:5000/api/classes', { headers }).catch(() => ({ data: [] }))
      ]);

      setAllClasses(classesRes.data);

      const liveStudents = studentsRes.data.map(dbStudent => ({
        id: dbStudent.id,
        fullName: dbStudent.full_name || '',
        fatherName: dbStudent.father_name || '',
        fatherCnic: dbStudent.father_cnic || '',
        address: dbStudent.address || '',
        registrationFee: dbStudent.registration_fee ?? 200,
        phone: dbStudent.guardian_phone || dbStudent.phone || '',
        dateOfBirth: dbStudent.date_of_birth ? dbStudent.date_of_birth.split('T')[0] : '',
        previousSchoolGrade: dbStudent.previous_school_grade || '',
        previousSchoolResult: dbStudent.test_result || '', 
        tbsResultWritten: dbStudent.tbs_result_written || '',
        tbsResultInterview: dbStudent.tbs_result_interview || '',
        grade: dbStudent.grade_name || '',
        
        dateOfTest: dbStudent.date_of_test ? dbStudent.date_of_test.split('T')[0] : '',
        status: dbStudent.admission_status || 'Pending',
        advanceFeeMonths: dbStudent.advance_fee_months || '',
        admissionCharges: dbStudent.admission_charges || '',
        campus: dbStudent.campus_name || '',
        gender: dbStudent.gender || 'Male',
        admissionNumber: dbStudent.admission_number || '',
        motherName: dbStudent.mother_name || '',
        previousSchool: dbStudent.previous_school || '',
        dbStatus: dbStudent.status || 'Active'
      }));

      setStudents(liveStudents);
    } catch (error) {
      console.error("Fetch error:", error);
      toast.error('Load Error', { description: 'Could not fetch registrations.' });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (campuses.length > 0 && allClasses.length > 0) {
      updateClassOptions(formData.campus);
    }
  }, [campuses, allClasses]);

  const updateClassOptions = (campusName) => {
    if (!campusName) {
      setFormClassOptions([]);
      return;
    }
    const campusClasses = allClasses.filter(c => c.campus_name === campusName || c.campus_name.includes(campusName));
    const options = campusClasses.map(c => c.grade_name);
    setFormClassOptions(options);
    if (options.length > 0 && !options.includes(formData.classSelection)) {
      setFormData(prev => ({ ...prev, classSelection: options[0] }));
    } else if (options.length === 0) {
      setFormData(prev => ({ ...prev, classSelection: '' }));
    }
  };

  const handleCampusChange = (val) => {
    setFormData({ ...formData, campus: val });
    updateClassOptions(val);
  };

  const handleCellChange = (id, field, value) => {
    setStudents(prev => prev.map(s => s.id === id ? { ...s, [field]: value } : s));
  };

  const saveRow = async (student) => {
    setSavingId(student.id);
    try {
      const token = localStorage.getItem('token');
      const headers = { Authorization: `Bearer ${token}` };

      const payload = {
        fullName: student.fullName,
        admissionNumber: student.admissionNumber,
        dateOfBirth: student.dateOfBirth,
        gender: student.gender,
        campus: student.campus,
        grade: student.grade,
        
        phone: student.phone,
        fatherName: student.fatherName,
        fatherCnic: student.fatherCnic,
        motherName: student.motherName,
        address: student.address,
        previousSchool: student.previousSchool,
        previousSchoolGrade: student.previousSchoolGrade,
        testResult: student.previousSchoolResult,
        admissionStatus: student.status,
        status: student.dbStatus,
        registrationFee: student.registrationFee,
        tbsResultWritten: student.tbsResultWritten,
        tbsResultInterview: student.tbsResultInterview,
        dateOfTest: student.dateOfTest,
        advanceFeeMonths: student.advanceFeeMonths,
        admissionCharges: student.admissionCharges
      };

      await axios.put(`http://localhost:5000/api/students/${student.id}`, payload, { headers });
      toast.success('Updated successfully');
    } catch (err) {
      toast.error('Save failed', { description: err.response?.data?.error || err.message });
    } finally {
      setSavingId(null);
    }
  };

  const handleAddSubmit = async () => {
    try {
      const token = localStorage.getItem('token');
      const headers = { Authorization: `Bearer ${token}` };

      const gradePart = formData.classSelection ? formData.classSelection.split(' - ')[0] : 'PG';
      const sectionPart = formData.classSelection ? formData.classSelection.split(' - ')[1] : 'A';

      const payload = {
        ...formData,
        admissionNumber: formData.admissionNumber || `GR-${Math.floor(Math.random()*10000)}`,
        grade: gradePart,
        
        admissionStatus: formData.admissionStatus,
        status: formData.status
      };

      await axios.post('http://localhost:5000/api/students', payload, { headers });
      addAuditLog({ action: 'Registration Added', user: currentUser.name, details: `New registration - ${formData.fullName}` });
      toast.success('Registration Saved');
      setShowAddModal(false);
      fetchStudents();
    } catch (err) {
      toast.error('Failed to add registration', { description: err.response?.data?.error || err.message });
    }
  };

  const handleOpenAddModal = () => {
    let initialCampus = selectedCampus;
    if (initialCampus === 'Both' || initialCampus === 'All Campuses') {
      initialCampus = campuses[0]?.name || '';
    }
    setFormData({ ...emptyForm, campus: initialCampus });
    updateClassOptions(initialCampus);
    setShowAddModal(true);
  };

  const filtered = students.filter(s => 
    selectedCampus === 'Both' || selectedCampus === 'All Campuses' || (s.campus && s.campus.includes(selectedCampus))
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-bold text-black uppercase tracking-wide">Admission Details - 2025-26</h3>
          <p className="text-sm text-gray-500 mt-1">{isLoading ? 'Loading...' : `${filtered.length} registrations at ${selectedCampus}`}</p>
        </div>
        <Button onClick={handleOpenAddModal} className="bg-red-600 hover:bg-red-700 text-white">
          <Plus className="size-4 mr-2" /> Add Registration
        </Button>
      </div>

      <div className="bg-white border-2 border-black rounded-lg overflow-x-auto overflow-y-auto shadow-lg relative max-h-[calc(100vh-180px)]">
        <table className="w-full text-sm border-collapse min-w-[2400px]">
          <thead className="bg-gray-100 text-black border-b-2 border-black font-semibold text-xs text-center sticky top-0 z-10 whitespace-nowrap">
            <tr>
              <th className="border-r border-gray-300 p-3" rowSpan={2}>S #</th>
              <th className="border-r border-gray-300 p-3 min-w-[180px]" rowSpan={2}>Name of Student</th>
              <th className="border-r border-gray-300 p-3 min-w-[180px]" rowSpan={2}>Father's Name</th>
              <th className="border-r border-gray-300 p-3 min-w-[160px]" rowSpan={2}>Father's CNIC</th>
              <th className="border-r border-gray-300 p-3 min-w-[130px]" rowSpan={2}>Registration Fee</th>
              <th className="border-r border-gray-300 p-3 min-w-[150px]" rowSpan={2}>Contact No</th>
              <th className="border-r border-gray-300 p-3 min-w-[250px]" rowSpan={2}>Address</th>
              <th className="border-r border-gray-300 p-3 min-w-[130px]" rowSpan={2}>Date of Birth</th>
              <th className="border-r border-gray-300 p-3 border-b-gray-300" colSpan={2}>Previous School</th>
              <th className="border-r border-gray-300 p-3 border-b-gray-300" colSpan={2}>TBS Result</th>
              <th className="border-r border-gray-300 p-3 bg-yellow-200 min-w-[160px]" rowSpan={2}>Class to be Admitted</th>
              <th className="border-r border-gray-300 p-3 min-w-[130px]" rowSpan={2}>Date of Test</th>
              <th className="border-r border-gray-300 p-3 min-w-[130px]" rowSpan={2}>Status</th>
              <th className="border-r border-gray-300 p-3 min-w-[130px]" rowSpan={2}>May, June</th>
              <th className="border-r border-gray-300 p-3 min-w-[140px]" rowSpan={2}>Admission Charges</th>
              <th className="p-3 min-w-[100px]" rowSpan={2}>Action</th>
            </tr>
            <tr>
              <th className="border-r border-gray-300 p-2 font-normal bg-gray-50 min-w-[100px]">Grade</th>
              <th className="border-r border-gray-300 p-2 font-normal bg-gray-50 min-w-[100px]">Result</th>
              <th className="border-r border-gray-300 p-2 font-normal bg-gray-50 min-w-[100px]">Written</th>
              <th className="border-r border-gray-300 p-2 font-normal bg-gray-50 min-w-[100px]">Interview</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((s, index) => (
              <tr key={s.id} className="border-b border-gray-200 hover:bg-yellow-50 focus-within:bg-yellow-50 text-center">
                <td className="border-r border-gray-200 p-1 text-gray-500 font-mono">{index + 1}</td>
                <td className="border-r border-gray-200 p-0">
                  <input type="text" value={s.fullName} onChange={e => handleCellChange(s.id, 'fullName', e.target.value)} className="w-full p-2 bg-transparent outline-none focus:bg-white focus:ring-1 focus:ring-blue-400" />
                </td>
                <td className="border-r border-gray-200 p-0">
                  <input type="text" value={s.fatherName} onChange={e => handleCellChange(s.id, 'fatherName', e.target.value)} className="w-full p-2 bg-transparent outline-none focus:bg-white focus:ring-1 focus:ring-blue-400" />
                </td>
                <td className="border-r border-gray-200 p-0">
                  <input type="text" value={s.fatherCnic} onChange={e => handleCellChange(s.id, 'fatherCnic', e.target.value)} className="w-full p-2 bg-transparent outline-none focus:bg-white focus:ring-1 focus:ring-blue-400 text-center text-xs" />
                </td>
                <td className="border-r border-gray-200 p-0">
                  <input type="number" value={s.registrationFee} onChange={e => handleCellChange(s.id, 'registrationFee', e.target.value)} className="w-full p-2 bg-transparent outline-none focus:bg-white focus:ring-1 focus:ring-blue-400 text-center" />
                </td>
                <td className="border-r border-gray-200 p-0">
                  <input type="text" value={s.phone} onChange={e => handleCellChange(s.id, 'phone', e.target.value)} className="w-full p-2 bg-transparent outline-none focus:bg-white focus:ring-1 focus:ring-blue-400 text-center" />
                </td>
                <td className="border-r border-gray-200 p-0">
                  <input type="text" value={s.address} onChange={e => handleCellChange(s.id, 'address', e.target.value)} className="w-full p-2 bg-transparent outline-none focus:bg-white focus:ring-1 focus:ring-blue-400 text-xs" />
                </td>
                <td className="border-r border-gray-200 p-0">
                  <input type="date" value={s.dateOfBirth} onChange={e => handleCellChange(s.id, 'dateOfBirth', e.target.value)} className="w-full p-2 bg-transparent outline-none focus:bg-white focus:ring-1 focus:ring-blue-400 text-center text-xs" />
                </td>
                
                <td className="border-r border-gray-200 p-0 w-16">
                  <input type="text" value={s.previousSchoolGrade} onChange={e => handleCellChange(s.id, 'previousSchoolGrade', e.target.value)} className="w-full p-2 bg-transparent outline-none focus:bg-white focus:ring-1 focus:ring-blue-400 text-center" />
                </td>
                <td className="border-r border-gray-200 p-0 w-16">
                  <input type="text" value={s.previousSchoolResult} onChange={e => handleCellChange(s.id, 'previousSchoolResult', e.target.value)} className="w-full p-2 bg-transparent outline-none focus:bg-white focus:ring-1 focus:ring-blue-400 text-center" />
                </td>

                <td className="border-r border-gray-200 p-0 w-16">
                  <input type="text" value={s.tbsResultWritten} onChange={e => handleCellChange(s.id, 'tbsResultWritten', e.target.value)} className="w-full p-2 bg-transparent outline-none focus:bg-white focus:ring-1 focus:ring-blue-400 text-center" />
                </td>
                <td className="border-r border-gray-200 p-0 w-16">
                  <input type="text" value={s.tbsResultInterview} onChange={e => handleCellChange(s.id, 'tbsResultInterview', e.target.value)} className="w-full p-2 bg-transparent outline-none focus:bg-white focus:ring-1 focus:ring-blue-400 text-center" />
                </td>

                <td className="border-r border-gray-200 p-0 bg-yellow-50">
                  <input type="text" value={s.grade} onChange={e => handleCellChange(s.id, 'grade', e.target.value)} className="w-full p-2 bg-transparent outline-none font-bold text-center" />
                </td>

                <td className="border-r border-gray-200 p-0">
                  <input type="date" value={s.dateOfTest} onChange={e => handleCellChange(s.id, 'dateOfTest', e.target.value)} className="w-full p-2 bg-transparent outline-none focus:bg-white focus:ring-1 focus:ring-blue-400 text-center text-xs" />
                </td>
                
                <td className="border-r border-gray-200 p-0">
                  <select value={s.status} onChange={e => handleCellChange(s.id, 'status', e.target.value)} className="w-full p-2 bg-transparent outline-none focus:bg-white text-xs">
                    <option value="Pending">Pending</option>
                    <option value="Waiting">Waiting</option>
                    <option value="Confirmed">Confirmed</option>
                    <option value="Rejected">Rejected</option>
                  </select>
                </td>

                <td className="border-r border-gray-200 p-0 w-24">
                  <select value={s.advanceFeeMonths} onChange={e => handleCellChange(s.id, 'advanceFeeMonths', e.target.value)} className="w-full p-2 bg-transparent outline-none focus:bg-white text-xs">
                    <option value="">-</option>
                    <option value="May">May</option>
                    <option value="June">June</option>
                    <option value="July">July</option>
                    <option value="May, June">May, June</option>
                  </select>
                </td>
                
                <td className="border-r border-gray-200 p-0 w-20">
                  <input type="number" value={s.admissionCharges} onChange={e => handleCellChange(s.id, 'admissionCharges', e.target.value)} className="w-full p-2 bg-transparent outline-none focus:bg-white focus:ring-1 focus:ring-blue-400 text-center" />
                </td>
                
                <td className="p-1">
                  <Button size="sm" onClick={() => saveRow(s)} disabled={savingId === s.id} className="w-full h-8 px-2 bg-blue-600 hover:bg-blue-700 text-xs">
                    {savingId === s.id ? <RefreshCw className="size-3 animate-spin" /> : 'Save'}
                  </Button>
                </td>
              </tr>
            ))}
            
            {/* Totals Row */}
            <tr className="bg-gray-100 font-bold border-t-2 border-black text-center">
              <td colSpan={4} className="p-2 border-r border-gray-300 text-right">TOTAL</td>
              <td className="p-2 border-r border-gray-300">
                {filtered.reduce((sum, s) => sum + (Number(s.registrationFee) || 0), 0)}
              </td>
              <td colSpan={9} className="border-r border-gray-300"></td>
              <td className="p-2 border-r border-gray-300">
                {filtered.reduce((sum, s) => sum + (Number(s.admissionCharges) || 0), 0)}
              </td>
              <td></td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Add Registration Modal */}
      <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
        <DialogContent className="max-w-5xl w-[90vw] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl">Add New Registration</DialogTitle>
            <DialogDescription>Fill in the prospect details for the new academic year.</DialogDescription>
          </DialogHeader>
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 py-6 px-4">
            
            {/* Column 1: Core Details */}
            <div className="space-y-4">
              <h4 className="font-semibold text-black border-b pb-2">Student & Family Information</h4>
              
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-sm text-gray-700 mb-1">Full Name *</label>
                  <input type="text" value={formData.fullName} onChange={(e) => setFormData({...formData, fullName: e.target.value})} className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-red-600 outline-none text-sm" />
                </div>
                <div>
                  <label className="block text-sm text-gray-700 mb-1">GR Number (Optional)</label>
                  <input type="text" placeholder="Auto-generated if empty" value={formData.admissionNumber} onChange={(e) => setFormData({...formData, admissionNumber: e.target.value})} className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-red-600 outline-none text-sm" />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-sm text-gray-700 mb-1">Date of Birth</label>
                    <input type="date" value={formData.dateOfBirth} onChange={(e) => setFormData({...formData, dateOfBirth: e.target.value})} className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-red-600 outline-none text-sm" />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-700 mb-1">Gender</label>
                    <select value={formData.gender} onChange={(e) => setFormData({...formData, gender: e.target.value})} className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-red-600 outline-none text-sm">
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm text-gray-700 mb-1">Contact No</label>
                    <input type="tel" value={formData.phone} onChange={(e) => setFormData({...formData, phone: e.target.value})} className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-red-600 outline-none text-sm" />
                  </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-sm text-gray-700 mb-1">Father's Name</label>
                  <input type="text" value={formData.fatherName} onChange={(e) => setFormData({...formData, fatherName: e.target.value})} className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-red-600 outline-none text-sm" />
                </div>
                <div>
                  <label className="block text-sm text-gray-700 mb-1">Father's CNIC</label>
                  <input type="text" placeholder="XXXXX-XXXXXXX-X" value={formData.fatherCnic} onChange={(e) => setFormData({...formData, fatherCnic: e.target.value})} className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-red-600 outline-none text-sm" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-sm text-gray-700 mb-1">Mother's Name</label>
                  <input type="text" value={formData.motherName} onChange={(e) => setFormData({...formData, motherName: e.target.value})} className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-red-600 outline-none text-sm" />
                </div>
                <div>
                  <label className="block text-sm text-gray-700 mb-1">Address</label>
                  <input type="text" value={formData.address} onChange={(e) => setFormData({...formData, address: e.target.value})} className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-red-600 outline-none text-sm" />
                </div>
              </div>
              
              <div>
                <label className="block text-sm text-gray-700 mb-1">Previous School Name</label>
                <input type="text" value={formData.previousSchool} onChange={(e) => setFormData({...formData, previousSchool: e.target.value})} placeholder="e.g. City Public School" className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-red-600 outline-none text-sm" />
              </div>
              
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-sm text-gray-700 mb-1">Prev School Grade</label>
                  <input type="text" value={formData.previousSchoolGrade} onChange={(e) => setFormData({...formData, previousSchoolGrade: e.target.value})} placeholder="e.g. Nursery" className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-red-600 outline-none text-sm" />
                </div>
                <div>
                  <label className="block text-sm text-gray-700 mb-1">Prev School Result</label>
                  <input type="text" value={formData.testResult} onChange={(e) => setFormData({...formData, testResult: e.target.value})} placeholder="e.g. A+" className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-red-600 outline-none text-sm" />
                </div>
              </div>
            </div>

            {/* Column 2: Admission Pipeline */}
            <div className="space-y-4">
              <h4 className="font-semibold text-black border-b pb-2">Admission & Finances</h4>
              
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-sm text-gray-700 mb-1">Campus *</label>
                  <select value={formData.campus} onChange={(e) => handleCampusChange(e.target.value)} className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-red-600 outline-none text-sm">
                    {campuses.map(c => (
                        <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-gray-700 mb-1">Class to be Admitted *</label>
                  <select value={formData.classSelection} onChange={(e) => setFormData(p => ({...p, classSelection: e.target.value}))} className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg text-sm focus:border-red-600 outline-none">
                    {formClassOptions.length === 0 ? (
                      <option value="">No classes configured</option>
                    ) : (
                      formClassOptions.map(c => <option key={c} value={c}>{c}</option>)
                    )}
                  </select>
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-sm text-gray-700 mb-1">Registration Fee</label>
                  <input type="number" value={formData.registrationFee} onChange={(e) => setFormData({...formData, registrationFee: e.target.value})} className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-red-600 outline-none text-sm" />
                </div>
                <div>
                  <label className="block text-sm text-gray-700 mb-1">Date of Test</label>
                  <input type="date" value={formData.dateOfTest} onChange={(e) => setFormData({...formData, dateOfTest: e.target.value})} className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-red-600 outline-none text-sm" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-sm text-gray-700 mb-1">TBS Result (Written)</label>
                  <input type="text" value={formData.tbsResultWritten} onChange={(e) => setFormData({...formData, tbsResultWritten: e.target.value})} placeholder="e.g. 85%" className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-red-600 outline-none text-sm" />
                </div>
                <div>
                  <label className="block text-sm text-gray-700 mb-1">TBS Result (Interview)</label>
                  <input type="text" value={formData.tbsResultInterview} onChange={(e) => setFormData({...formData, tbsResultInterview: e.target.value})} placeholder="e.g. Good" className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-red-600 outline-none text-sm" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-sm text-gray-700 mb-1">Admission Charges</label>
                  <input type="number" value={formData.admissionCharges} onChange={(e) => setFormData({...formData, admissionCharges: e.target.value})} placeholder="e.g. 5000" className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-red-600 outline-none text-sm" />
                </div>
                <div>
                  <label className="block text-sm text-gray-700 mb-1">Advance Fee Months</label>
                  <select value={formData.advanceFeeMonths} onChange={(e) => setFormData({...formData, advanceFeeMonths: e.target.value})} className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-red-600 outline-none text-sm">
                    <option value="">- None -</option>
                    <option value="May">May</option>
                    <option value="June">June</option>
                    <option value="July">July</option>
                    <option value="May, June">May, June</option>
                  </select>
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-2 pt-2 border-t mt-4">
                <div>
                  <label className="block text-sm text-gray-700 mb-1">Admission Status</label>
                  <select value={formData.admissionStatus} onChange={(e) => setFormData({...formData, admissionStatus: e.target.value})} className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-red-600 outline-none text-sm">
                    <option value="Pending">Pending</option>
                    <option value="Waiting">Waiting</option>
                    <option value="Confirmed">Confirmed</option>
                    <option value="Rejected">Rejected</option>
                  </select>
                </div>
                <div>
                 <label className="block text-sm text-gray-700 mb-1">Account Status</label>
                 <select value={formData.status} onChange={(e) => setFormData({...formData, status: e.target.value})} className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-red-600 outline-none text-sm">
                    <option value="Active">Active Student</option>
                    <option value="Inactive">Inactive / Alumni</option>
                 </select>
                </div>
              </div>
            </div>
          </div>
          
          <DialogFooter className="mt-4 border-t pt-4">
            <Button variant="outline" onClick={() => setShowAddModal(false)}>Cancel</Button>
            <Button onClick={handleAddSubmit} disabled={!formData.classSelection || !formData.fullName} className="bg-red-600 hover:bg-red-700 text-white disabled:opacity-50">
              Save Registration
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}