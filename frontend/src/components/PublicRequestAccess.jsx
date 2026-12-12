import React, { useState, useEffect } from 'react';
import axios from 'axios';

export function PublicRequestAccess({ onNavigateBack }) {
  const [formData, setFormData] = useState({ name: '', email: '', password: '', role: 'teacher', campus: '' });
  const [campuses, setCampuses] = useState([]);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const fetchCampuses = async () => {
      try {
        const res = await axios.get('http://localhost:5000/api/public/campuses');
        if (res.data && res.data.length > 0) {
          setCampuses(res.data);
          setFormData(prev => ({ ...prev, campus: res.data[0].name }));
        }
      } catch (err) {
        console.error('Failed to load campuses');
      }
    };
    fetchCampuses();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setStatus('');
    try {
      await axios.post('http://localhost:5000/api/registrations', formData);
      setSuccess(true);
    } catch (error) {
      setStatus(error.response?.data?.error || 'Failed to submit request.');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-8 text-center">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Request Submitted</h2>
          <p className="text-gray-600 mb-6">Your request has been sent to the Super Admin.</p>
          <button onClick={onNavigateBack} className="w-full py-3 bg-gray-900 text-white font-semibold rounded-lg hover:bg-black transition-colors">Back to Login</button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4 py-12">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-8">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-gray-900">Request Access</h1>
          <p className="text-gray-500 text-sm mt-1">Submit your details for staff approval</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div><label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label><input type="text" required value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:border-red-600 focus:outline-none text-sm" /></div>
          <div><label className="block text-sm font-medium text-gray-700 mb-1">Email Address</label><input type="email" required value={formData.email} onChange={(e) => setFormData({...formData, email: e.target.value})} className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:border-red-600 focus:outline-none text-sm" /></div>
          <div><label className="block text-sm font-medium text-gray-700 mb-1">Password</label><input type="password" required value={formData.password} onChange={(e) => setFormData({...formData, password: e.target.value})} className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:border-red-600 focus:outline-none text-sm" /></div>
          <div><label className="block text-sm font-medium text-gray-700 mb-1">Role</label><select value={formData.role} onChange={(e) => setFormData({...formData, role: e.target.value})} className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:border-red-600 focus:outline-none text-sm"><option value="teacher">Teacher</option><option value="admin">Campus Admin</option><option value="staff">Staff</option></select></div>
          <div><label className="block text-sm font-medium text-gray-700 mb-1">Campus</label><select value={formData.campus} onChange={(e) => setFormData({...formData, campus: e.target.value})} className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:border-red-600 focus:outline-none text-sm">{campuses.map(c => (<option key={c.id || c.name} value={c.name}>{c.name}</option>))}</select></div>
          {status && <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-red-700 text-sm font-medium text-center">{status}</div>}
          <div className="pt-2"><button type="submit" disabled={loading} className="w-full py-3 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 transition-colors disabled:opacity-60">{loading ? 'Submitting...' : 'Submit Request'}</button></div>
        </form>
        <div className="mt-6 text-center"><button onClick={onNavigateBack} className="text-sm text-gray-500 font-medium hover:text-gray-900 transition-colors">? Back to Login</button></div>
      </div>
    </div>
  );
}
